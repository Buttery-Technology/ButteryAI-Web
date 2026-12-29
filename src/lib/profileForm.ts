import { normalizeUsername, usernameError } from "./account";

export interface ProfileFields {
  name: string;
  username: string;
  country: string;
  industry: string;
  purpose: string;
}

export type UsernameStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "result"; available: boolean; message: string };

export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_DEBOUNCE_MS = 400;
export const USERNAME_TAKEN = "Username is already taken";

export function shouldCheckUsername(value: string, initial: string): boolean {
  const normalized = normalizeUsername(value);
  return normalized.length >= USERNAME_MIN_LENGTH && normalized !== normalizeUsername(initial) && usernameError(value) === null;
}

export function profileChanges(initial: ProfileFields, current: ProfileFields): Partial<ProfileFields> {
  const changes: Partial<ProfileFields> = {};
  if (current.name.trim() !== initial.name.trim()) changes.name = current.name.trim();
  if (normalizeUsername(current.username) !== normalizeUsername(initial.username)) changes.username = normalizeUsername(current.username);
  if (current.country !== initial.country) changes.country = current.country;
  if (current.industry.trim() !== initial.industry.trim()) changes.industry = current.industry.trim();
  if (current.purpose.trim() !== initial.purpose.trim()) changes.purpose = current.purpose.trim();
  return changes;
}

export function canSaveProfile(initial: ProfileFields, current: ProfileFields, status: UsernameStatus): boolean {
  if (Object.keys(profileChanges(initial, current)).length === 0) return false;
  if (current.name.trim() === "" || current.country === "") return false;
  const username = normalizeUsername(current.username);
  if (username !== normalizeUsername(initial.username)) {
    if (username === "") return false;
    if (usernameError(current.username) !== null) return false;
    if (status.state !== "result" || !status.available) return false;
  }
  return true;
}

export function usernameStatusLine(value: string, initial: string, status: UsernameStatus): { text: string; tone: "error" | "ok" | "info" } | null {
  const normalized = normalizeUsername(value);
  if (normalized === "" || normalized === normalizeUsername(initial)) return null;
  const local = usernameError(value);
  if (local) return { text: local, tone: "error" };
  if (status.state === "checking") return { text: "Checking availability...", tone: "info" };
  if (status.state === "result") return { text: status.message, tone: status.available ? "ok" : "error" };
  return null;
}

export function profileSaveError(status: number, message: string): { field: "username" | "form"; text: string } {
  if (status === 409) return { field: "username", text: message || USERNAME_TAKEN };
  return { field: "form", text: `Failed to save profile: ${message}` };
}

export function filterCountries(countries: readonly string[], query: string): string[] {
  const needle = query.trim().toLowerCase();
  return needle === "" ? [...countries] : countries.filter((country) => country.toLowerCase().includes(needle));
}
