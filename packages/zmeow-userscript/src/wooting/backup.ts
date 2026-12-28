/**
 * Wooting profile → Zetsu `KeyboardConfig` backup document. The extension never
 * writes to the device: the profile goes through the SDK's standard
 * `restoreKeyboardConfig` path, so verify/pacing/layout filtering stay shared.
 */

import {
  KEYBOARD_CONFIG_FORMAT,
  KEYBOARD_CONFIG_VERSION,
  KEY_LAYOUTS,
  ZETSU63_PRODUCT,
  validateKeyboardConfig,
} from '@bookqaq/zmeow-sdk';
import type { KeyboardConfig, RestoreConfigOptions } from '@bookqaq/zmeow-sdk';
import { convertWootingProfile } from './convert.ts';
import { parseWootingShare } from './profile.ts';
import type { WootingProfile } from './types.ts';

const WOOTING_SELF_LIGHT_BRIGHTNESS = 10;

export interface WootingBackupOptions {
  /** Remap layers to import. Defaults to the base layer (`[0]`). */
  readonly layers?: readonly (0 | 1 | 2)[];
  /** Import the per-key `rgb.kbdArray`. Default true. */
  readonly colors?: boolean;
  /** Import actuation points and Rapid Trigger settings. Default true. */
  readonly actuation?: boolean;
}

/** Convert raw response text, a `{data}` wrapper, or a profile object into a validated config. */
export function wootingProfileToConfig(
  input: string | WootingProfile,
  options: WootingBackupOptions = {},
): KeyboardConfig {
  const profile = parseWootingShare(input);
  const plan = convertWootingProfile(profile, {
    layers: options.layers,
    colors: options.colors,
    actuation: options.actuation,
  });

  // Drop identity remaps: the firmware normalizes them away, so the snapshot
  // diff would rewrite them, the write would silently vanish (fw 1.1.1) and
  // verify would fail. They carry no information anyway.
  const layoutDef = KEY_LAYOUTS[plan.layout];
  const defaultUsageByHardCode = new Map(layoutDef.keys.map((key) => [key.hardCode, key.hidCode]));
  const layers: Record<number, Record<number, number>> = {};
  for (const [rawLayer, table] of Object.entries(plan.remap)) {
    const filtered: Record<number, number> = {};
    for (const [rawHardCode, usage] of Object.entries(table)) {
      const hardCode = Number(rawHardCode);
      const defaultUsage = defaultUsageByHardCode.get(hardCode);
      if (defaultUsage !== undefined && usage === defaultUsage) continue;
      filtered[hardCode] = usage;
    }
    if (Object.keys(filtered).length > 0) layers[Number(rawLayer)] = filtered;
  }

  const config: KeyboardConfig = {
    format: KEYBOARD_CONFIG_FORMAT,
    version: KEYBOARD_CONFIG_VERSION,
    createdAt: new Date().toISOString(),
    product: {
      id: ZETSU63_PRODUCT.id,
      title: ZETSU63_PRODUCT.title,
      vid: ZETSU63_PRODUCT.vid,
      pid: ZETSU63_PRODUCT.pid,
    },
    layout: plan.layout,
    firmwareVersion: null,
    remap: { layers },
    // mode 255 = per-key custom: restore writes light before colours, the
    // documented precondition for cmd 20 colour writes. Brightness lives on
    // each KeyColor; a global value here would multiply it again in self mode.
    light: {
      mode: 255,
      speed: 80,
      turn: 0,
      brightness: WOOTING_SELF_LIGHT_BRIGHTNESS,
      colorful: 1,
      rgb: '#000000',
    },
    keyColors: plan.keyColors,
    travel: plan.travel,
    // Advanced keys are a patch: callers restore with `clearExtraFeatures: false`
    // so only the profile's SOCD/MT/TGL/RS entries are written.
    features: plan.features,
    misc: { winLock: null, lightSleep: null },
    warnings: [
      `Generated from a Wooting profile: ${plan.source.modelTitle} "${plan.source.name}".`,
      ...plan.warnings,
    ],
  };
  validateKeyboardConfig(config);
  return config;
}

/**
 * Restore options for a converted backup: without static colours, restoring the
 * required `light` block would switch the board to per-key mode and could blank
 * it, so lighting stays untouched; features are written as a patch.
 */
export function wootingRestoreOptions(config: KeyboardConfig): RestoreConfigOptions {
  const hasColors = Object.keys(config.keyColors).length > 0;
  const hasFeatures = config.features.length > 0;
  return {
    restoreLight: hasColors,
    restoreKeyColors: hasColors,
    restoreFeatures: hasFeatures,
    clearExtraFeatures: false,
    // cmd 19/20 can be silently dropped; re-read mode + colours after the
    // restore writes and rewrite once before reporting success.
    verifyLight: hasColors,
    // A profile can carry keys the Zetsu Fn layer refuses; warn and keep the
    // partial import instead of aborting the whole restore.
    onRemapVerifyFailure: 'warn',
  };
}
