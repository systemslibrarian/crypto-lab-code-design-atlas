/**
 * The Hamming [7,4,3] code in systematic form, G = [I₄ | P] and H = [Pᵀ | I₃],
 * so that G·Hᵀ = 0. A single flipped bit gives a syndrome equal to that bit's
 * column of H, which names its position.
 */
import { encode, type LinearCode } from './linear';

export const P_HAM = [[1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
export const G_HAM = P_HAM.map((row, i) => [...[0, 1, 2, 3].map((j) => (i === j ? 1 : 0)), ...row]);
export const H_HAM = [0, 1, 2].map((r) => [...P_HAM.map((row) => row[r]), ...[0, 1, 2].map((j) => (r === j ? 1 : 0))]);
export const HAMMING: LinearCode = { name: 'Hamming [7,4]', q: 2, G: G_HAM };

export const hammingEncode = (data: readonly number[]): number[] => encode(HAMMING, data);

/** s = H·rᵀ over F_2. */
export const syndrome = (r: readonly number[]): number[] => H_HAM.map((row) => row.reduce((acc, h, j) => acc ^ (h & r[j]), 0));

export interface HammingDecode {
  readonly syndrome: number[];
  /** The position (0–6) whose column of H equals the syndrome; −1 if the syndrome is zero. */
  readonly position: number;
  readonly corrected: number[];
  readonly data: number[];
}

export function hammingDecode(r: readonly number[]): HammingDecode {
  const s = syndrome(r);
  const position = s.every((x) => x === 0) ? -1 : [0, 1, 2, 3, 4, 5, 6].find((j) => H_HAM.every((row, i) => row[j] === s[i]))!;
  const corrected = r.map((b, j) => (j === position ? b ^ 1 : b));
  return { syndrome: s, position, corrected, data: corrected.slice(0, 4) };
}
