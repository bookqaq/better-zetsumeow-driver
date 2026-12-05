/**
 * Thin adapter around `@bookqaq/zmeow-sdk` — the only userscript file that
 * imports the SDK; the app shell only sees the structural contracts below.
 */

import {
  ZETSU63_PRODUCT,
  ZetsuTap,
  ZmeowError,
  captureKeyboardConfig,
  describeRemapEntries,
  layoutOverlapInfo,
  parseKeyboardConfig,
  restoreKeyboardConfig,
  stringifyKeyboardConfig,
} from '@bookqaq/zmeow-sdk';
import type {
  ConfigKeyboard,
  KeyboardConfig,
  RestoreConfigOptions,
  RestoreConfigResult,
  TapEnvironment,
} from '@bookqaq/zmeow-sdk';
export type {
  KeyboardConfig,
  RestoreConfigOptions,
  RestoreConfigResult,
} from '@bookqaq/zmeow-sdk';
export { describeRemapEntries } from '@bookqaq/zmeow-sdk';
import {
  WOOTING_SHARE_ENDPOINT,
  WootingProfileVersionError,
  fetchWootingShare,
  summarizeWootingProfile,
  wootingProfileToConfig,
  wootingRestoreOptions,
} from './wooting/index.ts';
import type {
  WootingImportOptions,
  WootingProfile,
  WootingProfileSummary,
} from './wooting/index.ts';
export type { WootingProfile, WootingImportOptions } from './wooting/index.ts';

export type TapState = 'idle' | 'active' | 'readonly' | 'disabled' | (string & {});

/** Loose view of the SDK's `TapStatus` — fingerprint may be a structured object or a legacy string. */
export interface TapStatusView {
  state: TapState;
  fingerprint?: unknown;
  reasons?: unknown;
  frames?: unknown;
  adapterId?: string | null;
  [key: string]: unknown;
}

export interface TapFrameView {
  kind: 'hid' | 'serial' | (string & {});
  direction?: string;
  command?: string | number;
  [key: string]: unknown;
}

/** Minimal view of the SDK's `TapHooks` — only the input-muting hook is installed. */
export interface TapHooksView {
  onHidIn?(frame: unknown, device: unknown): unknown;
  [key: string]: unknown;
}

export interface TapLike {
  readonly status?: TapStatusView;
  on(event: 'status', listener: (status: TapStatusView) => void): unknown;
  on(event: 'frame', listener: (frame: TapFrameView) => void): unknown;
  connectKeyboard(): Promise<unknown>;
  connectScreen(): Promise<unknown>;
  disconnect(): Promise<void>;
  stop(): Promise<void> | void;
  /** Optional SDK extra: mute page-visible replies while a backup/restore transfer runs. */
  setHooks?(hooks: TapHooksView): void;
  /** Optional SDK extra: re-check the fingerprint after page load (assets may be unparsed at `document-start`). */
  refreshFingerprint?(): Promise<unknown>;
}

export interface SdkAvailability {
  hasTap: boolean;
  summary: string;
}

export class SdkApiMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SdkApiMismatchError';
  }
}

const REQUIRED_TAP_METHODS = [
  'on',
  'connectKeyboard',
  'connectScreen',
  'disconnect',
  'stop',
] as const;

const SDK_NAME = '@bookqaq/zmeow-sdk';

export function inspectSdk(): SdkAvailability {
  const hasTap = typeof (ZetsuTap as unknown as { install?: unknown }).install === 'function';
  return {
    hasTap,
    summary: hasTap
      ? 'ZetsuTap available'
      : `ZetsuTap missing in ${SDK_NAME} (rebuild the SDK)`,
  };
}

/**
 * Anchor the tap to the page realm: under `@sandbox JavaScript` the sandbox's
 * own `HIDDevice`/`SerialPort`/`navigator` are another world, so only
 * `unsafeWindow` reaches the page's. Without a manager (tests, simulator,
 * page-main-world injection) `globalThis` already is the page window.
 */
function resolvePageEnvironment(): TapEnvironment | undefined {
  if (typeof unsafeWindow === 'undefined' || unsafeWindow === null) return undefined;
  const pageWindow: Record<string, unknown> = unsafeWindow;
  const pageNavigator = pageWindow['navigator'] as
    | { hid?: unknown; serial?: unknown }
    | undefined;
  return {
    hid: (pageNavigator?.hid ?? null) as unknown as TapEnvironment['hid'],
    serial: (pageNavigator?.serial ?? null) as unknown as TapEnvironment['serial'],
    hidDevice: (pageWindow['HIDDevice'] ?? null) as unknown as TapEnvironment['hidDevice'],
    serialPort: (pageWindow['SerialPort'] ?? null) as unknown as TapEnvironment['serialPort'],
    window: pageWindow,
  };
}

export async function installTap(): Promise<TapLike> {
  if (!inspectSdk().hasTap) {
    throw new SdkApiMismatchError(
      `${SDK_NAME} does not export ZetsuTap.install(). Rebuild the SDK package after the tap API lands in src/index.ts.`,
    );
  }

  const environment = resolvePageEnvironment();
  const tap: unknown = await ZetsuTap.install({
    product: ZETSU63_PRODUCT,
    ...(environment === undefined ? {} : { environment }),
  });
  const record = asRecord(tap);
  const missing =
    record === null
      ? [...REQUIRED_TAP_METHODS]
      : REQUIRED_TAP_METHODS.filter((method) => typeof record[method] !== 'function');

  if (record === null || missing.length > 0) {
    throw new SdkApiMismatchError(
      `ZetsuTap.install() returned an incompatible tap object (missing methods: ${
        missing.length > 0 ? missing.join(', ') : 'object'
      }).`,
    );
  }

  return tap as TapLike;
}

/** Human-readable fingerprint row: structured object, plain string, or nothing. */
export function statusFingerprint(status: TapStatusView | null | undefined): string {
  if (!status) return '—';

  const raw = status.fingerprint;
  if (typeof raw === 'string') return raw;

  const fingerprint = asRecord(raw);
  if (fingerprint !== null) {
    const parts: string[] = [];

    const firmware = fingerprint['firmwareVersion'];
    if (typeof firmware === 'string' && firmware.length > 0) parts.push(`fw ${firmware}`);

    const hashLabels: ReadonlyArray<readonly [string, string]> = [
      ['idx', 'indexHash'],
      ['hid', 'hidHash'],
      ['scr', 'screenHash'],
    ];
    for (const [label, key] of hashLabels) {
      const value = fingerprint[key];
      if (typeof value === 'string' && value.length > 0) parts.push(`${label} ${value.slice(0, 8)}`);
    }

    if (parts.length > 0) return parts.join(' · ');
    if (fingerprint['checked'] === false) return 'not checked';
    if (fingerprint['productOk'] === false) return 'product mismatch';
    if (fingerprint['protocolOk'] === false) return 'protocol mismatch';
    return 'unavailable';
  }

  return '—';
}

/** Reasons reported by the SDK for the current state, capped for the panel. */
export function statusReasons(status: TapStatusView | null | undefined): string[] {
  const reasons = status?.reasons;
  if (!Array.isArray(reasons)) return [];
  return reasons.filter((reason): reason is string => typeof reason === 'string').slice(0, 4);
}

/**
 * Hide HID replies from the page's own `oninputreport` during a transfer: the
 * tap feeds the active client before `onHidIn` decides, and muting `onHidOut`
 * would also drop the active client's writes. Returns false on older SDKs.
 */
export function setPageInputMuted(tap: TapLike, muted: boolean): boolean {
  const setHooks = tap.setHooks;
  if (typeof setHooks !== 'function') return false;
  try {
    setHooks.call(tap, { onHidIn: muted ? () => null : undefined });
    return true;
  } catch {
    return false;
  }
}

export function describeError(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause;
    if (cause instanceof Error && cause.message.length > 0 && cause.message !== error.message) {
      return `${error.name}: ${error.message} (cause: ${cause.message})`;
    }
    return error.message.length > 0 ? `${error.name}: ${error.message}` : error.name;
  }
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}


export interface BackupResult {
  readonly json: string;
  readonly config: KeyboardConfig;
}

function asConfigKeyboard(value: unknown): ConfigKeyboard {
  const record = asRecord(value);
  if (record === null) {
    throw new SdkApiMismatchError('The active keyboard handle is not available.');
  }
  return record as unknown as ConfigKeyboard;
}

/** Capture the active keyboard's current settings as a JSON backup. */
export async function captureBackup(tap: TapLike): Promise<BackupResult> {
  const keyboard = asConfigKeyboard(await tap.connectKeyboard());
  const config = await captureKeyboardConfig(keyboard);
  return { json: stringifyKeyboardConfig(config), config };
}

/** Parse/validate a backup document without touching a device (reject before any write). */
export function parseBackupText(text: string): KeyboardConfig {
  return parseKeyboardConfig(text);
}

/** Layout mismatch details handed to the restore consent dialog. */
export interface LayoutMismatchInfo {
  readonly backupLayout: 'compact65' | 'extended79';
  readonly deviceLayout: 'compact65' | 'extended79';
  readonly sharedKeys: number;
  readonly skippedKeys: number;
}

export interface RestoreBackupOptions {
  /**
   * Called before any write when the backup layout differs from the device's;
   * `true` restores the overlapping keys, `false` aborts with USER_CANCELLED.
   */
  readonly onLayoutMismatch?: (info: LayoutMismatchInfo) => Promise<boolean> | boolean;
  /** Passed through to `restoreKeyboardConfig` (e.g. `clearExtraFeatures: false`). */
  readonly restoreOptions?: RestoreConfigOptions;
}

/** Whether the error is the userscript's own "user declined" abort. */
export function isUserCancelled(error: unknown): boolean {
  return error instanceof ZmeowError && error.code === 'USER_CANCELLED';
}

/** Restore a backup JSON document onto the active keyboard. */
export async function restoreBackup(
  tap: TapLike,
  json: string,
  options: RestoreBackupOptions = {},
): Promise<RestoreConfigResult> {
  const keyboard = asConfigKeyboard(await tap.connectKeyboard());
  const config = parseKeyboardConfig(json);
  const backupLayout = config.layout;
  const deviceLayout = keyboard.layout?.mode;
  if (
    options.onLayoutMismatch !== undefined &&
    (backupLayout === 'compact65' || backupLayout === 'extended79') &&
    (deviceLayout === 'compact65' || deviceLayout === 'extended79') &&
    backupLayout !== deviceLayout
  ) {
    const agreed = await options.onLayoutMismatch(layoutMismatchInfo(backupLayout, deviceLayout));
    if (!agreed) {
      throw new ZmeowError('USER_CANCELLED', 'Layout-mismatch restore cancelled by the user.');
    }
    // The SDK filters writes to the active layout and reports skipped keys in warnings.
    return restoreKeyboardConfig(keyboard, config, {
      allowLayoutMismatch: true,
      ...options.restoreOptions,
    });
  }
  return restoreKeyboardConfig(keyboard, config, options.restoreOptions ?? {});
}

/** Overlap between two layouts of the generated product data. */
function layoutMismatchInfo(
  backupLayout: 'compact65' | 'extended79',
  deviceLayout: 'compact65' | 'extended79',
): LayoutMismatchInfo {
  // The SDK's neutral `layoutOverlapInfo` is the single source of truth for these counts.
  const overlap = layoutOverlapInfo(backupLayout, deviceLayout);
  return {
    backupLayout: overlap.sourceLayout,
    deviceLayout: overlap.targetLayout,
    sharedKeys: overlap.sharedKeys,
    skippedKeys: overlap.skippedKeys,
  };
}

/** A fetched Wootility share profile plus its device-independent summary. */
export interface WootingFetchResult {
  readonly profile: WootingProfile;
  readonly summary: WootingProfileSummary;
}

/** The subset of GM_xmlhttpRequest's callback-style API the share fetch needs. */
type GmRequest = (details: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  timeout?: number;
  onload?: (response: { status: number; responseText: string }) => void;
  onerror?: (response: { error?: string; status?: number }) => void;
  ontimeout?: () => void;
}) => unknown;

const SHARE_REQUEST_TIMEOUT_MS = 15000;

/** `GM_xmlhttpRequest` is the classic global; `GM.xmlHttpRequest` is the Promise variant — both wrapped into one callback API. */
function resolveGmRequest(): GmRequest | null {
  if (typeof GM_xmlhttpRequest !== 'undefined' && typeof GM_xmlhttpRequest === 'function') {
    return GM_xmlhttpRequest;
  }
  if (
    typeof GM !== 'undefined' &&
    GM !== null &&
    typeof GM.xmlHttpRequest === 'function'
  ) {
    const promiseVersion = GM.xmlHttpRequest;
    return (details) => {
      void promiseVersion(details)
        .then((response) => {
          details.onload?.({ status: response.status, responseText: response.responseText });
        })
        .catch((error: unknown) => {
          details.onerror?.({
            error: error instanceof Error ? error.message : String(error),
          });
        });
      return undefined;
    };
  }
  return null;
}

/**
 * Adapt the GM request to a `fetch`-like function: GM failures become
 * `TypeError` (TRANSPORT) while completed HTTP statuses keep their meaning.
 * Runs in the manager's background context (no page CORS); the pinned
 * `origin: https://wootility.io` mirrors the official request.
 */
function gmRequestToFetch(gm: GmRequest, code: string): typeof fetch {
  return async () => {
    const result = await new Promise<{ status: number; text: string }>((resolve) => {
      let settled = false;
      const finish = (outcome: { status: number; text: string }): void => {
        if (settled) return;
        settled = true;
        resolve(outcome);
      };
      gm({
        method: 'GET',
        url: `${WOOTING_SHARE_ENDPOINT}?code=${encodeURIComponent(code)}`,
        headers: { accept: 'application/json', origin: 'https://wootility.io' },
        timeout: SHARE_REQUEST_TIMEOUT_MS,
        onload: (response) => finish({ status: response.status, text: response.responseText }),
        onerror: (response) =>
          finish({ status: 0, text: response.error ?? 'GM_xmlhttpRequest network error' }),
        ontimeout: () =>
          finish({
            status: 0,
            text: `GM_xmlhttpRequest timed out after ${SHARE_REQUEST_TIMEOUT_MS} ms`,
          }),
      });
    });
    if (result.status === 0) {
      throw new TypeError(result.text || 'Wooting share request failed');
    }
    return new Response(result.text, {
      status: result.status,
      headers: { 'content-type': 'application/json' },
    });
  };
}

/**
 * Fetch and summarize a Wootility share profile (no device). Prefers
 * `GM_xmlhttpRequest` (grants live on the script); without a manager it falls
 * back to plain `fetch`, which is CORS-blocked on the driver page.
 * Summarizing first surfaces an unsupported model before a protected transfer.
 */
export async function fetchWootingProfile(code: string): Promise<WootingFetchResult> {
  const gm = resolveGmRequest();
  const profile = await fetchWootingShare(
    code,
    gm === null ? undefined : { fetch: gmRequestToFetch(gm, code) },
  );
  return { profile, summary: summarizeWootingProfile(profile) };
}

/** A Wooting profile converted into a ready-to-restore backup document. */
export interface WootingBackupResult {
  readonly json: string;
  readonly config: KeyboardConfig;
  /** Restore options matching the profile: no static colours → lighting untouched, no advanced keys → feature phase skipped. */
  readonly restoreOptions: RestoreConfigOptions;
}

/**
 * Convert a Wootility profile into the SDK backup format (no device), always in
 * the profile's native layout; restore handles any mismatch and all writes.
 */
export function wootingToBackup(
  input: string | WootingProfile,
  options: WootingImportOptions = {},
): WootingBackupResult {
  const config = wootingProfileToConfig(input, options);
  return {
    json: stringifyKeyboardConfig(config),
    config,
    restoreOptions: wootingRestoreOptions(config),
  };
}

/** Why a Wooting import failed, for the panel's classified error message. */
export type WootingImportErrorKind = 'network' | 'code' | 'model' | 'schema';

/**
 * Classify an import failure: TRANSPORT → network, VALIDATION → code,
 * UNSUPPORTED → model, newer schema → schema; anything else → null.
 */
export function wootingImportErrorKind(error: unknown): WootingImportErrorKind | null {
  if (error instanceof WootingProfileVersionError) return 'schema';
  if (!(error instanceof ZmeowError)) return null;
  if (error.code === 'TRANSPORT') return 'network';
  if (error.code === 'VALIDATION') return 'code';
  if (error.code === 'UNSUPPORTED') return 'model';
  return null;
}
