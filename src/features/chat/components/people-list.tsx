import type { GroupPersonRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

const sections = [
  { role: "teacher", title: "info.section_teachers" },
  { role: "student", title: "info.section_students" },
  { role: "parent", title: "info.section_parents" },
  { role: "admin", title: "info.section_admins" },
] as const;

/**
 * Members by role, teachers first. Names and role labels only: group_people has no other column to show
 * (rule 2), and the contract drops any that might be added.
 */
export function PeopleList({ people }: { people: GroupPersonRow[] }) {
  if (people.length === 0) return <p className="muted">{t("info.empty_members")}</p>;
  return (
    <>
      {sections.map(({ role, title }) => {
        const inRole = people.filter((person) => person.role === role);
        if (inRole.length === 0) return null;
        return (
          <section key={role} aria-labelledby={`people-${role}`}>
            <h3 id={`people-${role}`}>{t(title)}</h3>
            <ul className="list">
              {inRole.map((person) => (
                <li key={person.person_id} className="item">
                  <p className="item-title">
                    {person.display_name}
                    {person.is_me && <> {t("info.you_suffix")}</>}
                  </p>
                  <p className="item-meta">{person.label}</p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
