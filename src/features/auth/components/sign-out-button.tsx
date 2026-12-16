"use client";

import { SubmitButton } from "@/components/ui/button";
import { signOut } from "@/features/auth/sign-out";
import { forgetThisDevice } from "@/features/push";
import { t } from "@/lib/copy";

/** Waited for at most this long, so a slow network never stops anyone signing out. */
const FORGET_MS = 3000;

/**
 * Stops pushes to this device while the session still exists (the delete needs it), then signs out
 * (R1.9). forgetThisDevice never throws; a row it couldn't delete goes at the push service's 404 or 410.
 */
async function signOutHere() {
  await Promise.race([forgetThisDevice(), new Promise((done) => setTimeout(done, FORGET_MS))]);
  await signOut();
}

/** In the app header by default; the paused-account page shows it as a full button. */
export function SignOutButton({ variant = "quiet" }: { variant?: "quiet" | "secondary" }) {
  return (
    <form action={signOutHere} className="inline">
      <SubmitButton variant={variant} small={variant === "quiet"}>
        {t("common.sign_out")}
      </SubmitButton>
    </form>
  );
}
