/** What a user action gives back when it worked. `message` is ready to show. */
export type Done = { message: string };

export type CreateDone = Done & {
  userId: string;
  name: string;
  mode: "invite" | "temporary";
  /** Shown once, in this result only. Never in an address, a log or the audit. */
  password?: string;
  /** True when the account is made but the class could not be set. */
  classMissing: boolean;
};

export type PasswordDone = Done & { password: string };
