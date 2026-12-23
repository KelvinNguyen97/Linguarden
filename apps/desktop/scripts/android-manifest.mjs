#!/usr/bin/env node
/**
 * Adds what Linguarden needs to the Android manifest that `tauri android init` generates
 * (src-tauri/gen/android is not committed): the microphone for speaking practice. Safe to run
 * more than once. Usage: node scripts/android-manifest.mjs [path/to/AndroidManifest.xml]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] ?? join(here, "../src-tauri/gen/android/app/src/main/AndroidManifest.xml");

/** The permissions, in order; the internet one is already in Tauri's template. */
export const PERMISSIONS = ["android.permission.INTERNET", "android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS"];

export function addPermissions(xml) {
  const missing = PERMISSIONS.filter((p) => !xml.includes(`android:name="${p}"`));
  if (!missing.length) return xml;
  const at = xml.indexOf("<application");
  if (at < 0) throw new Error("no <application> element in the manifest");
  // keeps the indentation that already stands before <application>
  return xml.slice(0, at) + missing.map((p) => `<uses-permission android:name="${p}" />\n    `).join("") + xml.slice(at);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const xml = readFileSync(file, "utf8");
  const out = addPermissions(xml);
  if (out !== xml) writeFileSync(file, out);
  console.log(out === xml ? "manifest already has the permissions" : `added permissions to ${file}`);
}
