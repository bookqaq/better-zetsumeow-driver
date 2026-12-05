/**
 * Tampermonkey globals under `@sandbox JavaScript`. Ambient only: every use MUST
 * be guarded with `typeof … !== 'undefined'`, because the same sources also run
 * under plain Node and in the page main world where these bindings are absent.
 */

/**
 * The HOST page's real window; the sandbox's own `window`/`HIDDevice` are a
 * separate realm, so patches there would not affect the page.
 */
declare const unsafeWindow: Record<string, unknown> | undefined;

/** Classic GM callback-style cross-origin request (dispatched by the manager). */
declare const GM_xmlhttpRequest:
  | ((details: {
      method: string;
      url: string;
      headers?: Record<string, string>;
      timeout?: number;
      onload?: (response: { status: number; responseText: string }) => void;
      onerror?: (response: { error?: string; status?: number }) => void;
      ontimeout?: () => void;
    }) => unknown)
  | undefined;

/** Promise-style GM request some managers expose instead of the global. */
declare const GM:
  | {
      readonly xmlHttpRequest?: (details: Parameters<NonNullable<typeof GM_xmlhttpRequest>>[0]) => Promise<{
        status: number;
        responseText: string;
      }>;
    }
  | undefined;
