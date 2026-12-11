export type AppTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "skillvia-theme";

export function getStoredTheme(): AppTheme {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Continue with the cookie value if local storage is unavailable.
  }
  const match = document.cookie.match(/(?:^|;\s*)skillvia-theme=(light|dark)(?:;|$)/);
  return match?.[1] === "light" ? "light" : "dark";
}

export function applyTheme(theme: AppTheme, notify = true) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("theme-light", theme === "light");
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The theme still applies for this page when local storage is unavailable.
  }
  try {
    document.cookie = `skillvia-theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Cookie storage may be disabled; local storage remains the persistent fallback.
  }
  if (notify) window.dispatchEvent(new CustomEvent("skillvia-theme-change", { detail: theme }));
}
