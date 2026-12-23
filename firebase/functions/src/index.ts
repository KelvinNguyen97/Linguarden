/**
 * Linguarden AI proxy (Firebase Cloud Functions, 2nd gen). See docs/MOBILE.md.
 *
 *   aiComplete: one chat completion through OpenRouter, with the project's key
 *   aiModels:   the models the app may offer, the default one and the daily limit
 *
 * Both need Firebase Auth (the app signs in anonymously in the background) and, unless
 * REQUIRE_APP_CHECK is false, a valid App Check token.
 */
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { defineBoolean, defineInt, defineSecret, defineString } from "firebase-functions/params";
import { logger } from "firebase-functions";
import { complete, models, parseConfig, ProxyError, type Caller, type FetchFn, type UsageStore } from "./proxy.js";

initializeApp();

/** Region of both functions. The app's VITE_CLOUD_AI_REGION must match. */
const REGION = "asia-northeast1";

const OPENROUTER_API_KEY = defineSecret("OPENROUTER_API_KEY");
const ALLOWED_MODELS = defineString("ALLOWED_MODELS", { description: "Comma-separated OpenRouter model ids the app may use (see openrouter.ai/models)" });
const DEFAULT_MODEL = defineString("DEFAULT_MODEL", { default: "", description: "Model used when the app asks for none; empty means the first allowed model" });
const DAILY_LIMIT = defineInt("DAILY_LIMIT", { default: 150, description: "Model calls per user per UTC day (a live quiz makes several)" });
const GLOBAL_DAILY_LIMIT = defineInt("GLOBAL_DAILY_LIMIT", { default: 5000, description: "Model calls for everyone together per UTC day, a ceiling on cost" });
const MAX_OUTPUT_TOKENS = defineInt("MAX_OUTPUT_TOKENS", { default: 4096, description: "Longest reply, in tokens" });
const MAX_INPUT_CHARS = defineInt("MAX_INPUT_CHARS", { default: 40000, description: "Longest request (system + prompt), in characters" });
const REQUIRE_APP_CHECK = defineBoolean("REQUIRE_APP_CHECK", { default: true, description: "Refuse requests without a valid App Check token" });

const day = (d: string) => getFirestore().collection("aiUsage").doc(d);

/**
 * Counters in Firestore: aiUsage/{day} holds the project-wide count and aiUsage/{day}/users/{uid}
 * each user's. The user's count is checked and raised in a transaction; the project-wide cap is
 * checked first and raised with an increment, so under heavy load it can overshoot slightly.
 * Old days can be removed with a Firestore TTL policy on the `expireAt` field.
 */
const firestoreUsage: UsageStore = {
  async consume(uid, d, limit, globalLimit) {
    const dayRef = day(d);
    const global = ((await dayRef.get()).get("count") as number | undefined) ?? 0;
    if (global >= globalLimit) throw new ProxyError("resource-exhausted", "global_limit", "the project's daily AI limit is reached");
    const userRef = dayRef.collection("users").doc(uid);
    const expireAt = new Date(Date.parse(`${d}T00:00:00Z`) + 3 * 86_400_000);
    const left = await getFirestore().runTransaction(async (tx) => {
      const used = ((await tx.get(userRef)).get("count") as number | undefined) ?? 0;
      if (used >= limit) throw new ProxyError("resource-exhausted", "daily_limit", "today's AI requests are used up");
      tx.set(userRef, { count: used + 1, expireAt }, { merge: true });
      return limit - used - 1;
    });
    await dayRef.set({ count: FieldValue.increment(1), expireAt }, { merge: true });
    return left;
  },
};

function caller(req: CallableRequest): Caller {
  return { uid: req.auth?.uid, appCheck: Boolean(req.app) };
}

function config() {
  return parseConfig({
    allowedModels: ALLOWED_MODELS.value(),
    defaultModel: DEFAULT_MODEL.value(),
    dailyLimit: DAILY_LIMIT.value(),
    globalDailyLimit: GLOBAL_DAILY_LIMIT.value(),
    maxOutputTokens: MAX_OUTPUT_TOKENS.value(),
    maxInputChars: MAX_INPUT_CHARS.value(),
  });
}

/** ProxyError → HttpsError, with the reason in `details` for the app. */
function toHttps(e: unknown): HttpsError {
  if (e instanceof ProxyError) {
    if (e.code === "internal" || e.code === "failed-precondition") logger.error(e.reason, e.message);
    return new HttpsError(e.code, e.message, { reason: e.reason });
  }
  logger.error("unexpected", e);
  return new HttpsError("internal", "unexpected error", { reason: "upstream_error" });
}

// The App Check check is done in the handler (REQUIRE_APP_CHECK), so it can be turned off while testing.
const options = { region: REGION, enforceAppCheck: false, cors: true, timeoutSeconds: 120, memory: "256MiB" as const, maxInstances: 10, concurrency: 40 };

export const aiComplete = onCall({ ...options, secrets: [OPENROUTER_API_KEY] }, async (req) => {
  try {
    return await complete(
      { cfg: config(), key: OPENROUTER_API_KEY.value(), usage: firestoreUsage, fetch: fetch as unknown as FetchFn, now: () => new Date(), requireAppCheck: REQUIRE_APP_CHECK.value() },
      caller(req),
      req.data,
    );
  } catch (e) {
    throw toHttps(e);
  }
});

export const aiModels = onCall(options, (req) => {
  try {
    return models({ cfg: config(), requireAppCheck: REQUIRE_APP_CHECK.value() }, caller(req));
  } catch (e) {
    throw toHttps(e);
  }
});
