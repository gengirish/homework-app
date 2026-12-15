import type { Role } from "@/lib/contracts/people";

/** What the create form gets back. It lives only in the form's state, so the password is shown once. */
export type Created = {
  personId: string;
  name: string;
  role: Role;
  /** The number as people write it, such as +44 7700 900123 b, for the message to send. Never the internal Auth address. */
  phoneShown: string;
  password: string;
  /** Students that could not be linked. The account exists anyway. */
  linkFailed: number;
};

export type PasswordReset = { personId: string; name: string; password: string };
