import "server-only";

import { z } from "zod";

/** Settings only the server reads. Read on first use, so a build without them still works. */
const schema = z.object({
  /** The domain of the internal Auth addresses made from login IDs (decisions.md, "How M1 is built"). */
  LOGIN_EMAIL_DOMAIN: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/),
});

export function loginEmailDomain(): string {
  return schema.shape.LOGIN_EMAIL_DOMAIN.parse(process.env.LOGIN_EMAIL_DOMAIN);
}
