import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.wrangler/**",
      "**/.vinext/**",
      "**/.next/**",
      "**/worker-configuration.d.ts",
      "apps/api/drizzle/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Augmenting Wrangler's global `Cloudflare.Env` type requires a namespace.
    files: ["apps/api/src/env.ts"],
    rules: { "@typescript-eslint/no-namespace": "off" },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    ...reactHooks.configs.flat.recommended,
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      // Components fetch on mount via `useEffect(() => void load())`, where every setState
      // happens after an await; this rule can't see that and flags it anyway.
      "react-hooks/set-state-in-effect": "off",
    },
  },
);
