import { z } from "zod";

import { t } from "@/lib/copy";

import { loginIdShape, newPassword, withLoginId } from "./fields";

/** Sign in with the country, the mobile number (with an optional letter, M2) and a password (M1). */
export const signInForm = withLoginId(
  z.object({
    ...loginIdShape({ empty: t("signin.err.phone_empty"), format: t("signin.err.phone_format") }),
    password: z.string().min(1, t("signin.err.password_empty")),
  }),
  t("signin.err.phone_format"),
);

export type SignInInput = z.output<typeof signInForm>;

/** The change on the profile page. The server also asks admins for 12 characters (M1). */
export const changePasswordForm = z
  .object({
    current: z.string().min(1, t("signin.change_password.err_current")),
    password: newPassword,
    repeat: z.string(),
  })
  .refine(({ password, repeat }) => password === repeat, {
    path: ["repeat"],
    message: t("signin.change_password.err_mismatch"),
  })
  .refine(({ current, password }) => current !== password, {
    path: ["password"],
    message: t("signin.change_password.err_same"),
  });
