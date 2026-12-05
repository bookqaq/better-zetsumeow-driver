/** HID usage encoding; usages above 255 need two big-endian bytes. */
import { numToUint8_2B } from './bytes.ts';

/** Encode a HID usage as 2 bytes: `[0, code]` up to 255, otherwise big-endian `[hi, lo]`. */
export function hidCodeToBytes(hidCode: number): [number, number] {
  if (hidCode <= 0xff) return [0, hidCode & 0xff];
  return numToUint8_2B(hidCode);
}

/** Decodes a big-endian `[hi, lo]` HID usage pair back to a number. */
export function bytesToHidCode(hi: number, lo: number): number {
  return ((hi & 0xff) << 8) | (lo & 0xff);
}
