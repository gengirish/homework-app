import { getCountries, getCountryCallingCode, type CountryCode } from "libphonenumber-js";

import { t } from "@/lib/copy";
import { firstCountries } from "@/lib/contracts/fields";

export type CountryOption = { code: string; label: string };

const firstLabels: Record<(typeof firstCountries)[number], string> = {
  AE: t("signin.country.uae"),
  US: t("signin.country.us"),
  GB: t("signin.country.uk"),
  IN: t("signin.country.india"),
};

/**
 * The picker's options: the four countries the institute's families live in, then all others by name.
 * Built on the server and passed down, so the server and the browser always show the same list.
 */
export function countryOptions(): { first: CountryOption[]; others: CountryOption[] } {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const first = firstCountries.map((code) => ({ code, label: firstLabels[code] }));
  const others = getCountries()
    .filter((code: CountryCode) => !(firstCountries as readonly string[]).includes(code))
    .map((code) => ({ code, label: `${names.of(code) ?? code} (+${getCountryCallingCode(code)})` }))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
  return { first, others };
}
