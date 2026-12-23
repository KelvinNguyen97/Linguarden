/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
  readonly VITE_RECAPTCHA_ENTERPRISE_SITE_KEY?: string;
  readonly VITE_GEMINI_MODEL?: string;
  /** Region of the OpenRouter proxy functions (firebase/functions); setting it turns the proxy on. */
  readonly VITE_CLOUD_AI_REGION?: string;
  /** App Check debug token for test builds (registered in the Firebase console). */
  readonly VITE_APPCHECK_DEBUG_TOKEN?: string;
}
