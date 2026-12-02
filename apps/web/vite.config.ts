import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import vinext from "vinext";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    tailwindcss(),
    vinext(),
    cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
      // In dev, run the API Worker alongside so the API service binding works locally,
      // sharing the local D1 state that `npm run db:migrate:local` writes in apps/api.
      auxiliaryWorkers: [{ configPath: "../api/wrangler.jsonc" }],
      persistState: { path: "../api/.wrangler/state" },
    }),
  ],
});
