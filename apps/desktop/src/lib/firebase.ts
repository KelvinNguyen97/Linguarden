/**
 * The project's Firebase app, shared by built-in Gemini (builtinAi.ts) and the OpenRouter proxy
 * (cloudAi.ts). Configured with a `.env.local` file in apps/desktop (never committed), see
 * .env.example. The Firebase web config is not a secret (it identifies the project); abuse
 * protection relies on App Check plus the limits on the server side.
 */
import { initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

const env = import.meta.env;

export const firebaseConfigured = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID);

let app: FirebaseApp | null = null;

export function firebase(): FirebaseApp {
  if (app) return app;
  app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    authDomain: `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  });
  // Test builds: a debug token registered in the Firebase console stands in for reCAPTCHA.
  if (env.VITE_APPCHECK_DEBUG_TOKEN) (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string }).FIREBASE_APPCHECK_DEBUG_TOKEN = env.VITE_APPCHECK_DEBUG_TOKEN;
  if (env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || env.VITE_APPCHECK_DEBUG_TOKEN) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || "debug"),
      isTokenAutoRefreshEnabled: true,
    });
  }
  return app;
}
