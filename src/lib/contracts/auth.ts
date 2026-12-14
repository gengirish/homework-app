import { z } from "zod";

import { t } from "@/lib/copy";

import { email, newPassword } from "./fields";

const repeated = { password: newPassword, repeat: z.string() };
const same = ({ password, repeat }: { password: string; repeat: string }) => password === repeat;
const mismatch = { path: ["repeat"], message: t("auth.reset.new_error_mismatch") };

export const signInForm = z.object({ email, password: z.string().min(1, "Enter your password.") });

export const resetRequestForm = z.object({ email });

/** From an invite or reset email. The token is used up only when the form is sent. */
export const linkPasswordForm = z
  .object({ tokenHash: z.string().min(1), type: z.enum(["invite", "recovery"]), ...repeated })
  .refine(same, mismatch);

/** The forced change after a temporary password, and the change on the profile page. */
export const changePasswordForm = z
  .object({ current: z.string().min(1, "Enter your current password."), ...repeated })
  .refine(same, mismatch)
  .refine(({ current, password }) => current !== password, {
    path: ["password"],
    message: t("auth.force_change.error_same"),
  });
