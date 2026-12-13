import type { DrizzleD1Database } from "drizzle-orm/d1";
import type * as schema from "./db/schema";
import type { AdminIdentity } from "./lib/session";

declare global {
  namespace Cloudflare {
    interface Env {
      /** Wrangler secret: the admin dashboard password. */
      ADMIN_PASSWORD: string;
      /** Wrangler secret: signs admin session cookies (at least 32 characters). */
      SESSION_SECRET: string;
    }
  }
}

export type Db = DrizzleD1Database<typeof schema>;

export interface AppEnv {
  Bindings: Env;
  Variables: { db: Db; admin: AdminIdentity };
}
