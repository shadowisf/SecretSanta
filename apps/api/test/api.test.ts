import { createExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  AdminAssignment,
  AdminPerson,
  AdminRound,
  DrawResponse,
  MeResponse,
  PickResponse,
  SessionResponse,
} from "@santa/shared";
import app from "../src/index";
import { signSession } from "../src/lib/session";

const BASE = "https://santa-api.test";
// Random per test run (see vitest.config.ts).
const PASSWORD = env.ADMIN_PASSWORD;

interface CallOptions {
  method?: string;
  body?: unknown;
  cookie?: string;
  ip?: string;
}

function call(
  path: string,
  { method = "GET", body, cookie, ip = "203.0.113.1" }: CallOptions = {},
) {
  const headers = new Headers({ "CF-Connecting-IP": ip });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (cookie) headers.set("Cookie", cookie);
  return exports.default.fetch(
    new Request(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

async function json<T>(res: Response | Promise<Response>, status = 200): Promise<T> {
  const r = await res;
  const body = await r.json();
  expect(r.status, JSON.stringify(body)).toBe(status);
  return body as T;
}

async function login(): Promise<string> {
  const res = await call("/santa/admin/login", { method: "POST", body: { password: PASSWORD } });
  expect(res.status).toBe(200);
  return res.headers.get("Set-Cookie")!.split(";")[0]!;
}

async function addPeople(cookie: string, names: string[]): Promise<AdminPerson[]> {
  const out: AdminPerson[] = [];
  for (const name of names) {
    const { person } = await json<{ person: AdminPerson }>(
      call("/santa/admin/people", { method: "POST", body: { name }, cookie }),
      201,
    );
    out.push(person);
  }
  return out;
}

async function createRound(cookie: string, label = "December 2026"): Promise<AdminRound> {
  const { round } = await json<{ round: AdminRound }>(
    call("/santa/admin/rounds", {
      method: "POST",
      body: { label, theme: "DIY with Love", budget: "Up to AED 50", exchangeDate: "2026-12-20" },
      cookie,
    }),
    201,
  );
  return round;
}

const me = (token: string) => json<MeResponse>(call(`/santa/me/${token}`));
const pick = (token: string) =>
  json<PickResponse>(call(`/santa/me/${token}/pick`, { method: "POST" }));
const assignmentsFor = async (cookie: string, roundId: string) =>
  (
    await json<{ assignments: AdminAssignment[] }>(
      call(`/santa/admin/rounds/${roundId}/assignments`, { cookie }),
    )
  ).assignments;

beforeEach(async () => {
  await env.DB.batch(
    ["hints", "assignments", "rounds", "people", "login_attempts"].map((t) =>
      env.DB.prepare(`DELETE FROM ${t}`),
    ),
  );
});

describe("basics", () => {
  it("responds to health checks and 404s unknown routes as JSON", async () => {
    expect(await json(call("/"))).toEqual({ service: "santa-api", ok: true });
    expect(await json(call("/nope"), 404)).toEqual({ error: "Not found" });
  });

  it("sets privacy headers on every response", async () => {
    const res = await call("/");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
  });
});

describe("admin auth", () => {
  it("requires a session for admin routes", async () => {
    await json(call("/santa/admin/people"), 401);
    await json(call("/santa/admin/session"), 401);
  });

  it("rejects a wrong password and accepts the right one with a secure cookie", async () => {
    await json(call("/santa/admin/login", { method: "POST", body: { password: "nope" } }), 401);
    const res = await call("/santa/admin/login", { method: "POST", body: { password: PASSWORD } });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("Set-Cookie")!;
    expect(setCookie).toMatch(/^santa_admin=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Max-Age=604800/);
    await json(call("/santa/admin/session", { cookie: setCookie.split(";")[0] }));
  });

  it("validates the login body", async () => {
    const body = await json<{ error: string }>(
      call("/santa/admin/login", { method: "POST", body: {} }),
      400,
    );
    expect(body.error).toBeTruthy();
  });

  it("rejects tampered and expired cookies", async () => {
    const cookie = await login();
    const tampered = cookie.slice(0, -2) + (cookie.endsWith("AA") ? "BB" : "AA");
    await json(call("/santa/admin/session", { cookie: tampered }), 401);

    const expired = await signSession(env.SESSION_SECRET, Date.now() - 8 * 24 * 60 * 60 * 1000);
    await json(call("/santa/admin/session", { cookie: `santa_admin=${expired}` }), 401);
  });

  it("locks out an IP after 5 failed logins for 15 minutes", async () => {
    const attempt = (password: string, ip = "198.51.100.7") =>
      call("/santa/admin/login", { method: "POST", body: { password }, ip });
    for (let i = 0; i < 5; i++) expect((await attempt("wrong")).status).toBe(401);
    expect((await attempt(PASSWORD)).status).toBe(429);
    // Another IP is unaffected.
    expect((await attempt(PASSWORD, "198.51.100.8")).status).toBe(200);
    // Once the window has passed, the IP can log in again.
    await env.DB.prepare(
      "UPDATE login_attempts SET window_start = window_start - 16 * 60 * 1000",
    ).run();
    expect((await attempt(PASSWORD)).status).toBe(200);
  });

  it("logout clears the cookie", async () => {
    const res = await call("/santa/admin/logout", { method: "POST" });
    expect(res.headers.get("Set-Cookie")).toMatch(/santa_admin=;.*Max-Age=0/i);
  });

  it("reports auto-login as off when DEV_AUTO_LOGIN isn't 'true'", async () => {
    const session = await json<SessionResponse>(
      call("/santa/admin/session", { cookie: await login() }),
    );
    expect(session.devAutoLogin).toBe(false);
  });

  it("skips the password only when DEV_AUTO_LOGIN is exactly 'true'", async () => {
    const asLocalDev = (value: string, path: string) =>
      app.fetch(
        new Request(BASE + path),
        { ...env, DEV_AUTO_LOGIN: value },
        createExecutionContext(),
      );

    const session = await json<SessionResponse>(asLocalDev("true", "/santa/admin/session"));
    expect(session.devAutoLogin).toBe(true);
    await json(asLocalDev("true", "/santa/admin/people"));

    for (const value of ["1", "yes", "TRUE", ""]) {
      await json(asLocalDev(value, "/santa/admin/people"), 401);
    }
  });
});

describe("people", () => {
  it("adds, renames, deactivates and lists people", async () => {
    const cookie = await login();
    const [ana] = await addPeople(cookie, ["Ana"]);
    expect(ana!.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(ana!.active).toBe(true);
    expect(ana!.color).toMatch(/^#[0-9A-F]{6}$/i);

    const { person } = await json<{ person: AdminPerson }>(
      call(`/santa/admin/people/${ana!.id}`, {
        method: "PATCH",
        body: { name: " Ana B. ", active: false },
        cookie,
      }),
    );
    expect(person.name).toBe("Ana B.");
    expect(person.active).toBe(false);

    const { people } = await json<{ people: AdminPerson[] }>(
      call("/santa/admin/people", { cookie }),
    );
    expect(people.map((p) => p.name)).toEqual(["Ana B."]);
  });

  it("rejects invalid people", async () => {
    const cookie = await login();
    await json(call("/santa/admin/people", { method: "POST", body: { name: "  " }, cookie }), 400);
    await json(
      call("/santa/admin/people", { method: "POST", body: { name: "x".repeat(61) }, cookie }),
      400,
    );
    await json(
      call("/santa/admin/people/missing", { method: "PATCH", body: { name: "A" }, cookie }),
      404,
    );
  });

  it("rotating a link invalidates the old one", async () => {
    const cookie = await login();
    const [ana] = await addPeople(cookie, ["Ana"]);
    const { person } = await json<{ person: AdminPerson }>(
      call(`/santa/admin/people/${ana!.id}/rotate-token`, { method: "POST", cookie }),
    );
    expect(person.token).not.toBe(ana!.token);
    await json(call(`/santa/me/${ana!.token}`), 404);
    expect((await me(person.token)).person.name).toBe("Ana");
  });

  it("only deletes people who were never in a draw", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["A", "B", "C", "D"]);
    const round = await createRound(cookie);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    await json(call(`/santa/admin/people/${ps[0]!.id}`, { method: "DELETE", cookie }), 409);
    const [late] = await addPeople(cookie, ["Late"]);
    await json(call(`/santa/admin/people/${late!.id}`, { method: "DELETE", cookie }));
  });
});

describe("participant links", () => {
  it("404s unknown or malformed tokens with a friendly message", async () => {
    const body = await json<{ error: string }>(call("/santa/me/not-a-token"), 404);
    expect(body.error).toMatch(/couldn't find/);
    await json(call(`/santa/me/${"A".repeat(43)}`), 404);
  });

  it("shows no round until one is drawn", async () => {
    const cookie = await login();
    const [ana] = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    expect((await me(ana!.token)).round).toBeNull();
    await createRound(cookie); // draft rounds stay hidden
    const res = await me(ana!.token);
    expect(res.round).toBeNull();
    expect(res.person.name).toBe("Ana");
    await json(call(`/santa/me/${ana!.token}/pick`, { method: "POST" }), 409);
  });
});

describe("a full round", () => {
  it("draws, picks, hints and shows matching who-got-who", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee"]);
    const round = await createRound(cookie);
    expect(round.status).toBe("draft");

    await json(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Again", theme: "x", exchangeDate: "2026-12-24" },
        cookie,
      }),
      409,
    );

    const drawn = await json<DrawResponse>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
    );
    expect(drawn.round.status).toBe("drawn");
    expect(drawn.round.participantCount).toBe(4);
    expect(drawn.repeats).toBe(0);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }), 409);

    // Before picking: round info, no receiver.
    for (const p of ps) {
      const res = await me(p.token);
      expect(res.round?.theme).toBe("DIY with Love");
      expect(res.round?.budget).toBe("Up to AED 50");
      expect(res.participating).toBe(true);
      expect(res.participantCount).toBe(4);
      expect(res.hasPicked).toBe(false);
      expect(res.receiver).toBeNull();
    }

    // Dee leaves a hint before anyone picks.
    const dee = ps[3]!;
    await json(
      call(`/santa/me/${dee.token}/hint`, {
        method: "PUT",
        body: { text: "  I love plants 🌱 " },
      }),
    );
    expect((await me(dee.token)).myHint).toBe("I love plants 🌱");
    await json(
      call(`/santa/me/${dee.token}/hint`, { method: "PUT", body: { text: "x".repeat(141) } }),
      400,
    );

    const table = await assignmentsFor(cookie, round.id);
    expect(table).toHaveLength(4);
    expect(table.every((a) => a.pickedAt === null)).toBe(true);

    const receivedBy = new Map<string, string>();
    for (const p of ps) {
      const first = await pick(p.token);
      const again = await pick(p.token);
      expect(again).toEqual(first);
      expect(first.receiver.name).not.toBe(p.name);
      receivedBy.set(p.name, first.receiver.name);

      const expected = table.find((a) => a.giver.id === p.id)!;
      expect(first.receiver.name).toBe(expected.receiver.name);
      expect(first.receiver.hint).toBe(
        expected.receiver.name === "Dee" ? "I love plants 🌱" : null,
      );

      const after = await me(p.token);
      expect(after.hasPicked).toBe(true);
      expect(after.receiver?.name).toBe(first.receiver.name);
    }
    expect(new Set(receivedBy.values()).size).toBe(4);

    const picked = await assignmentsFor(cookie, round.id);
    expect(picked.every((a) => typeof a.pickedAt === "number")).toBe(true);
    const { rounds } = await json<{ rounds: AdminRound[] }>(
      call("/santa/admin/rounds", { cookie }),
    );
    expect(rounds[0]).toMatchObject({ participantCount: 4, pickedCount: 4 });
  });

  it("never exposes other people's matches on a personal link", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const res = await me(ps[0]!.token);
    const text = JSON.stringify(res);
    expect(text).not.toContain(ps[1]!.token);
    expect(text).not.toContain(ps[1]!.id);
    expect(text).not.toContain("Ben");
    expect(text).not.toContain("Cy");
  });

  it("needs at least 3 active people and skips inactive ones", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee"]);
    await json(
      call(`/santa/admin/people/${ps[3]!.id}`, {
        method: "PATCH",
        body: { active: false },
        cookie,
      }),
    );
    await json(
      call(`/santa/admin/people/${ps[2]!.id}`, {
        method: "PATCH",
        body: { active: false },
        cookie,
      }),
    );
    const round = await createRound(cookie);
    const err = await json<{ error: string }>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
      409,
    );
    expect(err.error).toMatch(/at least 3/);

    await json(
      call(`/santa/admin/people/${ps[2]!.id}`, { method: "PATCH", body: { active: true }, cookie }),
    );
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const dee = await me(ps[3]!.token);
    expect(dee.round).not.toBeNull();
    expect(dee.participating).toBe(false);
    await json(call(`/santa/me/${ps[3]!.token}/pick`, { method: "POST" }), 409);
    await json(
      call(`/santa/me/${ps[3]!.token}/hint`, { method: "PUT", body: { text: "hi" } }),
      409,
    );
  });

  it("blocks re-draw after someone picked unless forced, and force resets picks", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve"]);
    const round = await createRound(cookie);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));

    // Nobody picked yet: plain re-draw works.
    await json(call(`/santa/admin/rounds/${round.id}/redraw`, { method: "POST", cookie }));

    await pick(ps[0]!.token);
    const blocked = await json<{ error: string }>(
      call(`/santa/admin/rounds/${round.id}/redraw`, { method: "POST", cookie }),
      409,
    );
    expect(blocked.error).toMatch(/reset everyone/);
    expect((await me(ps[0]!.token)).hasPicked).toBe(true);

    const forced = await json<DrawResponse>(
      call(`/santa/admin/rounds/${round.id}/redraw`, {
        method: "POST",
        body: { force: true },
        cookie,
      }),
    );
    expect(forced.round.pickedCount).toBe(0);
    expect(forced.round.participantCount).toBe(5);
    expect((await me(ps[0]!.token)).hasPicked).toBe(false);
  });

  it("avoids last month's pairs in the next round", async () => {
    const cookie = await login();
    await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve", "Fay"]);
    const first = await createRound(cookie, "November 2026");
    await json(call(`/santa/admin/rounds/${first.id}/draw`, { method: "POST", cookie }));
    await json(call(`/santa/admin/rounds/${first.id}/close`, { method: "POST", cookie }));
    await json(call(`/santa/admin/rounds/${first.id}/close`, { method: "POST", cookie }), 409);

    const second = await createRound(cookie, "December 2026");
    const drawn = await json<DrawResponse>(
      call(`/santa/admin/rounds/${second.id}/draw`, { method: "POST", cookie }),
    );
    expect(drawn.repeats).toBe(0);

    const key = (a: AdminAssignment) => `${a.giver.id}>${a.receiver.id}`;
    const before = new Set((await assignmentsFor(cookie, first.id)).map(key));
    for (const a of await assignmentsFor(cookie, second.id)) expect(before.has(key(a))).toBe(false);
  });

  it("closing hides the round from participants; deleting removes it", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    await json(call(`/santa/me/${ps[0]!.token}/hint`, { method: "PUT", body: { text: "socks" } }));
    await json(call(`/santa/admin/rounds/${round.id}/close`, { method: "POST", cookie }));
    expect((await me(ps[0]!.token)).round).toBeNull();

    await json(call(`/santa/admin/rounds/${round.id}`, { method: "DELETE", cookie }));
    const { rounds } = await json<{ rounds: AdminRound[] }>(
      call("/santa/admin/rounds", { cookie }),
    );
    expect(rounds).toHaveLength(0);
    const left = await env.DB.prepare(
      "SELECT (SELECT count(*) FROM assignments) + (SELECT count(*) FROM hints) AS n",
    ).first<{ n: number }>();
    expect(left?.n).toBe(0);
  });

  it("validates round input", async () => {
    const cookie = await login();
    const err = await json<{ error: string }>(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Dec", theme: "DIY", exchangeDate: "20/12/2026" },
        cookie,
      }),
      400,
    );
    expect(err.error).toMatch(/date/i);
  });

  it("handles big groups (insert chunking under D1's parameter limit)", async () => {
    const cookie = await login();
    await addPeople(
      cookie,
      Array.from({ length: 45 }, (_, i) => `Person ${i + 1}`),
    );
    const round = await createRound(cookie);
    const drawn = await json<DrawResponse>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
    );
    expect(drawn.round.participantCount).toBe(45);
  });
});
