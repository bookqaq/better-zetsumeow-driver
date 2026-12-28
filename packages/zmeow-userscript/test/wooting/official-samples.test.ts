import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { KEY_LAYOUTS } from '@bookqaq/zmeow-sdk';
import {
  WOOTING_MODELS,
  convertWootingProfile,
  wootingProfileToConfig,
  wootingRestoreOptions,
} from '../../src/wooting/index.ts';

const ASSETS = new URL('../../../../assets/wooting-share/', import.meta.url);

interface Sample {
  readonly code: string;
  readonly globalPressMm: number;
  readonly pageUpColor: string;
  readonly brightness: number;
  readonly fastKeys: number;
  readonly customKeys: readonly { readonly hardCode: number; readonly pressMm: number }[];
}

/** 80HE / schema 15 samples shared by the user (2026-12-06). */
const SAMPLES: readonly Sample[] = [
  {
    code: '972777ba148fd89d8435540da826a11954df',
    globalPressMm: 2,
    pageUpColor: '#00FF8F',
    brightness: 6,
    fastKeys: 0,
    customKeys: [],
  },
  {
    code: 'c455ec7a38b5381969c5ddae18b51dbc0a12',
    globalPressMm: 2,
    pageUpColor: '#FFAF00',
    brightness: 4,
    fastKeys: 4,
    customKeys: [
      { hardCode: 29, pressMm: 0.1 }, // W
      { hardCode: 42, pressMm: 0.1 }, // A
      { hardCode: 43, pressMm: 0.1 }, // S
      { hardCode: 44, pressMm: 0.1 }, // D
      { hardCode: 54, pressMm: 1 }, // ShiftLeft
      { hardCode: 66, pressMm: 1 }, // ControlLeft
    ],
  },
  {
    code: '8f5d1fcfb25518929f35ba1ac7fb880a6787',
    globalPressMm: 3,
    pageUpColor: '#000000',
    brightness: 7,
    fastKeys: 11,
    customKeys: [
      { hardCode: 42, pressMm: 0.6 }, // A
      { hardCode: 43, pressMm: 0.6 }, // S
      { hardCode: 44, pressMm: 0.6 }, // D
      { hardCode: 45, pressMm: 0.6 }, // F
    ],
  },
  {
    code: '5189881dd7ad3889a3ed59bb17caf121ef28',
    globalPressMm: 1.6,
    pageUpColor: '#000000',
    brightness: 5,
    fastKeys: 15,
    customKeys: [
      { hardCode: 29, pressMm: 0.41 }, // W
      { hardCode: 42, pressMm: 0.1 }, // A
    ],
  },
];

function readSample(code: string): string {
  return readFileSync(new URL(`wootility_profile_share_${code}.json`, ASSETS), 'utf8');
}

test('v15 80HE samples import Wootility display values and all 79 keys', () => {
  for (const sample of SAMPLES) {
    const plan = convertWootingProfile(readSample(sample.code));
    assert.equal(plan.layout, 'extended79', sample.code);
    assert.equal(plan.stats.colorKeys, 79, sample.code);
    assert.equal(plan.stats.travelKeys, 79, sample.code);

    // KeyT is never customized in these profiles; it carries the global point.
    assert.equal(plan.travel[32]!.pressMm, sample.globalPressMm, sample.code);
    assert.equal(
      Object.values(plan.travel).filter((entry) => entry.fast).length,
      sample.fastKeys,
      sample.code,
    );
    for (const custom of sample.customKeys) {
      assert.equal(plan.travel[custom.hardCode]!.pressMm, custom.pressMm, sample.code);
    }

    const pageUp = plan.keyColors[78];
    assert.ok(pageUp, `${sample.code} must import PageUp (#0x4E)`);
    assert.equal(pageUp.rgb, sample.pageUpColor, sample.code);
    assert.equal(pageUp.brightness, sample.brightness, sample.code);
    assert.ok(
      Object.values(plan.keyColors).every((color) => color.brightness === sample.brightness),
      sample.code,
    );
  }
});

test('v15 80HE samples write self-mode light with per-key brightness only', () => {
  for (const sample of SAMPLES) {
    const config = wootingProfileToConfig(readSample(sample.code));
    assert.equal(config.light.mode, 255, sample.code);
    assert.equal(config.light.brightness, 10, sample.code);
    const options = wootingRestoreOptions(config);
    assert.equal(options.restoreLight, true, sample.code);
    assert.equal(options.restoreKeyColors, true, sample.code);
    assert.equal(options.restoreFeatures, config.features.length > 0, sample.code);
    assert.equal(options.verifyLight, true, sample.code);
  }
});

test('80HE matrix maps every extended79 target key', () => {
  const mapped = new Set<string>();
  for (const row of WOOTING_MODELS['80he'].cells) {
    for (const textCode of row) if (textCode !== null) mapped.add(textCode);
  }
  const missing = KEY_LAYOUTS['extended79'].keys
    .map((key) => key.textCode)
    .filter((textCode) => !mapped.has(textCode));
  assert.deepEqual(missing, []);
});
