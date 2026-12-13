import { createExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  AdminAssignment,
  AdminPerson,
  AdminPersonDetail,
  AdminRound,
  AdminRsvps,
  DrawResponse,
  GalleryResponse,
  Look,
  MeResponse,
  Permissions,
  PickResponse,
  SessionResponse,
} from "@santa/shared";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "../src/db/schema";
import app from "../src/index";
import { runAutomations } from "../src/lib/schedule";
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
  const res = await call("/santa/admin/login", {
    method: "POST",
    body: { username: "santa", password: PASSWORD },
  });
  expect(res.status).toBe(200);
  return res.headers.get("Set-Cookie")!.split(";")[0]!;
}

async function addPeople(cookie: string, names: string[]): Promise<AdminPerson[]> {
  const out: AdminPerson[] = [];
  for (const name of names) {
    const { person } = await json<{ person: AdminPerson }>(
      call("/santa/admin/people", { method: "POST", body: { name, groupId: "furchild" }, cookie }),
      201,
    );
    out.push(person);
  }
  return out;
}

const ROUND_BODY = {
  groupId: "furchild",
  theme: "DIY with Love",
  budget: "Up to AED 50",
  drawDate: "2026-12-10",
  exchangeDate: "2026-12-20",
};

function rsvp(token: string, joining: boolean) {
  return call(`/santa/me/${token}/rsvp`, { method: "PUT", body: { joining } });
}

/** Creates a draft round; everyone in `joiners` then taps "I'm joining" on their link. */
async function createRound(
  cookie: string,
  joiners: AdminPerson[] = [],
  label = "December 2026",
): Promise<AdminRound> {
  const { round } = await json<{ round: AdminRound }>(
    call("/santa/admin/rounds", { method: "POST", body: { label, ...ROUND_BODY }, cookie }),
    201,
  );
  for (const p of joiners) await json(rsvp(p.token, true));
  return round;
}

const me = (token: string) => json<MeResponse>(call(`/santa/me/${token}`));
const pick = (token: string) =>
  json<PickResponse>(call(`/santa/me/${token}/pick`, { method: "POST" }));
/** A round's pairings, as the Super Admin sees them (giftees always shown). */
const assignmentsFor = async (cookie: string, roundId: string) =>
  (
    await json<{ assignments: AdminAssignment[] }>(
      call(`/santa/admin/rounds/${roundId}/assignments`, { cookie }),
    )
  ).assignments.map((a) => ({ ...a, receiver: a.receiver! }));

beforeEach(async () => {
  await env.DB.batch(
    ["gift_photos", "rsvps", "assignments", "rounds", "admins", "people", "login_attempts"].map(
      (t) => env.DB.prepare(`DELETE FROM ${t}`),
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
    await json(
      call("/santa/admin/login", { method: "POST", body: { username: "santa", password: "nope" } }),
      401,
    );
    const res = await call("/santa/admin/login", {
      method: "POST",
      body: { username: "santa", password: PASSWORD },
    });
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
      call("/santa/admin/login", { method: "POST", body: { username: "santa", password }, ip });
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

  it("shows a person's page: stats, current round and history", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const detail = (id: string) =>
      json<AdminPersonDetail>(call(`/santa/admin/people/${id}`, { cookie }));

    const fresh = await detail(ps[0]!.id);
    expect(fresh).toMatchObject({ roundsJoined: 0, timesPicked: 0, current: null, history: [] });
    expect(fresh.person.name).toBe("Ana");

    const round = await createRound(cookie, [ps[0]!, ps[1]!]);
    await json(rsvp(ps[2]!.token, false));
    expect((await detail(ps[0]!.id)).current).toMatchObject({ rsvp: "joining", inDraw: false });
    expect((await detail(ps[2]!.id)).current).toMatchObject({ rsvp: "skipping", giftee: null });

    await json(rsvp(ps[2]!.token, true));
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    await pick(ps[0]!.token);

    const ana = await detail(ps[0]!.id);
    const table = await assignmentsFor(cookie, round.id);
    const gave = table.find((a) => a.giver.id === ps[0]!.id)!;
    const got = table.find((a) => a.receiver.id === ps[0]!.id)!;
    expect(ana).toMatchObject({ roundsJoined: 1, timesPicked: 1 });
    expect(ana.current).toMatchObject({ inDraw: true, giftee: { name: gave.receiver.name } });
    expect(ana.current!.pickedAt).toEqual(expect.any(Number));
    expect(ana.history).toHaveLength(1);
    expect(ana.history[0]).toMatchObject({
      round: { id: round.id, status: "drawn" },
      giftee: { name: gave.receiver.name },
      santa: { name: got.giver.name },
    });
    await json(call(`/santa/admin/people/not-an-id`, { cookie }), 404);
  });

  it("only deletes people who were never in a draw", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["A", "B", "C", "D"]);
    const round = await createRound(cookie, ps);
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

  it("shows a draft round as coming soon, where people can join or skip", async () => {
    const cookie = await login();
    const [ana] = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    expect((await me(ana!.token)).round).toBeNull();
    await createRound(cookie);

    const res = await me(ana!.token);
    expect(res.person.name).toBe("Ana");
    expect(res.round).toMatchObject({
      status: "draft",
      theme: "DIY with Love",
      drawDate: "2026-12-10",
      exchangeDate: "2026-12-20",
    });
    expect(res).toMatchObject({ rsvp: null, canRsvp: true, participating: false });
    await json(call(`/santa/me/${ana!.token}/pick`, { method: "POST" }), 409);

    // Answers can change freely until the draw.
    expect(await json(rsvp(ana!.token, true))).toEqual({ rsvp: "joining" });
    expect((await me(ana!.token)).rsvp).toBe("joining");
    expect(await json(rsvp(ana!.token, false))).toEqual({ rsvp: "skipping" });
    expect((await me(ana!.token)).rsvp).toBe("skipping");
    await json(
      call(`/santa/me/${ana!.token}/rsvp`, { method: "PUT", body: { joining: "yes" } }),
      400,
    );
  });
});

describe("a full round", () => {
  it("draws, picks and shows matching who-got-who", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee"]);
    const round = await createRound(cookie, ps);
    expect(round.status).toBe("draft");
    expect(round.drawDate).toBe("2026-12-10");

    await json(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { ...ROUND_BODY, label: "Again" },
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
      expect(first.receiver).toEqual({
        name: expected.receiver.name,
        color: expected.receiver.color,
      });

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
    const round = await createRound(cookie, ps);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const res = await me(ps[0]!.token);
    const text = JSON.stringify(res);
    expect(text).not.toContain(ps[1]!.token);
    expect(text).not.toContain(ps[1]!.id);
    expect(text).not.toContain("Ben");
    expect(text).not.toContain("Cy");
  });

  it("draws only active people who said they're joining", async () => {
    const cookie = await login();
    const [ana, ben, cy, dee, eve] = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve"]);
    await json(
      call(`/santa/admin/people/${dee!.id}`, { method: "PATCH", body: { active: false }, cookie }),
    );
    const round = await createRound(cookie, [ana!, ben!]);
    await json(rsvp(cy!.token, false)); // Cy skips; Eve never answers
    expect(await me(dee!.token)).toMatchObject({ canRsvp: false });
    await json(rsvp(dee!.token, true), 409); // deactivated people can't join

    const summary = await json<AdminRsvps>(
      call(`/santa/admin/rounds/${round.id}/rsvps`, { cookie }),
    );
    const names = (list: { name: string }[]) => list.map((p) => p.name);
    expect(names(summary.joining)).toEqual(["Ana", "Ben"]);
    expect(names(summary.skipping)).toEqual(["Cy"]);
    expect(names(summary.noAnswer)).toEqual(["Eve"]);

    const err = await json<{ error: string }>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
      409,
    );
    expect(err.error).toMatch(/at least 3/);

    await json(rsvp(cy!.token, true)); // Cy changes their mind
    const rounds = await json<{ rounds: AdminRound[] }>(call("/santa/admin/rounds", { cookie }));
    expect(rounds.rounds[0]!.joiningCount).toBe(3);
    const drawn = await json<DrawResponse>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
    );
    expect(drawn.round.participantCount).toBe(3);
    await json(rsvp(eve!.token, true), 409); // too late once names are drawn
    expect((await me(eve!.token)).participating).toBe(false);

    const ps = [ana!, ben!, cy!, dee!];
    const deeView = await me(ps[3]!.token);
    expect(deeView.round).not.toBeNull();
    expect(deeView.participating).toBe(false);
    await json(call(`/santa/me/${ps[3]!.token}/pick`, { method: "POST" }), 409);
  });

  it("blocks re-draw after someone picked unless forced, and force resets picks", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve"]);
    const round = await createRound(cookie, ps);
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

  it("marked people pick again, swapping with someone who hasn't picked", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve"]);
    const round = await createRound(cookie, ps);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const [ana, ben] = ps as [AdminPerson, AdminPerson];
    const mark = (personId: string, marked: boolean) =>
      call(`/santa/admin/rounds/${round.id}/assignments/${personId}`, {
        method: "PATCH",
        body: { marked },
        cookie,
      });
    const row = async (id: string) =>
      (await assignmentsFor(cookie, round.id)).find((a) => a.giver.id === id)!;

    const marked409 = await json<{ error: string }>(mark(ana.id, true), 409);
    expect(marked409.error).toMatch(/haven't opened/); // nothing to redraw before a pick

    const first = await pick(ana.token);
    const bens = await pick(ben.token); // Ben has seen his giftee: his match must never change
    await json(mark(ana.id, true));
    expect(await row(ana.id)).toMatchObject({ redrawMarked: true });

    // Their link looks like they haven't drawn yet.
    expect(await me(ana.token)).toMatchObject({ hasPicked: false, receiver: null });

    const before = await assignmentsFor(cookie, round.id);
    const again = await pick(ana.token);
    expect(again.receiver.name).not.toBe(first.receiver.name);
    expect(again.receiver.name).not.toBe("Ana");
    expect(await me(ana.token)).toMatchObject({ hasPicked: true, receiver: again.receiver });
    expect(await row(ana.id)).toMatchObject({ redrawMarked: false }); // used up
    expect((await me(ben.token)).receiver?.name).toBe(bens.receiver.name);

    const after = await assignmentsFor(cookie, round.id);
    expect(new Set(after.map((a) => a.receiver.id)).size).toBe(5);
    expect(after.every((a) => a.giver.id !== a.receiver.id)).toBe(true);
    const changed = after.filter(
      (a) =>
        a.giver.id !== ana.id &&
        before.find((b) => b.giver.id === a.giver.id)!.receiver.id !== a.receiver.id,
    );
    expect(changed).toHaveLength(1);
    expect(changed[0]!.pickedAt).toBeNull();

    // Picking again without a new mark just shows the same giftee.
    expect((await pick(ana.token)).receiver.name).toBe(again.receiver.name);

    // Unmarking works; and once everyone else has picked, marking is refused.
    await json(mark(ana.id, true));
    await json(mark(ana.id, false));
    expect(await row(ana.id)).toMatchObject({ redrawMarked: false });
    for (const p of ps.slice(2)) await pick(p.token);
    const none = await json<{ error: string }>(mark(ana.id, true), 409);
    expect(none.error).toMatch(/nobody to swap with/);

    await json(call(`/santa/admin/rounds/${round.id}/close`, { method: "POST", cookie }));
    await json(mark(ana.id, false), 409); // only while ongoing
  });

  it("draws a scheduled round at 9am UAE time on its drawing day, then runs it to the end", async () => {
    const cookie = await login();
    const db = drizzle(env.DB, { schema });
    // UTC times: 9am in the UAE is 5am UTC.
    const at = (iso: string) => new Date(iso);
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee"]);
    const round = await createRound(cookie, ps.slice(0, 2)); // drawDate 2026-12-10, exchange 12-20
    const status = async () =>
      (await json<{ rounds: AdminRound[] }>(call("/santa/admin/rounds", { cookie }))).rounds[0]!
        .status;
    const schedule = (what: "schedule" | "unschedule") =>
      call(`/santa/admin/rounds/${round.id}/${what}`, { method: "POST", cookie });

    await json(schedule("schedule"));
    expect(await status()).toBe("scheduled");
    // Still "coming soon" for people, who can still answer.
    expect(await me(ps[2]!.token)).toMatchObject({ round: { status: "draft" }, canRsvp: true });
    await json(rsvp(ps[2]!.token, true)); // 3 joining now... but it's not time yet
    await runAutomations(db, at("2026-12-10T04:59:00Z")); // 8:59am in Dubai
    expect(await status()).toBe("scheduled");

    // Cancelling and re-scheduling works; at 9am it draws.
    await json(schedule("unschedule"));
    expect(await status()).toBe("draft");
    await json(schedule("schedule"));
    await runAutomations(db, at("2026-12-10T05:00:00Z"));
    expect(await status()).toBe("drawn");
    expect(await assignmentsFor(cookie, round.id)).toHaveLength(3);

    // On the exchange day at 9am it turns to "exchange" (people can still pick)...
    await runAutomations(db, at("2026-12-20T04:00:00Z"));
    expect(await status()).toBe("drawn");
    await runAutomations(db, at("2026-12-20T05:00:00Z"));
    expect(await status()).toBe("exchange");
    expect((await pick(ps[0]!.token)).receiver.name).toBeTruthy();
    // ...and a day later it's past.
    await runAutomations(db, at("2026-12-21T04:59:00Z"));
    expect(await status()).toBe("exchange");
    await runAutomations(db, at("2026-12-21T05:00:00Z"));
    expect(await status()).toBe("closed");
  });

  it("waits for 3 people before drawing a scheduled round", async () => {
    const cookie = await login();
    const db = drizzle(env.DB, { schema });
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie, ps.slice(0, 2));
    await json(call(`/santa/admin/rounds/${round.id}/schedule`, { method: "POST", cookie }));
    const done = await runAutomations(db, new Date("2026-12-10T06:00:00Z"));
    expect(done.join()).toMatch(/only 2 joining/);
    await json(rsvp(ps[2]!.token, true));
    await runAutomations(db, new Date("2026-12-10T07:00:00Z")); // tries again the next hour
    const { rounds } = await json<{ rounds: AdminRound[] }>(
      call("/santa/admin/rounds", { cookie }),
    );
    expect(rounds[0]!.status).toBe("drawn");
  });

  it("lets someone who never answered join after the draw and pick straight away", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve", "Fay"]);
    const round = await createRound(cookie, ps.slice(0, 4)); // Eve and Fay never answer
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const [, , , , eve, fay] = ps as AdminPerson[];
    const join = (token: string) => call(`/santa/me/${token}/join`, { method: "POST" });

    expect(await me(eve!.token)).toMatchObject({ participating: false, canJoinLate: true });
    const before = await assignmentsFor(cookie, round.id);
    await json(join(eve!.token));
    expect(await me(eve!.token)).toMatchObject({ participating: true, hasPicked: false });
    const eves = await pick(eve!.token);
    expect(eves.receiver.name).not.toBe("Eve");

    const after = await assignmentsFor(cookie, round.id);
    expect(after).toHaveLength(5);
    expect(new Set(after.map((a) => a.receiver.id)).size).toBe(5);
    expect(after.every((a) => a.giver.id !== a.receiver.id)).toBe(true);
    // Only one existing person's giftee changed, and they hadn't picked.
    const changed = before.filter(
      (b) => after.find((a) => a.giver.id === b.giver.id)!.receiver.id !== b.receiver.id,
    );
    expect(changed).toHaveLength(1);

    // Skipping late is just an answer; once everyone has picked, nobody can join any more.
    await json(rsvp(fay!.token, false));
    expect(await me(fay!.token)).toMatchObject({ canJoinLate: false });
    await json(rsvp(fay!.token, true), 409);
    for (const p of ps.slice(0, 4)) await pick(p.token);
    const lateComer = (await addPeople(cookie, ["Gus"]))[0]!;
    expect(await me(lateComer.token)).toMatchObject({ canJoinLate: false });
    const tooLate = await json<{ error: string }>(join(lateComer.token), 409);
    expect(tooLate.error).toMatch(/too late/);
  });

  it("shares gift photos with everyone from the exchange day on", async () => {
    const cookie = await login();
    const db = drizzle(env.DB, { schema });
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie, ps);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const [ana, ben] = ps as [AdminPerson, AdminPerson];
    // A tiny real JPEG (just its header bytes are checked).
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1]);
    const upload = (token: string, bytes: Uint8Array) =>
      exports.default.fetch(
        new Request(`${BASE}/santa/me/${token}/photo`, {
          method: "PUT",
          headers: { "Content-Type": "image/jpeg", "CF-Connecting-IP": "203.0.113.1" },
          body: bytes,
        }),
      );
    const gallery = (token: string) => json<GalleryResponse>(call(`/santa/me/${token}/gallery`));

    await json(upload(ana.token, jpeg), 409); // pick first
    await pick(ana.token);
    await json(upload(ana.token, new TextEncoder().encode("not a photo")), 415);
    await json(upload(ana.token, new Uint8Array(1_000_000).fill(0xff)), 413);
    await json(upload(ana.token, jpeg));
    expect(await me(ana.token)).toMatchObject({ hasPhoto: true });
    expect((await me(ben.token)).hasPhoto).toBe(false);
    const own = await call(`/santa/me/${ana.token}/photo`);
    expect(own.headers.get("Content-Type")).toBe("image/jpeg");
    expect(new Uint8Array(await own.arrayBuffer())).toEqual(jpeg);

    // The organizer sees it straight away; everyone else only from the exchange day.
    const list = await assignmentsFor(cookie, round.id);
    expect(list.find((a) => a.giver.id === ana.id)).toMatchObject({ hasPhoto: true });
    const adminView = await call(`/santa/admin/rounds/${round.id}/photos/${ana.id}`, { cookie });
    expect(adminView.status).toBe(200);
    expect((await gallery(ben.token)).items).toHaveLength(0);

    await runAutomations(db, new Date("2026-12-20T05:00:00Z")); // exchange day, 9am UAE
    const shared = await gallery(ben.token);
    expect(shared.round).toMatchObject({ status: "exchange" });
    expect(shared.items).toHaveLength(1);
    expect(shared.items[0]!.giver.name).toBe("Ana");
    const image = await call(`/santa${shared.items[0]!.photo}`);
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(jpeg);

    // Still there once the round is past.
    await runAutomations(db, new Date("2026-12-21T05:00:00Z"));
    expect((await gallery(ben.token)).round).toMatchObject({ status: "closed" });
  });

  it("keeps groups apart: admins see only their own group, the Super Admin sees all", async () => {
    const superCookie = await login();
    const { group } = await json<{ group: { id: string; name: string } }>(
      call("/santa/admin/groups", {
        method: "POST",
        body: { name: "Coworkers" },
        cookie: superCookie,
      }),
      201,
    );
    const addAdmin = (body: Record<string, string>) =>
      call("/santa/admin/admins", {
        method: "POST",
        body: { name: "Mia", groupId: group.id, password: "mia-secret-1", ...body },
        cookie: superCookie,
      });
    // "santa" is the Super Admin's; usernames are unique.
    await json(addAdmin({ username: "santa" }), 400);
    await json(addAdmin({ username: "Mia" }), 201); // stored as "mia"
    await json(addAdmin({ username: "mia", name: "Other Mia" }), 409);
    // Signing in needs the right username and password.
    await json(
      call("/santa/admin/login", {
        method: "POST",
        body: { username: "mia", password: "wrong-password" },
        ip: "203.0.113.9",
      }),
      401,
    );
    const res = await call("/santa/admin/login", {
      method: "POST",
      body: { username: "MIA", password: "mia-secret-1" },
      ip: "203.0.113.9",
    });
    expect(res.status).toBe(200);
    const miaCookie = res.headers.get("Set-Cookie")!.split(";")[0]!;
    const session = await json<SessionResponse>(
      call("/santa/admin/session", { cookie: miaCookie }),
    );
    expect(session).toMatchObject({ role: "admin", name: "Mia", groupId: group.id });
    expect(session.groups).toEqual([{ id: group.id, name: "Coworkers" }]);
    await json(call("/santa/admin/admins", { cookie: miaCookie }), 403); // Super Admin only

    // Furchild's people, and Mia's own (whatever group she asks for, hers is used).
    const [ana] = await addPeople(superCookie, ["Ana", "Ben", "Cy"]);
    const mine: AdminPerson[] = [];
    for (const name of ["Dee", "Eve", "Fay"]) {
      const { person } = await json<{ person: AdminPerson }>(
        call("/santa/admin/people", {
          method: "POST",
          body: { name, groupId: "furchild" },
          cookie: miaCookie,
        }),
        201,
      );
      mine.push(person);
    }
    expect(mine.every((p) => p.groupId === group.id)).toBe(true);
    const miaSees = await json<{ people: AdminPerson[] }>(
      call("/santa/admin/people", { cookie: miaCookie }),
    );
    expect(miaSees.people.map((p) => p.name)).toEqual(["Dee", "Eve", "Fay"]);
    await json(call(`/santa/admin/people/${ana!.id}`, { cookie: miaCookie }), 404);
    await json(
      call(`/santa/admin/people/${ana!.id}`, { method: "DELETE", cookie: miaCookie }),
      404,
    );
    const superSees = await json<{ people: AdminPerson[] }>(
      call("/santa/admin/people", { cookie: superCookie }),
    );
    expect(superSees.people).toHaveLength(6);
    const onlyCoworkers = await json<{ people: AdminPerson[] }>(
      call(`/santa/admin/people?group=${group.id}`, { cookie: superCookie }),
    );
    expect(onlyCoworkers.people).toHaveLength(3);

    // Each group runs its own round, both active at once.
    const furchildRound = await createRound(
      superCookie,
      superSees.people.filter((p) => p.groupId === "furchild"),
    );
    const { round: miaRound } = await json<{ round: AdminRound }>(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Coworkers Dec", ...ROUND_BODY },
        cookie: miaCookie,
      }),
      201,
    );
    expect(miaRound.groupId).toBe(group.id);
    for (const p of mine) await json(rsvp(p.token, true));
    // Even if a Furchild person somehow ended up "joining" the coworkers' round (the app never
    // allows it: links only show their own group's round), the draw leaves them out.
    await env.DB.prepare(
      "INSERT INTO rsvps (round_id, person_id, joining, updated_at) VALUES (?, ?, 1, 0)",
    )
      .bind(miaRound.id, ana!.id)
      .run();
    await json(
      call(`/santa/admin/rounds/${furchildRound.id}/draw`, { method: "POST", cookie: superCookie }),
    );
    await json(
      call(`/santa/admin/rounds/${miaRound.id}/draw`, { method: "POST", cookie: miaCookie }),
    );
    // Nobody is ever matched across groups: every giver and giftee is from the round's group.
    const groupOf = new Map(superSees.people.map((p) => [p.id, p.groupId]));
    for (const [round, groupId] of [
      [furchildRound, "furchild"],
      [miaRound, group.id],
    ] as const) {
      const pairs = await assignmentsFor(superCookie, round.id);
      expect(pairs).toHaveLength(3);
      for (const pair of pairs) {
        expect(groupOf.get(pair.giver.id)).toBe(groupId);
        expect(groupOf.get(pair.receiver.id)).toBe(groupId);
      }
    }
    await json(call(`/santa/admin/rounds/${furchildRound.id}`, { cookie: miaCookie }), 404);
    const miaRounds = await json<{ rounds: AdminRound[] }>(
      call("/santa/admin/rounds", { cookie: miaCookie }),
    );
    expect(miaRounds.rounds.map((r) => r.id)).toEqual([miaRound.id]);
    // Participants only ever see their own group's round and people.
    const deePick = await pick(mine[0]!.token);
    expect(["Eve", "Fay"]).toContain(deePick.receiver.name);
    expect((await me(ana!.token)).round?.id).toBe(furchildRound.id);

    // Editing a shared starting theme gives Mia's group its own copy; Furchild's stays as is.
    const { looks: miaLooks } = await json<{ looks: Look[] }>(
      call("/santa/admin/looks", { cookie: miaCookie }),
    );
    const golden = miaLooks.find((l) => l.id === "golden")!;
    const { look: copy } = await json<{ look: Look }>(
      call("/santa/admin/looks/golden", {
        method: "PATCH",
        body: { ...golden, name: "Our Gold" },
        cookie: miaCookie,
      }),
    );
    expect(copy).toMatchObject({ name: "Our Gold", groupId: group.id });
    expect(copy.id).not.toBe("golden");
    const { looks: superLooks } = await json<{ looks: Look[] }>(
      call("/santa/admin/looks?group=furchild", { cookie: superCookie }),
    );
    expect(superLooks.find((l) => l.id === "golden")!.name).toBe("Golden Glow");
    // Every theme is visible to (and usable by) everyone, credited to whoever made it.
    expect(superLooks.find((l) => l.id === copy.id)).toMatchObject({ author: "Mia" });
    expect(superLooks.find((l) => l.id === "golden")).toMatchObject({ author: "Santa" });
    await json(call("/santa/admin/looks/golden", { method: "DELETE", cookie: miaCookie }), 403);
    // Tidy up (themes aren't cleared between tests): Mia can delete her group's own theme.
    await json(call(`/santa/admin/looks/${copy.id}`, { method: "DELETE", cookie: miaCookie }));
  });

  it("still lets admins made before usernames sign in, and upgrades their password", async () => {
    // An admin stored the old way: only a keyed hash of the password, no salted hash yet.
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(env.SESSION_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        key,
        new TextEncoder().encode("admin-password:old-secret-1"),
      ),
    );
    const legacyKey = btoa(String.fromCharCode(...sig))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    await env.DB.prepare(
      "INSERT INTO admins (id, name, username, group_id, password_key, created_at) VALUES ('old-admin', 'Old Admin', 'oldadmin', 'furchild', ?, 0)",
    )
      .bind(legacyKey)
      .run();

    const signIn = (password: string) =>
      call("/santa/admin/login", {
        method: "POST",
        body: { username: "oldadmin", password },
        ip: "203.0.113.30",
      });
    expect((await signIn("old-secret-1")).status).toBe(200);
    const row = await env.DB.prepare(
      "SELECT password_hash, password_salt, password_key FROM admins WHERE id = 'old-admin'",
    ).first<{
      password_hash: string | null;
      password_salt: string | null;
      password_key: string | null;
    }>();
    expect(row).toMatchObject({ password_key: null });
    expect(row!.password_hash).toBeTruthy();
    expect(row!.password_salt).toBeTruthy();
    // Same password still works after the upgrade; a wrong one doesn't.
    expect((await signIn("old-secret-1")).status).toBe(200);
    expect((await signIn("wrong-secret")).status).toBe(401);
  });

  it("lets the Super Admin decide what admins and givers may do", async () => {
    const superCookie = await login();
    const { group } = await json<{ group: { id: string } }>(
      call("/santa/admin/groups", { method: "POST", body: { name: "Team" }, cookie: superCookie }),
      201,
    );
    await json(
      call("/santa/admin/admins", {
        method: "POST",
        body: { name: "Kai", username: "kai", groupId: group.id, password: "kai-secret-1" },
        cookie: superCookie,
      }),
      201,
    );
    const res = await call("/santa/admin/login", {
      method: "POST",
      body: { username: "kai", password: "kai-secret-1" },
      ip: "203.0.113.20",
    });
    const kai = res.headers.get("Set-Cookie")!.split(";")[0]!;
    const setPermissions = (body: unknown, cookie = superCookie) =>
      call("/santa/admin/permissions", { method: "PUT", body, cookie });

    // Everything starts allowed; only the Super Admin can change it.
    const { permissions } = await json<{ permissions: Permissions }>(
      call("/santa/admin/permissions", { cookie: kai }),
    );
    expect(Object.values(permissions.admin).every(Boolean)).toBe(true);
    await json(setPermissions(permissions, kai), 403);

    const people: AdminPerson[] = [];
    for (const name of ["P1", "P2", "P3"]) {
      const { person } = await json<{ person: AdminPerson }>(
        call("/santa/admin/people", { method: "POST", body: { name }, cookie: kai }),
        201,
      );
      people.push(person);
    }
    const { round } = await json<{ round: AdminRound }>(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Team", ...ROUND_BODY },
        cookie: kai,
      }),
      201,
    );
    for (const p of people) await json(rsvp(p.token, true));

    // Switch some off: Kai can't add people or draw, and giftees are hidden from him.
    await json(
      setPermissions({
        admin: { managePeople: false, drawRounds: false, seeMatches: false },
        giver: { sharePhotos: false, joinLate: false },
      }),
    );
    const refused = await json<{ error: string }>(
      call("/santa/admin/people", { method: "POST", body: { name: "P4" }, cookie: kai }),
      403,
    );
    expect(refused.error).toMatch(/permission to add or edit people/);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie: kai }), 403);
    await json(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie: superCookie }),
    );
    const asKai = await json<{ assignments: AdminAssignment[] }>(
      call(`/santa/admin/rounds/${round.id}/assignments`, { cookie: kai }),
    );
    expect(asKai.assignments.every((a) => a.receiver === null)).toBe(true);
    expect((await assignmentsFor(superCookie, round.id)).every((a) => a.receiver)).toBe(true);

    // Givers: no photos, no late joining.
    await pick(people[0]!.token);
    expect((await me(people[0]!.token)).can).toMatchObject({
      sharePhotos: false,
      seeGallery: true,
    });
    const photo = await exports.default.fetch(
      new Request(`${BASE}/santa/me/${people[0]!.token}/photo`, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg", "CF-Connecting-IP": "203.0.113.1" },
        body: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
      }),
    );
    expect(photo.status).toBe(403);

    // Back to everything allowed for the other tests.
    await json(setPermissions({}));
    await json(call(`/santa/admin/rounds/${round.id}`, { method: "DELETE", cookie: superCookie }));
  });

  it("turns an active round back into a draft", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee"]);
    const round = await createRound(cookie, ps);
    const undraw = () => call(`/santa/admin/rounds/${round.id}/undraw`, { method: "POST", cookie });

    await json(undraw(), 409); // still a draft: nothing to undo
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    await pick(ps[0]!.token);

    const { round: back } = await json<{ round: AdminRound }>(undraw());
    expect(back).toMatchObject({ status: "draft", joiningCount: 4, pickedCount: 0 });
    expect(await assignmentsFor(cookie, round.id)).toHaveLength(0);
    // Links show coming soon again, with answers kept and changeable.
    expect(await me(ps[0]!.token)).toMatchObject({
      round: { status: "draft" },
      rsvp: "joining",
      canRsvp: true,
      hasPicked: false,
      receiver: null,
    });
    await json(rsvp(ps[3]!.token, false));

    // And it can be drawn again, with the new answers.
    const { round: redrawn } = await json<DrawResponse>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
    );
    expect(redrawn).toMatchObject({ status: "drawn", participantCount: 3 });

    await json(call(`/santa/admin/rounds/${round.id}/close`, { method: "POST", cookie }));
    await json(undraw(), 409); // past rounds stay past
  });

  it("never hands out the same name twice when everyone picks at once", async () => {
    const cookie = await login();
    const names = ["Ana", "Ben", "Cy", "Dee", "Eve", "Fay", "Gus", "Hal"];
    const ps = await addPeople(cookie, names);
    // A few rounds, so the requests interleave in different ways.
    for (let r = 0; r < 4; r++) {
      const round = await createRound(cookie, ps, `Race ${r}`);
      await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
      // Three people have seen their giftee and are marked for a redraw...
      const marked = ps.slice(0, 3);
      for (const p of marked) await pick(p.token);
      for (const p of marked) {
        await json(
          call(`/santa/admin/rounds/${round.id}/assignments/${p.id}`, {
            method: "PATCH",
            body: { marked: true },
            cookie,
          }),
        );
      }
      // ...then they and everyone else pick at the same moment (marked people twice, like a
      // double tap).
      const pickers = [...marked, ...marked, ...ps.slice(3)];
      const shown = await Promise.all(
        pickers.map(async (p) => [p.id, await pick(p.token)] as const),
      );

      const saved = await assignmentsFor(cookie, round.id);
      // Everyone was shown exactly the giftee that's saved for them...
      for (const [id, res] of shown) {
        const mine = saved.find((a) => a.giver.id === id)!;
        expect(res.receiver.name).toBe(mine.receiver.name);
      }
      // ...nobody got themselves, every name is out exactly once, and the marks are used up.
      expect(saved.every((a) => a.giver.id !== a.receiver.id)).toBe(true);
      expect(new Set(saved.map((a) => a.receiver.id)).size).toBe(names.length);
      expect(saved.every((a) => !a.redrawMarked && a.pickedAt !== null)).toBe(true);

      await json(call(`/santa/admin/rounds/${round.id}/close`, { method: "POST", cookie }));
    }
  });

  it("refuses to show a name that someone else also has", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie, ps);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    const [ana, ben] = ps as [AdminPerson, AdminPerson];

    // Force the impossible: lift the one-Santa-per-person rule and give Ben Ana's giftee.
    await env.DB.exec("DROP INDEX assignments_round_receiver");
    try {
      await env.DB.prepare(
        `UPDATE assignments SET receiver_id =
           (SELECT receiver_id FROM assignments WHERE round_id = ?1 AND giver_id = ?2)
         WHERE round_id = ?1 AND giver_id = ?3`,
      )
        .bind(round.id, ana.id, ben.id)
        .run();

      for (const p of [ana, ben]) {
        const res = await json<{ error: string }>(
          call(`/santa/me/${p.token}/pick`, { method: "POST" }),
          409,
        );
        expect(res.error).toBe("This person has already been picked. Please try again.");
      }
    } finally {
      await env.DB.exec("DELETE FROM assignments");
      await env.DB.exec(
        "CREATE UNIQUE INDEX assignments_round_receiver ON assignments (round_id, receiver_id)",
      );
    }
  });

  it("avoids last month's pairs in the next round", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy", "Dee", "Eve", "Fay"]);
    const first = await createRound(cookie, ps, "November 2026");
    await json(call(`/santa/admin/rounds/${first.id}/draw`, { method: "POST", cookie }));
    await json(call(`/santa/admin/rounds/${first.id}/close`, { method: "POST", cookie }));
    await json(call(`/santa/admin/rounds/${first.id}/close`, { method: "POST", cookie }), 409);

    const second = await createRound(cookie, ps, "December 2026");
    const drawn = await json<DrawResponse>(
      call(`/santa/admin/rounds/${second.id}/draw`, { method: "POST", cookie }),
    );
    expect(drawn.repeats).toBe(0);

    const key = (a: AdminAssignment) => `${a.giver.id}>${a.receiver!.id}`;
    const before = new Set((await assignmentsFor(cookie, first.id)).map(key));
    for (const a of await assignmentsFor(cookie, second.id)) expect(before.has(key(a))).toBe(false);
  });

  it("closing hides the round from participants; deleting removes it and its answers", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie, ps);
    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    await json(call(`/santa/admin/rounds/${round.id}/close`, { method: "POST", cookie }));
    expect((await me(ps[0]!.token)).round).toBeNull();

    await json(call(`/santa/admin/rounds/${round.id}`, { method: "DELETE", cookie }));
    const { rounds } = await json<{ rounds: AdminRound[] }>(
      call("/santa/admin/rounds", { cookie }),
    );
    expect(rounds).toHaveLength(0);
    const left = await env.DB.prepare(
      "SELECT (SELECT count(*) FROM assignments) + (SELECT count(*) FROM rsvps) AS n",
    ).first<{ n: number }>();
    expect(left?.n).toBe(0);
  });

  it("edits a round's details while it's open, but not once it's past", async () => {
    const cookie = await login();
    const ps = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie, ps);
    const edit = (body: object) =>
      call(`/santa/admin/rounds/${round.id}`, { method: "PATCH", body, cookie });

    const { round: edited } = await json<{ round: AdminRound }>(
      edit({ theme: "Cozy & Handmade", budget: "Up to AED 15", exchangeDate: "2026-12-22" }),
    );
    expect(edited).toMatchObject({
      theme: "Cozy & Handmade",
      budget: "Up to AED 15",
      exchangeDate: "2026-12-22",
      drawDate: "2026-12-10",
      status: "draft",
    });
    expect((await me(ps[0]!.token)).round?.theme).toBe("Cozy & Handmade");

    // The drawing day can't move past the exchange day, either way round.
    await json(edit({ drawDate: "2026-12-23" }), 400);
    await json(edit({ exchangeDate: "2026-12-09" }), 400);
    await json(edit({}), 400);

    await json(call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }));
    await json(edit({ budget: "Up to AED 20" })); // still editable while ongoing
    await json(call(`/santa/admin/rounds/${round.id}/close`, { method: "POST", cookie }));
    await json(edit({ budget: "Up to AED 25" }), 409);
  });

  it("gives each round a look that participants see, and validates it", async () => {
    const cookie = await login();
    const [ana] = await addPeople(cookie, ["Ana", "Ben", "Cy"]);
    const round = await createRound(cookie);
    expect(round.look).toBe("default");
    expect((await me(ana!.token)).round?.look).toMatchObject({ id: "default", name: "Default" });

    const edit = (body: object) =>
      call(`/santa/admin/rounds/${round.id}`, { method: "PATCH", body, cookie });
    const { round: edited } = await json<{ round: AdminRound }>(edit({ look: "cozy-night" }));
    expect(edited.look).toBe("cozy-night");
    expect((await me(ana!.token)).round?.look).toMatchObject({
      id: "cozy-night",
      object: "tin",
      colors: { page: "#151b2e" },
    });
    await json(edit({ look: "neon-disco" }), 400);

    await json(call(`/santa/admin/rounds/${round.id}`, { method: "DELETE", cookie }));
    const { round: withLook } = await json<{ round: AdminRound }>(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Jan", ...ROUND_BODY, look: "winter" },
        cookie,
      }),
      201,
    );
    expect(withLook.look).toBe("winter");
  });

  it("serves each group's current theme (the open round's, else Default)", async () => {
    const cookie = await login();
    const [ana] = await addPeople(cookie, ["Ana"]);
    const viaLink = async () =>
      (await json<{ look: Look }>(call(`/santa/look?token=${ana!.token}`))).look;
    const asAdmin = async () =>
      (await json<{ look: Look }>(call("/santa/look?group=furchild", { cookie }))).look;
    expect(await viaLink()).toMatchObject({ id: "default" }); // between rounds
    const round = await createRound(cookie);
    await json(
      call(`/santa/admin/rounds/${round.id}`, {
        method: "PATCH",
        body: { look: "golden" },
        cookie,
      }),
    );
    expect(await viaLink()).toMatchObject({ id: "golden", name: "Golden Glow" });
    expect(await asAdmin()).toMatchObject({ id: "golden" });
    // Without a link or a sign-in there's no group to go by: the Default theme.
    expect((await json<{ look: Look }>(call("/santa/look"))).look).toMatchObject({ id: "default" });
  });

  it("lets the organizer add, edit and delete themes", async () => {
    const cookie = await login();
    const list = async () =>
      (await json<{ looks: Look[] }>(call("/santa/admin/looks", { cookie }))).looks;
    const seeded = await list();
    expect(seeded.map((l) => l.id)).toContain("default");
    expect(seeded).toHaveLength(21);
    // Each starting theme has its own gift ideas; only DIY with Love is about making things.
    expect(seeded.find((l) => l.id === "diy")).toMatchObject({ ideasTitle: "Make it by hand" });
    expect(seeded.find((l) => l.id === "golden")!.ideas).toContain("Gold-foil chocolates");
    expect(seeded.every((l) => l.ideas.length >= 3)).toBe(true);
    // Decorative touches carried over: crafty themes have them all, clean ones none.
    expect(seeded.find((l) => l.id === "diy")).toMatchObject({
      name: "DIY with Love (Christmas)",
      touches: { tilt: true, giftTilt: true, tape: true, seam: true, dashed: true },
    });
    expect(Object.values(seeded.find((l) => l.id === "default")!.touches)).not.toContain(true);

    const body = {
      name: "Peppermint Party",
      blurb: "Pink and mint",
      colors: {
        page: "#ffeef2",
        card: "#ffffff",
        primary: "#e63962",
        secondary: "#2bb3a3",
        highlight: "#ffd166",
        text: "#2a1a1f",
      },
      headingFont: "fredoka",
      bodyFont: "nunito",
      object: "jar",
      patterns: "candy",
    };
    const { look } = await json<{ look: Look }>(
      call("/santa/admin/looks", { method: "POST", body, cookie }),
      201,
    );
    expect(look).toMatchObject({
      name: "Peppermint Party",
      object: "jar",
      ideasTitle: "Gift ideas",
    });
    expect(look.ideas.length).toBeGreaterThanOrEqual(3); // defaults when none are given
    await json(
      call("/santa/admin/looks", {
        method: "POST",
        body: { ...body, ideas: ["Just one"] },
        cookie,
      }),
      400,
    );
    await json(
      call("/santa/admin/looks", { method: "POST", body: { ...body, object: "rocket" }, cookie }),
      400,
    );

    const { look: edited } = await json<{ look: Look }>(
      call(`/santa/admin/looks/${look.id}`, {
        method: "PATCH",
        body: { ...body, name: "Peppermint" },
        cookie,
      }),
    );
    expect(edited.name).toBe("Peppermint");
    // Touches switch on and off one by one.
    const { look: touched } = await json<{ look: Look }>(
      call(`/santa/admin/looks/${look.id}`, {
        method: "PATCH",
        body: {
          ...body,
          name: "Peppermint",
          touches: { tilt: false, giftTilt: true, tape: false, seam: true, dashed: false },
        },
        cookie,
      }),
    );
    expect(touched.touches).toEqual({
      tilt: false,
      giftTilt: true,
      tape: false,
      seam: true,
      dashed: false,
      snow: false, // not sent: off by default
    });
    // Christmas themes have falling snow; the others don't.
    const all = await list();
    expect(all.find((l) => l.id === "winter")!.touches.snow).toBe(true);
    expect(all.find((l) => l.id === "spooky-season")!.touches.snow).toBe(false);

    // A round using it falls back to Default when it's deleted.
    const round = await json<{ round: AdminRound }>(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Jan", ...ROUND_BODY, look: look.id },
        cookie,
      }),
      201,
    );
    expect(round.round.look).toBe(look.id);
    await json(call(`/santa/admin/looks/${look.id}`, { method: "DELETE", cookie }));
    expect((await list()).find((l) => l.id === look.id)).toBeUndefined();
    const { rounds } = await json<{ rounds: AdminRound[] }>(
      call("/santa/admin/rounds", { cookie }),
    );
    expect(rounds[0]!.look).toBe("default");

    await json(call("/santa/admin/looks/default", { method: "DELETE", cookie }), 409);
    await json(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { label: "Feb", ...ROUND_BODY, look: "nope" },
        cookie,
      }),
      400,
    );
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

    const late = await json<{ error: string }>(
      call("/santa/admin/rounds", {
        method: "POST",
        body: { ...ROUND_BODY, label: "Dec", drawDate: "2026-12-21" },
        cookie,
      }),
      400,
    );
    expect(late.error).toMatch(/on or before the exchange day/);
  });

  it("handles big groups (insert chunking under D1's parameter limit)", async () => {
    const cookie = await login();
    const ps = await addPeople(
      cookie,
      Array.from({ length: 45 }, (_, i) => `Person ${i + 1}`),
    );
    const round = await createRound(cookie, ps);
    const drawn = await json<DrawResponse>(
      call(`/santa/admin/rounds/${round.id}/draw`, { method: "POST", cookie }),
    );
    expect(drawn.round.participantCount).toBe(45);
  });
});
