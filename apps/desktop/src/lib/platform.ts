export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
export const isMac = /Mac OS X|Macintosh/.test(ua);
export const isWindows = /Windows/.test(ua);

/** Marks the root so CSS can rely on OS vibrancy (macOS) / Mica (Windows) inside the desktop app. */
export function applyPlatformClasses(): void {
  const root = document.documentElement;
  if (isMac) root.classList.add("mac");
  if (isWindows) root.classList.add("win");
  if (inTauri && (isMac || isWindows)) root.classList.add("vibrant");
}
