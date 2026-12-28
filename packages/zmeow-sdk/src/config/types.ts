/** JSON backup format: plain data only, keys addressed by matrix `hardCode` (stable per layout). */

import type {
  DeviceInfo,
  FeatureConfig,
  FeatureKind,
  KeyColor,
  KeyLayout,
  KeyMapEntry,
  KeyRef,
  LightState,
  LayoutMode,
  ProductInfo,
  TravelEntry,
} from '../types.ts';
import type {
  RemapRestoreResult,
  RemapSnapshot,
  SetRemapOptions,
  SetKeyColorOptions,
  SetLightPatch,
  TravelConfigEntry,
  KeyColorInput,
} from '../keyboard.ts';

export const KEYBOARD_CONFIG_FORMAT = 'zmeow.keyboard-config';
export const KEYBOARD_CONFIG_VERSION = 1;

/** A feature entry in a backup, enriched with human-readable labels. */
export interface KeyboardConfigFeature extends FeatureConfig {
  readonly textCode?: string;
  readonly title?: string;
}

export interface KeyboardConfigMisc {
  readonly winLock: boolean | null;
  readonly lightSleep: number | null;
}

export interface KeyboardConfigProduct {
  readonly id: number;
  readonly title: string;
  readonly vid: number;
  readonly pid: number;
}

/** Portable settings document; device identifiers (SN/boardId) are omitted, firmware version is kept. */
export interface KeyboardConfig {
  readonly format: typeof KEYBOARD_CONFIG_FORMAT;
  readonly version: number;
  /** ISO-8601 creation timestamp. */
  readonly createdAt: string;
  readonly product: KeyboardConfigProduct;
  readonly layout: LayoutMode;
  /** Firmware version is kept for diagnostics; no serial/board identifiers. */
  readonly firmwareVersion: string | null;
  /** `layer -> hardCode -> HID usage`. */
  readonly remap: {
    readonly layers: Readonly<Record<number, Readonly<Record<number, number>>>>;
  };
  readonly light: LightState;
  /** `hardCode -> colour`. */
  readonly keyColors: Readonly<Record<number, KeyColor>>;
  /** `hardCode -> travel configuration`. */
  readonly travel: Readonly<Record<number, TravelEntry>>;
  readonly features: readonly KeyboardConfigFeature[];
  /** `false` when `cmd 47` could not be read at capture; restoring then leaves device features untouched. */
  readonly featuresRead?: boolean;
  readonly misc: KeyboardConfigMisc;
  /** Non-fatal notes produced while capturing (usually empty). */
  readonly warnings?: readonly string[];
}

/** Structural subset of {@link ZetsuKeyboard} used by config backup/restore. */
export interface ConfigKeyboard {
  readonly layout: KeyLayout | null;
  readonly info: Readonly<DeviceInfo>;
  readonly product: ProductInfo;

  ensureKeyTestStopped(): Promise<boolean>;
  getLight(): Promise<LightState>;
  getKeyColors(): Promise<Map<number, KeyColor>>;
  getKeyMap(layer?: 0 | 1 | 2): Promise<Map<number, KeyMapEntry>>;
  getFeatures(): Promise<Map<number, FeatureKind>>;
  getFeature(key: KeyRef): Promise<FeatureConfig | null>;
  getTravelConfig(): Promise<Map<number, TravelEntry>>;
  getWinLock(): Promise<boolean>;
  getLightSleep(): Promise<number>;

  setLight(patch: SetLightPatch): Promise<void>;
  setKeyColors(entries: readonly KeyColorInput[]): Promise<void>;
  setKeyColor(
    keys: KeyRef | readonly KeyRef[],
    color: string | { readonly r: number; readonly g: number; readonly b: number },
    options?: SetKeyColorOptions,
  ): Promise<void>;
  setKeyRemap(source: KeyRef, target: KeyRef, options?: SetRemapOptions): Promise<void>;
  restoreRemapSnapshot(
    snapshot: RemapSnapshot,
    options?: {
      readonly layers?: readonly (0 | 1 | 2)[];
      readonly settleMs?: number;
      readonly verify?: boolean;
      readonly writeGapMs?: number;
      readonly verifyFailure?: 'throw' | 'report';
    },
  ): Promise<RemapRestoreResult>;
  setTravelConfig(entries: readonly TravelConfigEntry[]): Promise<void>;
  setWinLock(value?: boolean): Promise<void>;
  setLightSleep(minutes: number): Promise<void>;

  setRS(options: {
    readonly key1: KeyRef;
    readonly key2: KeyRef;
    readonly bottom?: boolean;
    readonly ms?: number;
  }): Promise<void>;
  setSOCD(options: {
    readonly key1: KeyRef;
    readonly key2: KeyRef;
    readonly first1?: 0 | 1;
    readonly first2?: 0 | 1;
    readonly bottom?: boolean;
    readonly ms?: number;
  }): Promise<void>;
  setMT(options: {
    readonly key: KeyRef;
    readonly hold: KeyRef;
    readonly tap: KeyRef;
    readonly ms?: number;
  }): Promise<void>;
  setTGL(options: {
    readonly key: KeyRef;
    readonly target: KeyRef;
    readonly ms?: number;
  }): Promise<void>;
  setMPT(options: {
    readonly key: KeyRef;
    readonly targets: readonly [KeyRef, KeyRef, KeyRef];
    readonly mm: readonly [number, number, number];
  }): Promise<void>;
  setEND(options: {
    readonly key: KeyRef;
    readonly target: KeyRef;
    readonly ms?: number;
  }): Promise<void>;
  clearFeature(key: KeyRef): Promise<void>;
}

export interface CaptureConfigOptions {
  /** Layers to read. Defaults to all three (`0, 1, 2`). */
  readonly layers?: readonly (0 | 1 | 2)[];
}

export interface RestoreConfigOptions {
  /** Layers to write; defaults to every layer present in the file. */
  readonly layers?: readonly (0 | 1 | 2)[];
  readonly restoreLight?: boolean;
  readonly restoreKeyColors?: boolean;
  readonly restoreTravel?: boolean;
  readonly restoreFeatures?: boolean;
  readonly restoreMisc?: boolean;
  /** Clear features that exist on the device but not in the backup. Default true. */
  readonly clearExtraFeatures?: boolean;
  /** Re-read remapped keys and rewrite once if the value did not stick. Default true. */
  readonly verifyRemap?: boolean;
  /**
   * Read the travel table back and rewrite dropped keys once. Default true; back-to-back `cmd 41`
   * chunks are silently dropped (the pacing settle lives inside `setTravelConfig`).
   */
  readonly verifyTravel?: boolean;
  /**
   * Re-read the light mode and key colours after restore and rewrite entries that did not stick.
   * Default false; Wooting imports enable it because `cmd 19/20` can be silently dropped.
   */
  readonly verifyLight?: boolean;
  /** Pause before the verify re-read. Default 250. */
  readonly settleMs?: number;
  /** Gap between restore writes; back-to-back writes get dropped. Default 300 for remaps. */
  readonly writeGapMs?: number;
  /** Feature write/read gap, also the quiet window before every `cmd 47` list read. Default 500. */
  readonly featureGapMs?: number;
  /** Gap after a `cmd 47` clear before the replacement feature. Default 1000 (MPT uses 500). */
  readonly featureClearGapMs?: number;
  /** Allow restoring a compact65 backup on extended79 (or vice versa). */
  readonly allowLayoutMismatch?: boolean;
  /** `'throw'` (default) aborts when a remapped key is still not adopted; `'warn'` records it and continues. */
  readonly onRemapVerifyFailure?: 'throw' | 'warn';
  /** `skip` records a warning for DKS/unsupported feature kinds; `error` aborts. */
  readonly onUnsupportedFeature?: 'skip' | 'error';
}

export interface FeatureRestoreSummary {
  readonly written: number;
  readonly cleared: number;
  readonly skipped: number;
  readonly warnings: readonly string[];
}

export interface RestoreConfigResult {
  readonly remap: RemapRestoreResult | null;
  readonly colors: number;
  readonly travel: number;
  readonly light: boolean;
  readonly features: FeatureRestoreSummary;
  readonly misc: { readonly winLock: boolean; readonly lightSleep: boolean };
  readonly warnings: readonly string[];
}
