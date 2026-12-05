/** Protocol layer entry point: pure framing, payload builders and decoders (no DOM, no state). */
export * from './frame.ts';
export * from './commands.ts';
export * from './response.ts';

// Byte / unit / colour codecs are re-exported for advanced consumers.
export * from '../codec/bytes.ts';
export * from '../codec/keys.ts';
export * from '../codec/units.ts';
export * from '../codec/color.ts';
