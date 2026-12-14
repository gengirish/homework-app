import type { IconName } from "@/components/ui/icon";

/** People see Active, Paused and Closed. The database says active, suspended and deactivated. */
export const statusLabel = { active: "Active", suspended: "Paused", deactivated: "Closed" } as const;
export const statusLook: Record<keyof typeof statusLabel, { tone: "ok" | "warn" | "neutral"; icon: IconName }> = {
  active: { tone: "ok", icon: "check" },
  suspended: { tone: "warn", icon: "clock" },
  deactivated: { tone: "neutral", icon: "minus" },
};

export const roleLabel = { student: "Student", teacher: "Teacher", admin: "Admin" } as const;

export const methodLabel = {
  signed_form: "Signed form",
  in_person: "In person",
  message: "Message",
} as const;
export const languageLabel = { en: "English", hi: "Hindi" } as const;

/** "+919000000001" as "90000 00001". Anything else is shown as stored. */
export function formatPhone(phone: string | null): string {
  if (!phone) return "";
  const match = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return match ? `${match[1]} ${match[2]}` : phone;
}
