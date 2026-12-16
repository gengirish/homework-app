// Writes .env.local from the running local Supabase. Local keys only: never put hosted keys here.
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const status = execSync("supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const value = (name) => {
  const found = status.match(new RegExp(`^${name}="?([^"\\r\\n]+)`, "m"));
  if (!found) throw new Error(`supabase status didn't give ${name}. Is the local Supabase running?`);
  return found[1];
};
writeFileSync(
  ".env.local",
  [
    `NEXT_PUBLIC_SUPABASE_URL=${value("API_URL")}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${value("PUBLISHABLE_KEY")}`,
    `SUPABASE_SECRET_KEY=${value("SECRET_KEY")}`,
    // The server can't sign anyone in without it (src/lib/server-env.ts). Invented domain, as in .env.example.
    "LOGIN_EMAIL_DOMAIN=login.example.com",
    "APP_URL=http://localhost:3000",
    "",
  ].join("\n"),
);
console.log("Wrote .env.local");
