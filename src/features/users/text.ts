/**
 * Texts that docs/copy/ui-copy.md does not have yet. The lead should add them there and move them
 * into src/lib/copy, then these lines can go.
 */
export const extra = {
  searchHint: "Email search finds students only. For teachers and admins, search by name.",
  createNotMade: "The account was not made, so no one can sign in with it. Check the email and try again.",
  createClassMissing:
    "The account for {name} is made, but the class could not be set. Open the Classes page and place {name} there.",
  resendNotPending: "{name} has already chosen a password, so there is nothing to resend.",
  noMail: "This address cannot receive mail. Set a temporary password instead.",
  resetNotPending: "{name} has not accepted the invite yet. Send a new invite instead.",
  resetSent: "A password reset email is on its way to {name}.",
  passwordFailed:
    "{name} must now change the password, but the new temporary password was not set. Try again.",
  ownPassword: "You cannot set a temporary password for your own account.",
  phoneBlocked:
    "The guardian's number cannot be removed or changed while WhatsApp alerts are on. Withdraw consent first.",
} as const;
