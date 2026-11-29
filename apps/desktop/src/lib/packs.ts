/** Ready-made content packs published on GitHub Releases by .github/workflows/content.yml. */
import { invoke } from "@tauri-apps/api/core";
import type { StoredSet } from "@linguarden/content";
import { inTauri } from "./platform";
import { store } from "./store";

export const PACK_REPO = "KelvinNguyen97/Linguarden";

export interface RemotePack {
  tag: string;
  exam: string;
  name: string;
  level: string;
  version: string;
  dataUrl: string;
  manifestUrl: string;
  publishedAt: string;
}

export interface InstalledPack {
  tag: string;
  level: string;
  version: string;
  sets: number;
  installedAt: string;
}

interface GhRelease {
  tag_name: string;
  name: string;
  published_at: string;
  assets: { name: string; browser_download_url: string }[];
}

async function fetchText(url: string): Promise<string> {
  if (!inTauri) throw new Error("Packs can be downloaded in the desktop app.");
  return invoke<string>("fetch_url", { url });
}

export async function listRemotePacks(): Promise<RemotePack[]> {
  const releases = JSON.parse(await fetchText(`https://api.github.com/repos/${PACK_REPO}/releases?per_page=50`)) as GhRelease[];
  const out: RemotePack[] = [];
  for (const r of releases) {
    // content-<exam>-<level>-<version>, e.g. content-jlpt-N5-2026.12.0 or content-cefr-es-B1-2026.12.0
    const m = /^content-(cefr-[a-z]{2}|[a-z]+)-([A-Za-z0-9]+)-(.+)$/.exec(r.tag_name);
    if (!m) continue;
    const manifest = r.assets.find((a) => a.name.endsWith(".manifest.json"));
    const data = r.assets.find((a) => a.name.endsWith(".json") && !a.name.endsWith(".manifest.json"));
    if (!manifest || !data) continue;
    out.push({ tag: r.tag_name, exam: m[1]!, name: r.name, level: m[2]!, version: m[3]!, dataUrl: data.browser_download_url, manifestUrl: manifest.browser_download_url, publishedAt: r.published_at });
  }
  return out;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function installedPacks(): Promise<InstalledPack[]> {
  return (await store.getSetting<InstalledPack[]>("packs")) ?? [];
}

/** Downloads a pack, checks its sha256 against the manifest, and adds its sets to the bank. */
export async function installPack(p: RemotePack): Promise<number> {
  const manifest = JSON.parse(await fetchText(p.manifestUrl)) as { sha256: string; level: string; version: string };
  const body = await fetchText(p.dataUrl);
  if ((await sha256Hex(body)) !== manifest.sha256) throw new Error("Pack checksum doesn't match; download again.");
  const { sets } = JSON.parse(body) as { sets: StoredSet[] };
  const added = await store.addSets(sets, "pack");
  const list = (await installedPacks()).filter((x) => x.tag !== p.tag);
  list.push({ tag: p.tag, level: manifest.level, version: manifest.version, sets: sets.length, installedAt: new Date().toISOString() });
  await store.setSetting("packs", list);
  return added;
}
