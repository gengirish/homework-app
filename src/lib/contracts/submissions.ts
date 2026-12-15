import { z } from "zod";

import { id } from "./fields";

/** No time is ever sent: the database stamps it (product rule 5). */
export const submitForm = z.object({ submissionId: id });
export const removeFileForm = z.object({ fileId: id });

/** The five sections of the student's dashboard. Each homework is in exactly one (design.md 6.3). */
export const dashboardSections = ["new", "upcoming", "overdue", "submitted", "evaluated"] as const;
export type DashboardSection = (typeof dashboardSections)[number];
