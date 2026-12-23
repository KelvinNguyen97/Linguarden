export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
export const isMac = /Mac OS X|Macintosh/.test(ua);
export const isWindows = /Windows/.test(ua);
export const isAndroid = /Android/.test(ua);
/** The phone app (Android now, iOS later): touch layout, no local AI programs, recording in the webview. */
export const isMobile = isAndroid || /iPhone|iPad|iPod/.test(ua);

/** Marks the root so CSS can rely on OS vibrancy (macOS) / Mica (Windows) inside the desktop app. */
export function applyPlatformClasses(): void {
  const root = document.documentElement;
  if (isMac) root.classList.add("mac");
  if (isWindows) root.classList.add("win");
  if (isMobile) root.classList.add("mobile");
  if (inTauri && !isMobile && (isMac || isWindows)) root.classList.add("vibrant");
}
