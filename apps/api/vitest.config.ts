import { randomBytes } from "node:crypto";
import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.join(import.meta.dirname, "drizzle"));
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            // Fresh throwaway values on every run, so no password-like strings live in the repo.
            ADMIN_PASSWORD: randomBytes(16).toString("hex"),
            SESSION_SECRET: randomBytes(32).toString("hex"),
            // Keep real login in tests even if a local .dev.vars turns auto-login on.
            DEV_AUTO_LOGIN: "false",
          },
        },
      }),
    ],
    test: {
      setupFiles: ["./test/apply-migrations.ts"],
    },
  };
});
