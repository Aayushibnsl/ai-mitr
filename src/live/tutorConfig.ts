/**
 * Tutor configuration, deliberately kept in its own module.
 *
 * `tutorLlm.ts` statically imports the Anthropic SDK. If the panel imported
 * `readTutorConfig` from there, the bundler would pull that SDK into the main
 * panel chunk for every build — roughly half a megabyte of code that the
 * default, keyless product never executes. Reading the configuration is three
 * lines and no dependencies, so it lives here, and the SDK is reached only
 * through a dynamic import once the configuration says there is something to
 * reach.
 */

export interface TutorConfig {
  /** Direct API key. In an extension this lives in a locally-installed bundle,
   *  not a publicly served one — meaningfully safer than a web app, but a proxy
   *  is still better. See `proxyUrl`. */
  apiKey: string | null;
  /** Preferred: your own endpoint that forwards to the Messages API and keeps
   *  the key server-side. AI Mitr POSTs { system, messages, max_tokens }. */
  proxyUrl: string | null;
}

export function readTutorConfig(): TutorConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const apiKey = env.VITE_ANTHROPIC_API_KEY?.trim() || null;
  const proxyUrl = env.VITE_TUTOR_PROXY_URL?.trim() || null;
  if (!apiKey && !proxyUrl) return null;
  return { apiKey, proxyUrl };
}
