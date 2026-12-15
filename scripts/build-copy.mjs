// Turns docs/copy/messaging.md into src/lib/copy/messages.ts. Run `pnpm copy` after editing the document.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("docs/copy/messaging.md", "utf8");
// The glossary and the review list come after the texts.
const errorsAt = source.indexOf("## 12. Glossary");
if (errorsAt < 0) throw new Error("Glossary heading not found");
const messages = new Map();
for (const line of source.slice(0, errorsAt).split(/\r?\n/)) {
  const row = line.match(/^\| ([a-z_]+(?:\.[a-z0-9_]+)+) \| (.+?) \|$/);
  if (!row) continue;
  if (messages.has(row[1])) throw new Error(`Duplicate key ${row[1]}`);
  messages.set(row[1], row[2].replaceAll("\\|", "|"));
}
if (messages.size === 0) throw new Error("No messages found");

mkdirSync("src/lib/copy", { recursive: true });
const body = [...messages].map(([key, text]) => `  ${JSON.stringify(key)}: ${JSON.stringify(text)},`);
writeFileSync(
  "src/lib/copy/messages.ts",
  `// Made by scripts/build-copy.mjs from docs/copy/messaging.md. Don't edit: run \`pnpm copy\`.\nexport const messages = {\n${body.join("\n")}\n} as const;\n`,
);
console.log(`${messages.size} messages`);
