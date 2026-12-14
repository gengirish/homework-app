import { AuthFrame } from "@/components/shell/auth-frame";
import { Loading } from "@/components/ui/feedback";

export default function LoadingPage() {
  return (
    <AuthFrame>
      <Loading />
    </AuthFrame>
  );
}
