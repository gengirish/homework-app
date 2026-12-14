import { t } from "@/lib/copy";

const amount = (count: number) => (count === 0 ? "none" : count === 1 ? "one" : "many");

/** The tick box texts that change with the number of open homework items. */
export const moveOpenLabel = (count: number) => {
  const kind = amount(count);
  return kind === "many" ? t("admin.classes.move_open_many", { count }) : t(`admin.classes.move_open_${kind}`);
};

export const replaceOpenLabel = (count: number, teacher: string) => {
  const kind = amount(count);
  return kind === "many"
    ? t("admin.classes.replace_open_many", { count, teacher })
    : t(`admin.classes.replace_open_${kind}`, { teacher });
};

export const leftText = (moved: number, left: number) => t("admin.classes.transfer_result_left", { moved, left });
