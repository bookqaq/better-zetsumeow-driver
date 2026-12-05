/**
 * Fetch a Wootility share profile from the official endpoint. The only module
 * that performs network I/O; the caller can inject `fetch` (tests stub it).
 */

import { TransportError, ValidationError } from '@bookqaq/zmeow-sdk';
import { parseWootingShare } from './profile.ts';
import type { WootingProfile } from './types.ts';

export const WOOTING_SHARE_ENDPOINT = 'https://api.wooting.io/public/wootility/profiles';

export interface FetchWootingShareOptions {
  /** Custom `fetch` implementation; defaults to the global one. */
  readonly fetch?: typeof fetch;
  /** Request timeout in milliseconds. Default 15000 (`AbortSignal.timeout`). */
  readonly timeoutMs?: number;
}

/**
 * GET `<endpoint>?code=<code>` and parse the response body. The fixed
 * `origin: https://wootility.io` mirrors the official request: browsers treat
 * `Origin` as forbidden (fetch silently drops it), which is harmless, and
 * non-browser hosts then match the official request.
 *
 * Errors: empty code/4xx → `ValidationError`; network/5xx → `TransportError`;
 * an unparseable 200 → `ValidationError`.
 */
export async function fetchWootingShare(
  code: string,
  options: FetchWootingShareOptions = {},
): Promise<WootingProfile> {
  const shareCode = code.trim();
  if (shareCode.length === 0) {
    throw new ValidationError('The Wooting share code is empty');
  }

  const doFetch = options.fetch ?? fetch;
  const url = `${WOOTING_SHARE_ENDPOINT}?code=${encodeURIComponent(shareCode)}`;
  const init: RequestInit = {
    method: 'GET',
    headers: { accept: 'application/json', origin: 'https://wootility.io' },
    signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
  };

  let response: Response;
  try {
    response = await doFetch(url, init);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new TransportError(
      `Failed to fetch the Wooting share profile: ${detail}`,
      { cause },
    );
  }

  if (!response.ok) {
    const detail = serverDetail(await response.text().catch(() => ''));
    const message = `Wooting share request failed with HTTP ${response.status}: ${detail}`;
    // The endpoint rate-limits bursts (~40 req / 10 s): 429 is a transport
    // failure, not an invalid share code.
    if (response.status === 429 || response.status >= 500) {
      throw new TransportError(message);
    }
    throw new ValidationError(message);
  }

  return parseWootingShare(await response.text());
}

/** Human-readable server message: the JSON `error` field, else the trimmed body. */
function serverDetail(body: string): string {
  const text = body.trim();
  if (text.length === 0) return '(empty response body)';
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === 'object' && parsed !== null && 'error' in parsed) {
      const message = (parsed as { readonly error?: unknown }).error;
      if (typeof message === 'string' && message.length > 0) return message;
    }
  } catch {
  }
  return text.length > 200 ? `${text.slice(0, 200)}…` : text;
}
