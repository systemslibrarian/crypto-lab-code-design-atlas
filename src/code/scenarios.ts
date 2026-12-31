/** The lab's fixed fixtures, from the brief's acceptance checks. */
import { P61 } from './field';
import { addPoly, degree, evalAt, mulPoly, type Poly } from './poly';
import { rsCode, rsDecode, type RsCode, type RsDecode } from './rs';
import type { LinearCode } from './linear';
import { G_HAM } from './hamming';

/** Shamir as Reed–Solomon: t = 3 of n = 7 over F_p, p = 2^61 − 1, f1(x) = 1234 + 5x + 7x². */
export const SHAMIR = { p: P61, t: 3, n: 7 } as const;
export const F1: Poly = [1234n, 5n, 7n];
/** f2 = f1 + (x − 6)(x − 7): it agrees with f1 at x = 6 and 7, and f2(0) = 1276. */
export const F2: Poly = addPoly(rsCode(P61, [1n], 1).F, F1, mulPoly(rsCode(P61, [1n], 1).F, [-6n, 1n], [-7n, 1n]));
export const SHAMIR_CODE = rsCode(SHAMIR.p, [1n, 2n, 3n, 4n, 5n, 6n, 7n], SHAMIR.t);
export const honestShares = (): bigint[] => SHAMIR_CODE.xs.map((x) => evalAt(SHAMIR_CODE.F, F1, x));

export type ShamirCase = 'honest' | 'two-bad' | 'three-bad';
export const SHAMIR_LABELS: Readonly<Record<ShamirCase, string>> = {
  honest: 'Every shareholder honest',
  'two-bad': 'Shareholders 1 and 2 send arbitrary wrong values',
  'three-bad': 'Shareholders 1, 2 and 3 send the values of f₂ = f₁ + (x − 6)(x − 7)',
};

export function shamirReceived(c: ShamirCase): bigint[] {
  const ys = honestShares();
  if (c === 'two-bad') return ys.map((y, i) => (i === 0 ? 999_999_999n : i === 1 ? 31_415_926_535n : y));
  if (c === 'three-bad') return ys.map((y, i) => (i < 3 ? evalAt(SHAMIR_CODE.F, F2, SHAMIR_CODE.xs[i]) : y));
  return ys;
}

export const shamirDecode = (c: ShamirCase): RsDecode => rsDecode(SHAMIR_CODE, shamirReceived(c));

/** Codes for the minimum-distance exhibit. */
const rsGenerator = (p: number, n: number, k: number): number[][] => Array.from({ length: k }, (_, i) => Array.from({ length: n }, (_, j) => Number(BigInt(j + 1) ** BigInt(i) % BigInt(p))));
export const CODES: readonly LinearCode[] = [
  { name: 'Hamming [7,4] over F₂', q: 2, G: G_HAM },
  { name: 'Repetition [5,1] over F₂', q: 2, G: [[1, 1, 1, 1, 1]] },
  { name: 'Single parity check [5,4] over F₂', q: 2, G: [[1, 0, 0, 0, 1], [0, 1, 0, 0, 1], [0, 0, 1, 0, 1], [0, 0, 0, 1, 1]] },
  { name: 'Reed–Solomon [10,2] over F₁₁', q: 11, G: rsGenerator(11, 10, 2) },
  { name: 'Reed–Solomon [6,3] over F₇', q: 7, G: rsGenerator(7, 6, 3) },
  { name: 'No redundancy [4,4] over F₂ (k = n)', q: 2, G: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] },
];

export interface CheckRow { readonly key: string; readonly ok: boolean; readonly enforced: boolean; readonly text: string }

/**
 * The combiner's own checks on a decoding, recomputed from the decoded polynomial rather
 * than read from the decoder's status: a locator was found, the result has degree < t,
 * and re-encoding it disagrees with the received shares in at most e places.
 */
export function combinerChecks(c: RsCode, received: readonly bigint[], d: RsDecode): CheckRow[] {
  const f = d.f;
  const agreeOff = f ? received.filter((y, i) => evalAt(c.F, f, c.xs[i]) !== c.F.mod(y)).length : Infinity;
  return [
    { key: 'locator', enforced: true, ok: d.status === 'decoded', text: 'Berlekamp–Welch found an error locator E that divides Q' },
    { key: 'degree', enforced: true, ok: !!f && degree(f) < c.k, text: `The decoded polynomial has degree < t = ${c.k}` },
    { key: 'radius', enforced: true, ok: agreeOff <= d.radius, text: `Re-encoded, it disagrees with at most e = ${d.radius} of the ${received.length} shares` },
  ];
}
