const USERNAME_PATTERN = /^[a-z0-9._-]+$/;

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function usernameError(value: string): string | null {
  const username = normalizeUsername(value);
  if (!username) return null;
  if (username.length < 2) return "Username must be at least 2 characters";
  if (username.length > 30) return "Username must be 30 characters or fewer";
  if (!USERNAME_PATTERN.test(username)) return "Username can only contain letters, numbers, dots, hyphens, and underscores";
  return null;
}

export const DELETE_ACCOUNT_CONFIRM_WORD = "DELETE";

export function canConfirmDelete(typed: string): boolean {
  return typed.trim() === DELETE_ACCOUNT_CONFIRM_WORD;
}
