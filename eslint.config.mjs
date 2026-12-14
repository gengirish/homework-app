import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The secret key skips every row policy, so only these modules may use it (design.md 5.3, R17.5).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/features/{users,auth,whatsapp,files}/**",
      "src/features/reminders/**",
      "src/app/api/jobs/**",
      "src/lib/supabase/admin.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/supabase/admin", "**/supabase/admin.ts"],
              message: "The secret key skips every row policy. Only the modules in design.md 5.3 may use it.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
