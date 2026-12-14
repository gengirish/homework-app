import "server-only";

import { createClient } from "@/lib/supabase/server";

/** The login email and, for a student, the current class and section. Row policies apply. */
export async function getProfileDetails(account: { id: string; role: string }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const email = auth.user?.email ?? null;
  if (account.role !== "student") return { email, className: null, sectionName: null };

  const member = await supabase
    .from("class_members")
    .select("class_id, section_id")
    .eq("student_id", account.id)
    .is("ended_at", null)
    .maybeSingle();
  if (member.error) throw new Error("Could not read the class");
  if (!member.data) return { email, className: null, sectionName: null };

  const [cls, section] = await Promise.all([
    supabase.from("classes").select("name").eq("id", member.data.class_id).maybeSingle(),
    supabase.from("sections").select("name").eq("id", member.data.section_id).maybeSingle(),
  ]);
  if (cls.error || section.error) throw new Error("Could not read the class");
  return { email, className: cls.data?.name ?? null, sectionName: section.data?.name ?? null };
}
