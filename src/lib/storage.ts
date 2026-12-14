// Safe access to saved login data in localStorage.
//
// Older builds could save the literal text "undefined" (e.g. JSON.stringify(undefined)
// when a login response could not be read). Parsing that at startup crashed every page,
// so bad values are treated as "not saved" and removed.

const INVALID_VALUES = new Set(['', 'undefined', 'null']);

const isBrowser = (): boolean => typeof window !== 'undefined';

/** Returns a saved string (e.g. a token), or null if missing or invalid. */
export const readStoredString = (key: string): string | null => {
  if (!isBrowser()) return null;
  try {
    const value = localStorage.getItem(key);
    if (value === null) return null;
    if (INVALID_VALUES.has(value.trim())) {
      localStorage.removeItem(key);
      return null;
    }
    return value;
  } catch {
    return null;
  }
};

/** Returns a saved JSON object, or null if missing, invalid or not an object. */
export const readStoredJson = <T>(key: string): T | null => {
  const raw = readStoredString(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as T;
  } catch {
    // fall through
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
  return null;
};
