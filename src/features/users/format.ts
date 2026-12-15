import { parsePhoneNumberFromString, getCountries, getCountryCallingCode, type CountryCode } from "libphonenumber-js";

import { firstCountries } from "@/lib/contracts/fields";
import { t } from "@/lib/copy";
import type { PersonRow } from "@/lib/contracts/people";

/** "+44 7700 900123 b": the number as people write it, then the letter for a shared phone. Admin screens only. */
export function showLogin(phone: string, suffix: string | null): string {
  const number = parsePhoneNumberFromString(phone);
  const text = number ? number.formatInternational() : phone;
  return suffix ? `${text} ${suffix}` : text;
}

/** The country and the number as typed in the box, for the change-login form: "GB" and "07700 900123 b". */
export function splitLogin(phone: string, suffix: string | null): { country: string; number: string } {
  const parsed = parsePhoneNumberFromString(phone);
  const country = parsed?.country ?? "GB";
  const national = parsed ? parsed.formatNational() : phone;
  return { country, number: suffix ? `${national} ${suffix}` : national };
}

/** The initials in the round badge. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export type CountryOption = { code: string; label: string };

/** The country picker: the four main countries first, then the rest in name order (design 6.1). */
export function countryOptions(): CountryOption[] {
  const names = new Intl.DisplayNames("en", { type: "region" });
  const label = (code: CountryCode) => `${names.of(code) ?? code} (+${getCountryCallingCode(code)})`;
  const first = firstCountries.map((code) => ({ code, label: label(code) }));
  const rest = getCountries()
    .filter((code) => !(firstCountries as readonly string[]).includes(code))
    .map((code) => ({ code, label: label(code) }))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
  return [...first, ...rest];
}

/** The role in words for the list: "Parent of Riya", "Lead admin". */
export function roleLabel(person: Pick<PersonRow, "role" | "is_lead">, childNames: string[] = []): string {
  switch (person.role) {
    case "teacher":
      return t("role.teacher");
    case "student":
      return t("role.student");
    case "admin":
      return t(person.is_lead ? "role.lead" : "role.admin");
    case "parent": {
      const [first, second] = childNames.map((name) => name.split(/\s+/)[0] ?? name);
      if (!first) return t("role.parent_unlinked");
      if (childNames.length === 1) return t("role.parent", { first_name: first });
      if (childNames.length === 2 && second) return t("role.parent_two", { first_name: first, second_first_name: second });
      return t("role.parent_many", { first_name: first, count: childNames.length - 1 });
    }
  }
}

/** People see Paused and Closed; the database says suspended and deactivated. */
export function statusLabel(status: PersonRow["status"]): string {
  return t(
    status === "active" ? "people.row.status_active" : status === "suspended" ? "people.row.status_suspended" : "people.row.status_deactivated",
  );
}
