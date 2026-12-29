import type { Plan } from "../types/billing";
import type { OrgPermissionsMe, OrganizationSummary } from "../types/org";
import { clampSeats, formatCents, normalizeTier, teamMinimumSeats, TEAM_BILLING_MESSAGES, TEAM_MAX_SEATS } from "./billing";
import { can } from "./teamAccess";

export const NO_CHECKOUT_URL = "Stripe didn't return a checkout URL.";
export const SEAT_ESTIMATE_NOTE =
  "Estimates use today’s catalog price. Stripe applies your subscription rate. Extra seats can incur an immediate prorated charge. Removing seats may credit the next invoice.";
export const CHOOSE_ORG_INTRO = "Choose an organization you own. Team seats and shared knowledge belong to that organization.";
export const CHOOSE_ORG_NOTE =
  "Continuing makes this organization your active billing account. Your personal plan stays separate. You’ll review seats and pricing before checkout.";
export const CREATE_ORG_OPTION = "Create an organization";

export interface BillingActor {
  orgRole?: string;
  orgPermissions?: string[];
}

export function canBillTeam(actor: BillingActor | null | undefined, subscription: { planTier?: string; status?: string } | null | undefined): boolean {
  if (!actor || !subscription) return false;
  return (
    actor.orgRole === "owner" &&
    can(actor.orgPermissions, "billing.manage") &&
    normalizeTier(subscription.planTier) === "team" &&
    subscription.status === "active"
  );
}

export function checkoutReturnURL(origin: string): string {
  return `${origin}/dashboard/billing`;
}

export function billingErrorMessage(status: number, message: string): string {
  return status === 403 ? TEAM_BILLING_MESSAGES.owner : message;
}

export function ownsTeamOrg(access: Pick<OrgPermissionsMe, "role" | "permissions" | "isPersonal"> | null | undefined): boolean {
  return !!access && !access.isPersonal && access.role === "owner" && can(access.permissions, "billing.manage");
}

export function companyBillingOrg<T extends Pick<OrganizationSummary, "id" | "isPersonal">>(
  primaryOrganizationID: string | null | undefined,
  orgs: readonly T[],
): T | null {
  if (!primaryOrganizationID) return null;
  const id = primaryOrganizationID.toLowerCase();
  return orgs.find((org) => org.id.toLowerCase() === id && org.isPersonal === false) ?? null;
}

export function personalPlanNote(orgName: string): string {
  return `Plans here bill to ${orgName}. Pro is a personal plan, so switch to personal billing to subscribe to it.`;
}

export const PERSONAL_BILLING_MESSAGE = "Billing is back on your personal account.";
export const CREATE_ORG_BILLING_HINT =
  "Creating an organization makes it your active billing account. You can switch back to personal billing on Plans & Billing.";

export function orgOptionLabel(org: Pick<OrganizationSummary, "id" | "name">): string {
  return `${org.name} · ${org.id.slice(0, 8)}`;
}

export function orgNameError(name: string): string | null {
  const length = name.trim().length;
  return length >= 1 && length <= 255 ? null : "Name must be between 1 and 255 characters.";
}

export function seatRange(plan: Pick<Plan, "minimumSeats"> | null | undefined, memberCount: number): { min: number; max: number } {
  return { min: Math.min(teamMinimumSeats(plan, memberCount), TEAM_MAX_SEATS), max: TEAM_MAX_SEATS };
}

export function stepSeats(current: number, delta: number, min: number): number {
  return clampSeats(current + delta, min);
}

export function seatRangeHint(min: number, max: number): string {
  return `Choose ${min} to ${max} seats, including your own.`;
}

export function seatMonthlyTotal(seats: number, plan: Pick<Plan, "currentMonthlyPriceCents" | "currency">): string {
  return formatCents(seats * plan.currentMonthlyPriceCents, plan.currency);
}

export function seatApproval(seats: number, orgName: string): string {
  return `I approve ${seats} seats for ${orgName} at the amount shown.`;
}

export function canSubmitSeats(approved: boolean, seats: number, existingSeats: number | null): boolean {
  return approved && seats !== existingSeats;
}

export function seatsUpdatedMessage(quantity: number): string {
  return `Team seats updated to ${quantity}.`;
}

const STATUS_NOTES: Record<string, string> = {
  trialing: "Trial",
  past_due: "Payment past due",
  unpaid: "Payment unpaid",
  canceled: "Canceled",
  paused: "Paused",
  incomplete: "Payment incomplete",
};

export function subscriptionStatusNote(status: string | undefined): string | null {
  return status ? (STATUS_NOTES[status] ?? null) : null;
}

export function periodLine(
  subscription: { cancelAtPeriodEnd?: boolean; currentPeriodEnd?: string } | null | undefined,
  formatDate: (value: string) => string,
): string | null {
  const end = subscription?.currentPeriodEnd ? formatDate(subscription.currentPeriodEnd) : "";
  if (!end) return null;
  return subscription?.cancelAtPeriodEnd ? `Cancels on ${end}` : `Renews on ${end}`;
}

export const BILLING_OWNER_NOTE = `${TEAM_BILLING_MESSAGES.owner} Ask them to change seats or plans.`;
export const NO_PORTAL_URL = "Stripe didn't return a billing portal URL.";
export const UP_TO_DATE_MESSAGE = "Your plan details are up to date.";
