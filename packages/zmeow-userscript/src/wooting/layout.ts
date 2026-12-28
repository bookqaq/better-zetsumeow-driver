/**
 * Wooting physical matrix → Zetsu key ids. Profiles address keys by
 * `(rowNr, colNr)`: 60HE = 5 rows, 80HE = 6 (adds F-row + nav cluster), both on
 * a 21-column RGB grid (remappable: 14 / 17). Wooting-only keys are `null` and
 * reported as skipped.
 */

import type { LayoutMode } from '@bookqaq/zmeow-sdk';
import type { WootingModel } from './types.ts';

export interface WootingModelDefinition {
  readonly id: WootingModel;
  readonly title: string;
  /** Wooting `target.device` ids whose profiles share this matrix. */
  readonly deviceIds: readonly number[];
  readonly defaultLayout: Exclude<LayoutMode, 'unknown'>;
  readonly rows: number;
  readonly cols: number;
  /** `cells[row][col]`; `null` means "not representable on Zetsu63". */
  readonly cells: readonly (readonly (string | null)[])[];
}

const N = null;

/**
 * 60HE: first cell of row 1 is `Escape`, not `Backquote` (a 60% board has no
 * dedicated grave key); the 60HE share sample confirms (1,0) -> Esc and Fn+Esc
 * -> `~`. The 80HE keeps `Backquote` at (1,0).
 */
const CELLS_60HE: readonly (readonly (string | null)[])[] = [
  [],
  [
    'Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
    'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backspace',
  ],
  [
    'Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI',
    'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash',
  ],
  [
    'CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ',
    'KeyK', 'KeyL', 'Semicolon', 'Quote', N, 'Enter',
  ],
  [
    'ShiftLeft', N, 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM',
    'Comma', 'Period', 'Slash', N, 'ShiftRight',
  ],
  [
    'ControlLeft', 'MetaLeft', 'AltLeft', N, 'Space', 'Space', 'Space',
    'Space', 'Space', N, 'AltRight', N, N, 'Fn',
  ],
];

/** 80HE ANSI/JIS: six rows, 17 remappable columns. */
const CELLS_80HE: readonly (readonly (string | null)[])[] = [
  [
    'Escape', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', N, 'F9',
    'F10', 'F11', 'F12', N, N, N,
  ],
  [
    'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
    'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', N,
    'Backspace', N, 'PageUp',
  ],
  [
    'Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI',
    'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', N, 'Backslash', 'Delete',
    'PageDown',
  ],
  [
    'CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ',
    'KeyK', 'KeyL', 'Semicolon', 'Quote', N, N, 'Enter', N, N,
  ],
  [
    'ShiftLeft', N, 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM',
    'Comma', 'Period', 'Slash', N, N, 'ShiftRight', 'ArrowUp', N,
  ],
  [
    'ControlLeft', 'MetaLeft', 'AltLeft', N, 'Space', 'Space', 'Space',
    'Space', 'Space', N, 'AltRight', N, 'Fn', N, 'ArrowLeft', 'ArrowDown',
    'ArrowRight',
  ],
];

/**
 * Display names per Wooting `target.device` id. Device 5 stays distinct from
 * 9/11 on purpose: Wootility calls it "60HE (ARM)"; 9/11 are 60HE+/v2.
 */
export const WOOTING_DEVICE_TITLES: Readonly<Record<number, string>> = {
  0: 'Wooting One',
  1: 'Wooting Two',
  2: 'Lekker (switch module, not a keyboard)',
  3: 'Wooting Two HE',
  4: 'Wooting 60HE (AVR firmware)',
  5: 'Wooting 60HE (ARM)',
  6: 'Wooting Two HE (ARM)',
  7: 'Wooting UwU (non-RGB)',
  8: 'Wooting UwU RGB',
  9: 'Wooting 60HE+',
  10: 'Wooting 80HE',
  11: 'Wooting 60HE v2',
  12: 'Wooting 80HE+',
};

/** Display name for a Wooting `target.device` id, or `null` when unknown. */
export function wootingDeviceTitle(device: number): string | null {
  return WOOTING_DEVICE_TITLES[device] ?? null;
}

export const WOOTING_MODELS: Readonly<Record<WootingModel, WootingModelDefinition>> = {
  '60he': {
    id: '60he',
    title: 'Wooting 60HE',
    // 5/9/11 cross-match in Wootility's compatibleDevices and share this matrix;
    // 4 (AVR) is merged on it. 60HE+ (9) is not device 11 (60HE v2).
    deviceIds: [4, 5, 9, 11],
    defaultLayout: 'compact65',
    rows: 6,
    cols: 14,
    cells: CELLS_60HE,
  },
  '80he': {
    id: '80he',
    title: 'Wooting 80HE',
    // 10/12 only cross-reference via matrix parity: same 6x17 remap/RGB grid
    // (RGB 21 cols), only muxConfig differs, so profiles convert identically.
    deviceIds: [10, 12],
    defaultLayout: 'extended79',
    rows: 6,
    cols: 17,
    cells: CELLS_80HE,
  },
};

/** Map `target.device` to a model, or `null` when the profile is for another board. */
export function wootingModelForDevice(device: number | null | undefined): WootingModel | null {
  if (typeof device !== 'number') return null;
  for (const [model, definition] of Object.entries(WOOTING_MODELS)) {
    if (definition.deviceIds.includes(device)) return model as WootingModel;
  }
  return null;
}

export function wootingModel(model: WootingModel): WootingModelDefinition {
  return WOOTING_MODELS[model];
}

/** Zetsu `textCode` at a Wooting matrix cell, or `null` for unsupported cells. */
export function wootingCellTextCode(
  model: WootingModel,
  row: number,
  col: number,
): string | null {
  const cells = WOOTING_MODELS[model].cells;
  return cells[row]?.[col] ?? null;
}

/** Default Zetsu layout for a Wooting model. */
export function defaultLayoutForWooting(model: WootingModel): Exclude<LayoutMode, 'unknown'> {
  return WOOTING_MODELS[model].defaultLayout;
}
