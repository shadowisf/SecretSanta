import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";

/** Stops the request with a JSON `{ error }` response (rendered by the app's error handler). */
export function fail(status: ContentfulStatusCode, message: string): never {
  throw new HTTPException(status, { message });
}

/** Reads the JSON body and validates it, failing with a 400 that names the first problem. */
export async function parseJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.output<T>> {
  let raw: unknown = {};
  const text = await c.req.text();
  if (text.trim() !== "") {
    try {
      raw = JSON.parse(text);
    } catch {
      fail(400, "Request body must be JSON");
    }
  }
  const result = schema.safeParse(raw);
  if (!result.success) fail(400, result.error.issues[0]?.message ?? "Invalid request");
  return result.data;
}
