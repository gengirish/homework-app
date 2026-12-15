/** What went wrong in a call to Auth, read from `error.code`. Never from the message text. */
export type AuthFailure = "rate_limited" | "credentials" | "weak" | "same" | "other";

export function authFailure(error: { code?: string; status?: number }): AuthFailure {
  switch (error.code) {
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rate_limited";
    case "invalid_credentials":
      return "credentials";
    case "weak_password":
      return "weak";
    case "same_password":
      return "same";
    default:
      return error.status === 429 ? "rate_limited" : "other";
  }
}
