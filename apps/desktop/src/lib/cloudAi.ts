/**
 * Built-in AI through the project's OpenRouter proxy (firebase/functions, docs/MOBILE.md).
 * The app signs in to Firebase anonymously in the background, so learners need no account,
 * and calls the `aiComplete` function; the OpenRouter key stays on the server.
 *
 * Enabled when the Firebase config and VITE_CLOUD_AI_REGION are set (see .env.example).
 */
import { getAuth, signInAnonymously, type Auth } from "firebase/auth";
import { getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { firebase, firebaseConfigured } from "./firebase";

const env = import.meta.env;

export const cloudAiConfigured = firebaseConfigured && Boolean(env.VITE_CLOUD_AI_REGION);

/** The server's reason for a refusal (firebase/functions/src/proxy.ts → ProxyReason). */
export type CloudReason = "bad_request" | "model_not_allowed" | "too_long" | "daily_limit" | "global_limit" | "upstream_limit" | "no_credits" | "upstream_error" | "bad_key" | "app_check" | "sign_in" | "not_configured";

export class CloudAiError extends Error {
  constructor(public reason: CloudReason | "offline", message: string) {
    super(message);
  }
}

export interface CloudModels {
  models: string[];
  defaultModel: string;
  dailyLimit: number;
}

let auth: Auth | null = null;
let fns: Functions | null = null;
let signingIn: Promise<unknown> | null = null;

async function ready(): Promise<Functions> {
  const app = firebase();
  auth ??= getAuth(app);
  fns ??= getFunctions(app, env.VITE_CLOUD_AI_REGION);
  await auth.authStateReady();
  if (!auth.currentUser) {
    signingIn ??= signInAnonymously(auth).finally(() => (signingIn = null));
    await signingIn;
  }
  return fns;
}

/** Firebase's error (code "functions/resource-exhausted", details.reason) → CloudAiError. */
export function toCloudError(e: unknown, online = typeof navigator === "undefined" || navigator.onLine): CloudAiError {
  if (e instanceof CloudAiError) return e;
  const err = e as { code?: string; message?: string; details?: { reason?: string } };
  const message = err?.message ?? String(e);
  if (!online || err?.code === "auth/network-request-failed") return new CloudAiError("offline", message);
  if (err?.details?.reason) return new CloudAiError(err.details.reason as CloudReason, message);
  if (err?.code === "functions/unauthenticated" || err?.code?.startsWith("auth/")) return new CloudAiError("sign_in", message);
  if (err?.code === "functions/permission-denied") return new CloudAiError("app_check", message);
  if (err?.code === "functions/resource-exhausted") return new CloudAiError("upstream_limit", message);
  if (err?.code === "functions/unavailable" || err?.code === "functions/deadline-exceeded" || err?.code === "functions/internal") return new CloudAiError("upstream_error", message);
  return new CloudAiError("upstream_error", message);
}

/** Calls the server's daily allowance has left after the last request (null until one is made). */
export let cloudLeft: number | null = null;

export async function cloudComplete(system: string, prompt: string, json: boolean, model?: string): Promise<string> {
  try {
    const call = httpsCallable<{ system: string; prompt: string; json: boolean; model?: string }, { text: string; model: string; left: number }>(await ready(), "aiComplete", { timeout: 120_000 });
    const res = await call({ system, prompt, json, ...(model ? { model } : {}) });
    cloudLeft = res.data.left;
    return res.data.text;
  } catch (e) {
    throw toCloudError(e);
  }
}

let modelList: Promise<CloudModels> | null = null;

/** The models the server offers (cached for the session). */
export function cloudModels(): Promise<CloudModels> {
  modelList ??= (async () => {
    const call = httpsCallable<void, CloudModels>(await ready(), "aiModels");
    return (await call()).data;
  })().catch((e) => {
    modelList = null;
    throw toCloudError(e);
  });
  return modelList;
}
