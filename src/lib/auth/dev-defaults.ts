/** Configured value, or a fallback that exists only in `next dev`.
 *  Production, test, and an unset NODE_ENV get no fallback. */
export function developmentDefault(configured: string | undefined, fallback: string): string | undefined {
  const value = configured?.trim();
  if (value) return value;
  if (process.env.NODE_ENV === "development") return fallback;
  return undefined;
}
