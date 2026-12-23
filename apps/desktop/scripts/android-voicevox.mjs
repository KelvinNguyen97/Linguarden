#!/usr/bin/env node
/**
 * Puts the VOICEVOX engine (VOICEVOX CORE and the VOICEVOX ONNX Runtime) in the Android project,
 * with the NDK's libc++_shared.so that VOICEVOX CORE needs: Android apps carry their native code
 * in the APK instead of downloading it (src-tauri/src/voicevox.rs). The voice models and the
 * dictionary still download in the app. Run after `tauri android init`; needs NDK_HOME, `unzip`
 * and `tar`. Usage: node scripts/android-voicevox.mjs [path/to/jniLibs]
 *
 * Both libraries allow being bundled in an app (VOICEVOX CORE: MIT; VOICEVOX ONNX Runtime terms:
 * "アプリケーションに組み込んで再配布することができます", with a VOICEVOX credit).
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const CORE = "https://github.com/VOICEVOX/voicevox_core/releases/download/0.17.1";
const ORT = "https://github.com/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.23.2";

/** Per Android ABI: the two downloads (pinned by sha256) and the NDK folder for libc++_shared.so. */
export const ABIS = {
  "arm64-v8a": {
    core: { url: `${CORE}/voicevox_core-android-arm64-0.17.1.zip`, sha256: "069f29018ea27d939e3198ef34592a489181ba3d0287819f80c518963c639d37" },
    ort: { url: `${ORT}/voicevox_onnxruntime-android-arm64-1.23.2.tgz`, sha256: "43e6fc2a89ea6412d4cc20215042a3b34da22fdf05c1bb76256a686f82378d46" },
    ndk: "aarch64-linux-android",
  },
  x86_64: {
    core: { url: `${CORE}/voicevox_core-android-x86_64-0.17.1.zip`, sha256: "43e8ef75b199491b6e3126be5f4328542b6a8d3a0984c5e98931b696d752cdc2" },
    ort: { url: `${ORT}/voicevox_onnxruntime-android-x64-1.23.2.tgz`, sha256: "807e2ea50dfb2a309416adb1cee6edc53d3d8eae1d702ad4e6f199a0f91f2d24" },
    ndk: "x86_64-linux-android",
  },
};

async function download(asset, file) {
  const res = await fetch(asset.url);
  if (!res.ok) throw new Error(`${asset.url}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const got = createHash("sha256").update(buf).digest("hex");
  if (got !== asset.sha256) throw new Error(`${asset.url}: checksum ${got} doesn't match`);
  writeFileSync(file, buf);
}

/** The first file called `name` under `dir`, searching subfolders. */
function find(dir, name) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isFile() && e.name === name) return p;
    if (e.isDirectory()) {
      const f = find(p, name);
      if (f) return f;
    }
  }
  return undefined;
}

export async function install(jniLibs, ndkHome) {
  for (const [abi, a] of Object.entries(ABIS)) {
    const out = join(jniLibs, abi);
    mkdirSync(out, { recursive: true });
    const tmp = mkdtempSync(join(tmpdir(), "voicevox-"));
    try {
      await download(a.core, join(tmp, "core.zip"));
      execFileSync("unzip", ["-q", join(tmp, "core.zip"), "-d", join(tmp, "core")]);
      await download(a.ort, join(tmp, "ort.tgz"));
      mkdirSync(join(tmp, "ort"));
      execFileSync("tar", ["xzf", join(tmp, "ort.tgz"), "-C", join(tmp, "ort")]);
      const libs = {
        "libvoicevox_core.so": find(join(tmp, "core"), "libvoicevox_core.so"),
        "libvoicevox_onnxruntime.so": find(join(tmp, "ort"), "libvoicevox_onnxruntime.so"),
        "libc++_shared.so": findNdkLibcxx(ndkHome, a.ndk),
      };
      for (const [name, from] of Object.entries(libs)) {
        if (!from) throw new Error(`${name} not found for ${abi}`);
        copyFileSync(from, join(out, name));
      }
      console.log(`VOICEVOX libraries for ${abi} in ${out}`);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
}

/** libc++_shared.so for one ABI from the NDK (toolchains/llvm/prebuilt/<host>/sysroot/usr/lib/<triple>/). */
function findNdkLibcxx(ndkHome, triple) {
  const prebuilt = join(ndkHome, "toolchains", "llvm", "prebuilt");
  for (const host of readdirSync(prebuilt)) {
    const p = join(prebuilt, host, "sysroot", "usr", "lib", triple, "libc++_shared.so");
    if (existsSync(p)) return p;
  }
  return undefined;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ndk = process.env.NDK_HOME ?? process.env.ANDROID_NDK_HOME;
  if (!ndk) throw new Error("set NDK_HOME to the Android NDK");
  const jniLibs = process.argv[2] ?? join(here, "../src-tauri/gen/android/app/src/main/jniLibs");
  await install(jniLibs, ndk);
}
