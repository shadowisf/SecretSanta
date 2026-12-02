import { env } from "cloudflare:workers";

/**
 * Forwards /api/santa/* to the santa-api Worker over the API Service Binding. The browser only
 * ever talks to this site, so the admin session cookie stays first-party.
 */
async function proxy(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, "");
  if (!path.startsWith("/santa/")) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const headers = new Headers(request.headers);
  headers.delete("host");
  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  const upstream = await env.API.fetch(
    new Request(new URL(path + url.search, "https://santa-api.internal"), {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    }),
  );
  return new Response(upstream.body, upstream);
}

export const dynamic = "force-dynamic";
export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
