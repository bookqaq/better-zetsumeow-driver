/**
 * Compile-time build mode flag: `build.mjs` replaces every reference with a
 * literal and folds the dead branches, so the identifier never reaches a
 * bundle. Type-check-only; this file is never bundled.
 */
declare const __ZMEOW_RELEASE__: boolean;
