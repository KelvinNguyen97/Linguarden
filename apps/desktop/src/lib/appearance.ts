/** Appearance: follow the system, or force light / dark (page colours and the native window material). */
import { getCurrentWindow } from "@tauri-apps/api/window";
import { inTauri } from "./platform";
import { store } from "./store";

export type Appearance = "system" | "light" | "dark";

export async function applyAppearance(mode: Appearance): Promise<void> {
  const root = document.documentElement;
  if (mode === "system") delete root.dataset.theme;
  else root.dataset.theme = mode;
  if (inTauri) {
    try {
      await getCurrentWindow().setTheme(mode === "system" ? null : mode);
    } catch {
      /* older OS: page colours still follow */
    }
  }
}

export async function loadAppearance(): Promise<Appearance> {
  const mode = (await store.getSetting<Appearance>("appearance")) ?? "system";
  await applyAppearance(mode);
  return mode;
}

export async function saveAppearance(mode: Appearance): Promise<void> {
  await store.setSetting("appearance", mode);
  await applyAppearance(mode);
}
