/**
 * Optional Wispr Flow speech provider.
 *
 * Built to the documented Voice Interface API contract
 * (https://api-docs.wisprflow.ai). **Entirely optional**: AI Mitr's default
 * path is the browser's own keyless speech recognition, and the hackathon
 * requirement that the app run with no secret key is unaffected by this file.
 * With no configuration, nothing here ever executes.
 *
 * ## Security rule enforced in code
 *
 * The organisation key (`fl-…`) is a long-lived server credential. Anything
 * shipped to a browser is public, so this module **refuses** to send an `fl-`
 * key from the client. Browser use requires a short-lived client access token
 * (a JWT), which the docs mint via `POST /generate_access_token` using the org
 * key — a call that must happen somewhere that is not the browser.
 *
 * Two supported configurations:
 *
 *   VITE_WISPR_TOKEN_URL  — your endpoint that returns { access_token }.
 *                           Preferred: tokens stay short-lived and rotatable.
 *   VITE_WISPR_TOKEN      — a client JWT pasted in directly.
 *                           Fine for a demo; it expires per `duration_secs`.
 */

const HOST = 'https://platform-api.wisprflow.ai';
const CLIENT_ENDPOINT = `${HOST}/api/v1/dash/client_api`;
const WARMUP_ENDPOINT = `${HOST}/api/v1/dash/warmup_dash`;

/** Max per request, per the docs: 25 MB or 6 minutes. */
export const WISPR_MAX_BYTES = 25 * 1024 * 1024;
export const WISPR_MAX_SECONDS = 6 * 60;

export interface WisprConfig {
  /** A client JWT, or null when only a token URL is configured. */
  token: string | null;
  /** An endpoint of yours that mints a client token. */
  tokenUrl: string | null;
  /** ISO 639-1 codes. Single-element array forces that language. */
  language: string[];
}

export interface WisprResult {
  text: string;
  detectedLanguage: string | null;
  /** Server-reported processing time in ms, when present. */
  totalTime: number | null;
}

export class WisprError extends Error {
  readonly kind:
    | 'not-configured'
    | 'org-key-in-browser'
    | 'auth'
    | 'too-large'
    | 'network'
    | 'server'
    | 'empty';

  constructor(kind: WisprError['kind'], message: string) {
    super(message);
    this.kind = kind;
    this.name = 'WisprError';
  }
}

/** Read configuration from Vite env. Absent config means "disabled". */
export function readWisprConfig(): WisprConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const token = env.VITE_WISPR_TOKEN?.trim() || null;
  const tokenUrl = env.VITE_WISPR_TOKEN_URL?.trim() || null;
  const language = (env.VITE_WISPR_LANGUAGE?.trim() || 'hi')
    .split(',')
    .map((code) => code.trim())
    .filter(Boolean);

  if (!token && !tokenUrl) return null;
  return { token, tokenUrl, language };
}

/**
 * Guard against the single worst mistake possible here: shipping the
 * organisation key to every visitor's browser.
 */
export function assertNotOrgKey(credential: string): void {
  if (credential.startsWith('fl-')) {
    throw new WisprError(
      'org-key-in-browser',
      'Refusing to send a Wispr Flow organisation key (fl-…) from the browser. ' +
        'Anything in a browser bundle is public. Mint a short-lived client token ' +
        'with POST /generate_access_token on a server you control and set ' +
        'VITE_WISPR_TOKEN_URL instead.',
    );
  }
}

let cached: { token: string; expiresAt: number } | null = null;

/** Resolve a usable client token, minting and caching one if a URL is set. */
export async function resolveToken(config: WisprConfig): Promise<string> {
  if (config.token) {
    assertNotOrgKey(config.token);
    return config.token;
  }

  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token;

  if (!config.tokenUrl) {
    throw new WisprError('not-configured', 'No Wispr Flow token or token URL configured.');
  }

  let response: Response;
  try {
    response = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: 'ai-mitr-web', duration_secs: 3600 }),
    });
  } catch (error) {
    throw new WisprError('network', `Could not reach the token endpoint: ${String(error)}`);
  }

  if (!response.ok) {
    throw new WisprError('auth', `Token endpoint returned ${response.status}.`);
  }

  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) {
    throw new WisprError('auth', 'Token endpoint returned no access_token field.');
  }
  assertNotOrgKey(body.access_token);

  cached = {
    token: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
  };
  return cached.token;
}

/**
 * Transcribe one utterance.
 *
 * POST /api/v1/dash/client_api with `Authorization: Bearer <JWT>` and a body of
 * `{ audio, language, context }`, per the documented request schema. `audio` is
 * the only required field; `language` with a single code forces that language,
 * which the docs say is more accurate than autodetect.
 */
export async function transcribe(
  wavBase64: string,
  config: WisprConfig,
  options: { dictionary?: string[]; bytes?: number; seconds?: number } = {},
): Promise<WisprResult> {
  if (!wavBase64) throw new WisprError('empty', 'No audio captured.');

  if (options.bytes && options.bytes > WISPR_MAX_BYTES) {
    throw new WisprError('too-large', 'Audio exceeds the 25 MB limit.');
  }
  if (options.seconds && options.seconds > WISPR_MAX_SECONDS) {
    throw new WisprError('too-large', 'Audio exceeds the 6 minute limit.');
  }

  const token = await resolveToken(config);

  let response: Response;
  try {
    response = await fetch(CLIENT_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        audio: wavBase64,
        language: config.language,
        context: {
          app: { name: 'AI Mitr', type: 'other' },
          // Teaching vocabulary the recogniser is unlikely to know. The docs
          // describe dictionary_context as "uncommon names or words relevant to
          // the context that might be mentioned by the user".
          dictionary_context: options.dictionary ?? [],
        },
      }),
    });
  } catch (error) {
    throw new WisprError('network', `Wispr Flow request failed: ${String(error)}`);
  }

  if (response.status === 401) {
    cached = null;
    const detail = await safeDetail(response);
    throw new WisprError('auth', `Wispr Flow rejected the token: ${detail}`);
  }
  if (!response.ok) {
    const detail = await safeDetail(response);
    throw new WisprError('server', `Wispr Flow returned ${response.status}: ${detail}`);
  }

  const body = (await response.json()) as {
    text?: string;
    detected_language?: string;
    total_time?: number;
  };

  return {
    text: (body.text ?? '').trim(),
    detectedLanguage: body.detected_language ?? null,
    totalTime: body.total_time ?? null,
  };
}

/**
 * Optional warm-up. The docs recommend calling it as dictation starts to cut
 * first-request latency. Failure is non-fatal and deliberately swallowed.
 */
export async function warmup(config: WisprConfig): Promise<void> {
  try {
    const token = await resolveToken(config);
    await fetch(WARMUP_ENDPOINT, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    /* warm-up is best-effort */
  }
}

async function safeDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail ?? response.statusText;
  } catch {
    return response.statusText;
  }
}
