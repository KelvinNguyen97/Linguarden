/**
 * Update notifications: compares this app's version with the newest app release (tag v*) on
 * GitHub and offers the download page. Signed in-app installs (Tauri updater) can replace this
 * once a signing key is set up (docs/PHASE4.md).
 */
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { PACK_REPO } from "./packs";
import { inTauri } from "./platform";
import { store } from "./store";

export interface UpdateInfo {
  current: string;
  latest: string;
  url: string;
  newer: boolean;
}

/** Compares dotted versions numerically ("0.10.0" > "0.9.3"); ignores a leading "v" and pre-release suffixes. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => v.replace(/^v/, "").split(/[-+]/)[0]!.split(".").map((x) => Number.parseInt(x, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (!inTauri) return null;
  const current = await getVersion();
  const releases = JSON.parse(await invoke<string>("fetch_url", { url: `https://api.github.com/repos/${PACK_REPO}/releases?per_page=30` })) as { tag_name: string; html_url: string; draft: boolean }[];
  const app = releases.filter((r) => !r.draft && /^v\d/.test(r.tag_name)).sort((x, y) => compareVersions(y.tag_name, x.tag_name))[0];
  if (!app) return { current, latest: current, url: "", newer: false };
  await store.setSetting("lastUpdateCheck", new Date().toISOString());
  return { current, latest: app.tag_name.replace(/^v/, ""), url: app.html_url, newer: compareVersions(app.tag_name, current) > 0 };
}

/** Checks at most once a day on startup; dismissed versions aren't shown again. */
export async function dailyUpdateCheck(): Promise<UpdateInfo | null> {
  const last = await store.getSetting<string>("lastUpdateCheck");
  if (last && Date.now() - new Date(last).getTime() < 86_400_000) return null;
  try {
    const info = await checkForUpdate();
    const dismissed = await store.getSetting<string>("dismissedUpdate");
    return info?.newer && info.latest !== dismissed ? info : null;
  } catch {
    return null; // offline or rate-limited: try again tomorrow
  }
}

export async function openDownload(url: string): Promise<void> {
  await openUrl(url);
}
