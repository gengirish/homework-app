import type { Metadata } from "next";

import { AuthFrame } from "@/components/shell/auth-frame";
import { ResetRequestForm } from "@/features/auth/components/reset-request-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame>
      <ResetRequestForm />
    </AuthFrame>
  );
}
