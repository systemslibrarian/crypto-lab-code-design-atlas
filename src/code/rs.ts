/**
 * Reed–Solomon codes over F_p: a message is a polynomial f of degree < k, its
 * codeword the values f(x_1), …, f(x_n) at n distinct evaluation points (so
 * n ≤ p). The code is [n, k, n − k + 1]: MDS.
 *
 * Decoding with erasures and errors: drop the erased positions, leaving n′
 * values; Berlekamp–Welch then corrects up to e = ⌊(n′ − k)/2⌋ errors by
 * solving Q(x_i) = y_i·E(x_i) with E monic of degree e and deg Q ≤ e + k − 1,
 * and taking f = Q / E. The result is re-encoded and checked against the
 * received word: it must disagree in at most e places.
 */
import { Fp, solve } from './field';
import { degree, divmod, evalAt, interpolate, trim, type Poly } from './poly';

export interface RsCode {
  readonly F: Fp;
  readonly xs: readonly bigint[];
  readonly k: number;
}

export function rsCode(p: bigint, xs: readonly bigint[], k: number): RsCode {
  const F = new Fp(p);
  if (xs.length > Number(p) && p < 1_000_000n) throw new RangeError(`n = ${xs.length} exceeds p = ${p}: a Reed–Solomon code needs n distinct points of F_p`);
  if (new Set(xs.map((x) => F.mod(x))).size !== xs.length) throw new RangeError('evaluation points must be distinct in F_p');
  if (!Number.isInteger(k) || k < 1 || k > xs.length) throw new RangeError(`k must be an integer between 1 and n = ${xs.length}`);
  return { F, xs: xs.map((x) => F.mod(x)), k };
}

export const rsEncode = (c: RsCode, f: Poly): bigint[] => {
  if (degree(f) >= c.k) throw new RangeError(`the message polynomial must have degree < k = ${c.k}`);
  return c.xs.map((x) => evalAt(c.F, f, x));
};

export type DecodeStatus = 'decoded' | 'failed';
export interface RsDecode {
  readonly status: DecodeStatus;
  readonly f?: Poly;
  /** Positions (indices into xs) where the decoded codeword disagrees with what was received. */
  readonly errorPositions: number[];
  readonly erasures: number[];
  /** The error budget: ⌊(n′ − k)/2⌋ with n′ the unerased positions. */
  readonly radius: number;
  readonly reason?: string;
}

/**
 * A received word must have exactly one entry per evaluation point: a field
 * element 0 ≤ y < p, or null for an erasure. A shorter word is NOT read as
 * trailing erasures — that would silently decode a shortened code with a
 * smaller radius — and a longer one has symbols with no evaluation point.
 * Both are refused, as is any entry that is neither a field element nor null.
 */
export function checkReceived(c: RsCode, received: readonly (bigint | null)[]): void {
  if (!Array.isArray(received) || received.length !== c.xs.length) {
    throw new RangeError(`the received word has ${Array.isArray(received) ? received.length : 'no'} symbols; this code has n = ${c.xs.length}. Mark a lost symbol as an erasure (null) rather than dropping it`);
  }
  received.forEach((y, i) => {
    if (y === null) return;
    if (typeof y !== 'bigint') throw new TypeError(`symbol ${i + 1} is neither a field element nor an erasure (null)`);
    if (y < 0n || y >= c.F.p) throw new RangeError(`symbol ${i + 1} is ${y}, outside F_p = {0, …, ${c.F.p - 1n}}`);
  });
}

/** Decode a received word; null marks an erasure. */
export function rsDecode(c: RsCode, received: readonly (bigint | null)[]): RsDecode {
  checkReceived(c, received);
  const { F, k } = c;
  const erasures = received.flatMap((y, i) => (y === null ? [i] : []));
  const idx = received.flatMap((y, i) => (y === null ? [] : [i]));
  const xs = idx.map((i) => c.xs[i]);
  const ys = idx.map((i) => F.mod(received[i]!));
  const nPrime = idx.length;
  const radius = Math.max(0, Math.floor((nPrime - k) / 2));
  if (nPrime < k) return { status: 'failed', errorPositions: [], erasures, radius: 0, reason: `only ${nPrime} unerased values; at least k = ${k} are needed` };
  const e = radius;
  // Unknowns: q_0 … q_{e+k−1}, then E's lower coefficients e_0 … e_{e−1}; E is monic of degree e.
  const A: bigint[][] = [];
  const b: bigint[] = [];
  for (let i = 0; i < nPrime; i++) {
    const row: bigint[] = [];
    let pw = 1n;
    for (let j = 0; j < e + k; j++) { row.push(pw); pw = F.mul(pw, xs[i]); }
    pw = 1n;
    for (let j = 0; j < e; j++) { row.push(F.neg(F.mul(ys[i], pw))); pw = F.mul(pw, xs[i]); }
    A.push(row);
    b.push(F.mul(ys[i], pw)); // y_i · x_i^e
  }
  const sol = solve(F, A, b);
  if (!sol) return { status: 'failed', errorPositions: [], erasures, radius, reason: 'no error-locator polynomial fits: more errors than the decoder can correct' };
  const Q = trim(sol.slice(0, e + k));
  const E = [...sol.slice(e + k), 1n];
  return finishDecode(c, received, Q, E, e);
}

/**
 * The last step of Berlekamp–Welch, given a candidate (Q, E): f = Q / E must leave no
 * remainder and have degree < k, and — invariant 3 — re-encoding f must disagree with the
 * received word in at most e unerased places. Inside the radius the check never fires on a
 * genuine solution; it is what stops a corrupted locator from passing a wrong f. It cannot
 * catch a miscorrection beyond the radius, where the wrong f is itself a valid codeword.
 */
export function finishDecode(c: RsCode, received: readonly (bigint | null)[], Q: Poly, E: Poly, e: number): RsDecode {
  checkReceived(c, received);
  const { F, k } = c;
  const erasures = received.flatMap((y, i) => (y === null ? [i] : []));
  const idx = received.flatMap((y, i) => (y === null ? [] : [i]));
  const radius = Math.max(0, Math.floor((idx.length - k) / 2));
  const { q: f, r } = divmod(F, Q, E);
  if (degree(r) >= 0) return { status: 'failed', errorPositions: [], erasures, radius, reason: 'the error locator does not divide Q: more errors than the decoder can correct' };
  if (degree(f) >= k) return { status: 'failed', errorPositions: [], erasures, radius, reason: `the quotient has degree ${degree(f)} ≥ k` };
  // Re-encode and compare: a genuine decoding disagrees with the received word in at most e places.
  const errorPositions = idx.filter((i) => evalAt(F, f, c.xs[i]) !== F.mod(received[i]!));
  if (errorPositions.length > e) return { status: 'failed', errorPositions: [], erasures, radius, reason: `the decoded word differs from the received one in ${errorPositions.length} places, more than ${e}` };
  return { status: 'decoded', f: trim(f), errorPositions, erasures, radius };
}

/** Erasure-only decoding: interpolate any k unerased values. */
export const fromAnyK = (c: RsCode, positions: readonly number[], values: readonly bigint[]): Poly => interpolate(c.F, positions.map((i) => c.xs[i]), values);
