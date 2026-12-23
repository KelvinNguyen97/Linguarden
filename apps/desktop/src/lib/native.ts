import { invoke } from "@tauri-apps/api/core";
import { isMobile } from "./platform";

export const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export interface CliStatus {
  installed: boolean;
  path: string | null;
  version: string | null;
  /** null = could not be determined without a test request. */
  signedIn: boolean | null;
}

export interface LocalServerStatus {
  running: boolean;
  address: string;
  models: string[];
}

export interface ProviderDetection {
  codex: CliStatus;
  claude: CliStatus;
  ollama: LocalServerStatus;
  lmstudio: LocalServerStatus;
}

const SAMPLE: ProviderDetection = {
  codex: { installed: true, path: "/usr/local/bin/codex", version: "sample", signedIn: true },
  claude: { installed: false, path: null, version: null, signedIn: null },
  ollama: { running: true, address: "http://127.0.0.1:11434", models: ["qwen3:8b", "gemma3:12b", "llama3.2:3b"] },
  lmstudio: { running: false, address: "http://127.0.0.1:1234", models: [] },
};

/** Phones run no AI programs (the command isn't built there). */
const NONE: ProviderDetection = {
  codex: { installed: false, path: null, version: null, signedIn: null },
  claude: { installed: false, path: null, version: null, signedIn: null },
  ollama: { running: false, address: "", models: [] },
  lmstudio: { running: false, address: "", models: [] },
};

/** Detects installed AI CLIs and local model servers (Rust side, see src-tauri/src/providers.rs). */
export async function detectProviders(): Promise<ProviderDetection> {
  if (isMobile) return NONE;
  if (!inTauri) return SAMPLE;
  return invoke<ProviderDetection>("detect_providers");
}
