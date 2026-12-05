/**
 * Wooting key code -> Zetsu usage conversion table.
 *
 * Pins the non-character catalogue (media / system / browser / profile keys):
 * every entry must either resolve to a usage that Zetsu's 186-key catalogue
 * actually lists, or be an explicit `null` with a readable name for the
 * converter warning. This catches the low-byte shortcut regression that mapped
 * e-mail etc. to `0x108a` instead of `0x118a`.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { KEY_CATALOG } from '@bookqaq/zmeow-sdk';
import {
  WOOTING_KEYCODE_NAMES_TABLE,
  WOOTING_KEYCODE_USAGE_TABLE,
  wootingKeycodeName,
  wootingKeycodeToUsage,
} from '../../src/wooting/index.ts';

/** Convertible non-character keys: Wooting keycode -> Zetsu usage. */
const CONVERTIBLE: ReadonlyArray<readonly [code: number, usage: number, name: string]> = [
  // Media / transport.
  [0xc0, 0x10b5, 'Next Track'],
  [0xc1, 0x10b6, 'Previous Track'],
  [0xc2, 0x10cd, 'Play / Pause'],
  [0xc3, 0x10e2, 'Mute'],
  [0xc4, 0x10e9, 'Volume Up'],
  [0xc5, 0x10ea, 'Volume Down'],
  [0xce, 0x10b7, 'Stop'],
  // System / browser functions.
  [0xc6, 0x1183, 'Media Player'],
  [0xc7, 0x118a, 'Email'],
  [0xc8, 0x1192, 'Calculator'],
  [0xc9, 0x1194, 'My Computer'],
  [0xca, 0x1221, 'Browser Search'],
  [0xcb, 0x1223, 'Browser Home'],
  [0xcc, 0x1224, 'Browser Back'],
  [0xcf, 0x1227, 'Browser Refresh'],
  [0xd0, 0x122a, 'Browser Bookmarks'],
  // Keyboard brightness / Fn.
  [0xe0, 0x106f, 'Keyboard Brightness Up'],
  [0xe1, 0x1070, 'Keyboard Brightness Down'],
  [0xe7, 0xa001, 'Fn 1'],
];

/** Deliberately unsupported non-character keys (no Zetsu target). */
const UNSUPPORTED: ReadonlyArray<readonly [code: number, name: string]> = [
  [0xcd, 'Browser Forward'],
  [0xd1, 'Power'],
  [0xd2, 'Sleep'],
  [0xd4, 'Display Control'],
  [0xd5, 'Launchpad'],
  [0xd6, 'Display Brightness Down'],
  [0xd7, 'Display Brightness Up'],
  [0xd8, 'Mouse Button 1'],
  [0xd9, 'Mouse Button 2'],
  [0xda, 'Mouse Button 3'],
  [0xdb, 'Mouse Button 4'],
  [0xdc, 'Mouse Button 5'],
  [0xe2, 'Profile P2'],
  [0xe3, 'Profile P3'],
  [0xe4, 'Profile P4'],
  [0xe5, 'Profile P1'],
  [0xe6, 'Mode'],
  [0xe8, 'Key Lock'],
  [0xe9, 'Fn Lock'],
  [0xea, 'Fn 2'],
  [0xeb, 'Fn 3'],
  [0xec, 'Cycle'],
];

const ZETSU_USAGES = new Set(KEY_CATALOG.map((entry) => entry.usage));
const ZETSU_TITLES = new Map<number, string>();
for (const entry of KEY_CATALOG) {
  if (!ZETSU_TITLES.has(entry.usage)) ZETSU_TITLES.set(entry.usage, entry.title);
}

test('media and system keys resolve to the Zetsu catalogue usage', () => {
  for (const [code, usage, name] of CONVERTIBLE) {
    assert.equal(
      wootingKeycodeToUsage(code),
      usage,
      `keycode 0x${code.toString(16)} (${name})`,
    );
    assert.ok(
      ZETSU_USAGES.has(usage),
      `0x${code.toString(16)} (${name}) targets 0x${usage.toString(16)}, which is not a Zetsu key`,
    );
  }
});

test('unsupported non-character keys stay unmapped instead of writing junk usages', () => {
  for (const [code, name] of UNSUPPORTED) {
    assert.equal(
      wootingKeycodeToUsage(code),
      null,
      `keycode 0x${code.toString(16)} (${name}) must not map to a Zetsu usage`,
    );
  }
});

test('the non-character catalogue is fully classified', () => {
  const classified = new Set<number>([
    ...CONVERTIBLE.map(([code]) => code),
    ...UNSUPPORTED.map(([code]) => code),
  ]);
  // Wootility v5.4.2 catalogue: 23 functions + 6 profile keys + 5 mouse keys
  // + 7 media keys = 41 entries; 0xd3/0xdd..0xdf are not assigned.
  assert.equal(classified.size, 41);
  const catalogueBytes = Object.keys(WOOTING_KEYCODE_USAGE_TABLE)
    .map(Number)
    .filter((code) => code >= 0xc0 && code <= 0xec);
  for (const code of catalogueBytes) {
    assert.ok(
      classified.has(code),
      `keycode 0x${code.toString(16)} is in the Wooting catalogue but missing from the conversion classification`,
    );
  }
});

test('every non-character key has a readable name for warnings', () => {
  for (const [code, , name] of CONVERTIBLE) {
    assert.equal(wootingKeycodeName(code), name);
  }
  for (const [code, name] of UNSUPPORTED) {
    assert.equal(wootingKeycodeName(code), name);
  }
  assert.equal(wootingKeycodeName(0x01), null, 'character keys need no warning name');
  // The name table exists for the converter warning path.
  assert.equal(WOOTING_KEYCODE_NAMES_TABLE[0xc7], 'Email');
});

test('character keys keep their direct HID usages', () => {
  assert.equal(wootingKeycodeToUsage(0x01), 0x04); // A
  assert.equal(wootingKeycodeToUsage(0x25), 0x28); // Enter
  assert.equal(wootingKeycodeToUsage(0x31), 0x34); // [
  assert.equal(wootingKeycodeToUsage(0x4f), 0x52); // Up
  assert.equal(wootingKeycodeToUsage(0xfe), null);
});
