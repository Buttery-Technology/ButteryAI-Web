export const extraNextOrigins: readonly string[] = import.meta.env.DEV
  ? String(import.meta.env.VITE_NEXT_EXTRA_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : [];
