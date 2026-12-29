const MESSAGES: Record<string, string> = {
  email_not_verified: "Your Google email isn't verified yet. Verify it with Google, then try again.",
  signup_limit: "Sign-ups are full for today. Try again tomorrow.",
  signups_closed: "Sign-up isn't open yet. Check back soon.",
  missing_params: "Google sign-in didn't finish. Please try again.",
  invalid_session: "Your sign-in session expired. Please try again.",
  state_mismatch: "We couldn't confirm that sign-in. Please try again.",
  unsupported_provider: "That sign-in method isn't supported. Please sign in with Google or email.",
  auth_failed: "Google sign-in failed. Please try again.",
};

const GENERIC = "Sign-in didn't work. Please try again.";

export const loginErrorMessage = (code: string | null): string | null => {
  if (!code) return null;
  return Object.prototype.hasOwnProperty.call(MESSAGES, code) ? MESSAGES[code] : GENERIC;
};
