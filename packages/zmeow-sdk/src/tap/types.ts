/** Tap-layer types: observe/rewrite another page's WebHID/WebSerial traffic; a tap never owns a handle. */

import type { ParsedFrame } from '../protocol/frame.ts';
import type { SerialFrame } from '../transport/webserial.ts';
import type { HidDeviceLike, HidLike, SerialLike, SerialPortLike } from '../transport/types.ts';
import type { ProductInfo } from '../types.ts';

/** Which capabilities a bridge exposes. */
export type TapMode = 'tap' | 'active' | 'both';

/**
 * Compatibility state: `idle` (no device seen yet), `active` (writes allowed), `readonly` (unknown
 * driver build but the protocol still parses), `disabled` (taps not installable).
 */
export type TapState = 'idle' | 'active' | 'readonly' | 'disabled';

export type TapDirection = 'in' | 'out';

/** One decoded HID report observed on the tapped device. */
export interface HidTapFrame {
  readonly kind: 'hid';
  readonly direction: TapDirection;
  readonly device: HidDeviceLike;
  readonly frame: ParsedFrame;
  /** Exact bytes seen on the wire (before any rewrite). */
  readonly raw: Uint8Array;
}

/** One decoded serial frame observed on the tapped port. */
export interface SerialTapFrame {
  readonly kind: 'serial';
  readonly direction: TapDirection;
  readonly port: SerialPortLike;
  readonly frame: SerialFrame;
  /** Exact bytes of the complete frame (before any rewrite). */
  readonly raw: Uint8Array;
}

export type TapFrame = HidTapFrame | SerialTapFrame;

/** Rewrite hook result: `undefined` passes through, `null` drops, `Uint8Array` replaces the bytes. */
export type TapDecision = Uint8Array | null | undefined;

/** Optional synchronous/asynchronous rewrites applied by a tap. */
export interface TapHooks {
  /** Before an outgoing 64-byte HID report is sent. May be async. */
  onHidOut?(frame: ParsedFrame, device: HidDeviceLike): TapDecision | Promise<TapDecision>;
  /** Before an incoming HID report reaches the page handler. Must be sync. */
  onHidIn?(frame: ParsedFrame, device: HidDeviceLike): TapDecision;
  /** Before an outgoing serial frame is written. May be async. */
  onSerialOut?(frame: SerialFrame, port: SerialPortLike): TapDecision | Promise<TapDecision>;
  /** Observe an incoming serial frame. The page already consumed the bytes. */
  onSerialIn?(frame: SerialFrame, port: SerialPortLike): void;
}

/** Result of comparing the page against the known driver build. */
export interface TapFingerprint {
  readonly indexHash: string | null;
  readonly hidHash: string | null;
  readonly screenHash: string | null;
  /** True when the exported product table still matches {@link ProductInfo}. */
  readonly productOk: boolean;
  /** Firmware reported by the device, once `cmd 1` has been observed. */
  readonly firmwareVersion: string | null;
  /** True until a known frame fails to decode. */
  readonly protocolOk: boolean;
  /** True when at least one resource hash matched; all-null hashes mean "not checked", not "mismatch". */
  readonly hashKnown: boolean;
  /** True once an asset hash comparison actually ran. */
  readonly checked: boolean;
  readonly reasons: readonly string[];
}

/** A version-specific compatibility pack for a driver build. */
export interface TapAdapter {
  readonly id: string;
  /** HID resource hashes this adapter was written for. */
  readonly hidHashes?: readonly string[];
  /** Screen resource hashes this adapter was written for. */
  readonly screenHashes?: readonly string[];
  /** Firmware versions this adapter was validated against. */
  readonly firmwareVersions?: readonly string[];
  /** Allow a hash mismatch (only after manually diffing the driver); default false. */
  readonly allowUnknownHashes?: boolean;
  /** Rewrites applied before the user's hooks. */
  readonly hooks?: TapHooks;
}

export interface TapHidStatus {
  readonly attached: boolean;
  readonly connected: boolean;
  readonly device: HidDeviceLike | null;
}

export interface TapSerialStatus {
  readonly attached: boolean;
  readonly connected: boolean;
  readonly port: SerialPortLike | null;
}

export interface TapCounters {
  readonly hidOut: number;
  readonly hidIn: number;
  readonly serialOut: number;
  readonly serialIn: number;
}

/** Snapshot returned by {@link ZetsuTap.status}. */
export interface TapStatus {
  readonly state: TapState;
  readonly mode: TapMode;
  readonly fingerprint: TapFingerprint;
  readonly hid: TapHidStatus;
  readonly serial: TapSerialStatus;
  readonly frames: TapCounters;
  readonly adapterId: string | null;
  readonly reasons: readonly string[];
}

/** Events emitted by {@link ZetsuTap}. */
export interface TapEvents {
  status: TapStatus;
  frame: TapFrame;
  error: Error;
}

/** Structural constructor shape, used by tests without real WebHID/Web Serial. */
export interface HidDeviceConstructorLike {
  readonly prototype: HidDeviceLike;
}

export interface SerialPortConstructorLike {
  readonly prototype: SerialPortLike;
}

/** Injectable environment so the tap layer is testable under plain Node. */
export interface TapEnvironment {
  readonly hid?: HidLike | null;
  readonly serial?: SerialLike | null;
  readonly hidDevice?: HidDeviceConstructorLike | null;
  readonly serialPort?: SerialPortConstructorLike | null;
  /**
   * The HOST page's window (`unsafeWindow`) for page globals; in an isolated userscript world
   * `globalThis` only sees the sandbox. Defaults to `globalThis`.
   */
  readonly window?: unknown;
  readonly document?: Document | null;
  readonly fetch?: typeof fetch | null;
  readonly crypto?: Crypto | null;
}

export interface ZetsuTapOptions {
  /** Product used to scope taps and to create active clients. */
  readonly product?: ProductInfo;
  readonly mode?: TapMode;
  readonly hooks?: TapHooks;
  /** Optional version-specific adapter; matching adapters enable writes. */
  readonly adapter?: TapAdapter;
  /** Hash driver assets at startup via same-origin fetches; disable where undesirable. Default `true`. */
  readonly autoFingerprint?: boolean;
  /** Override globals (tests, non-window runtimes). */
  readonly environment?: TapEnvironment;
}
