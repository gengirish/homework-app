import type { Role } from "@/lib/contracts/people";

type Actor = { id: string; is_lead: boolean };
type Target = { person_id: string; role: Role };

/**
 * Whether the signed-in admin may change this person's account: only a lead may act on an admin
 * (admin_target_ok in the database). Screens use this to hide what would be refused; the database
 * decides in the end.
 */
export function canManage(actor: Actor, target: Target): boolean {
  return actor.is_lead || target.role !== "admin";
}

export const isSelf = (actor: Actor, target: Target) => actor.id === target.person_id;

/**
 * A coordinator may still edit their own names (G-profiles-03), but not their own email, number,
 * status or password. Everyone else follows canManage.
 */
export function canEditNames(actor: Actor, target: Target): boolean {
  return canManage(actor, target) || isSelf(actor, target);
}
