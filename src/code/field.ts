/**
 * Exact arithmetic in a prime field F_p, on bigint. Every value is reduced to
 * 0 ≤ x < p; nothing in the lab is floating point.
 */
export class Fp {
  constructor(readonly p: bigint) {
    if (p < 2n) throw new RangeError('p must be a prime ≥ 2');
  }
  mod(a: bigint): bigint {
    const r = a % this.p;
    return r < 0n ? r + this.p : r;
  }
  add(a: bigint, b: bigint): bigint { return this.mod(a + b); }
  sub(a: bigint, b: bigint): bigint { return this.mod(a - b); }
  mul(a: bigint, b: bigint): bigint { return this.mod(a * b); }
  neg(a: bigint): bigint { return this.mod(-a); }
  inv(a: bigint): bigint {
    let [r0, r1, s0, s1] = [this.mod(a), this.p, 1n, 0n];
    if (r0 === 0n) throw new RangeError('0 has no inverse');
    while (r1 !== 0n) {
      const q = r0 / r1;
      [r0, r1] = [r1, r0 - q * r1];
      [s0, s1] = [s1, s0 - q * s1];
    }
    return this.mod(s0);
  }
  div(a: bigint, b: bigint): bigint { return this.mul(a, this.inv(b)); }
}

/** The Mersenne prime 2^61 − 1, the field of the Shamir exhibit. */
export const P61 = (1n << 61n) - 1n;

/**
 * Solve A·x = b over F_p by Gauss–Jordan elimination. Returns one solution
 * (free variables set to 0) or null when the system is inconsistent.
 */
export function solve(F: Fp, A: bigint[][], b: bigint[]): bigint[] | null {
  const rows = A.length;
  const cols = A[0]?.length ?? 0;
  const M = A.map((r, i) => [...r.map((x) => F.mod(x)), F.mod(b[i])]);
  const pivots: number[] = [];
  let row = 0;
  for (let c = 0; c < cols && row < rows; c++) {
    const pr = M.findIndex((r, i) => i >= row && r[c] !== 0n);
    if (pr < 0) continue;
    [M[row], M[pr]] = [M[pr], M[row]];
    const iv = F.inv(M[row][c]);
    M[row] = M[row].map((x) => F.mul(x, iv));
    for (let i = 0; i < rows; i++) {
      if (i === row || M[i][c] === 0n) continue;
      const f = M[i][c];
      M[i] = M[i].map((x, j) => F.sub(x, F.mul(f, M[row][j])));
    }
    pivots.push(c);
    row++;
  }
  for (let i = row; i < rows; i++) if (M[i][cols] !== 0n) return null;
  const x = new Array<bigint>(cols).fill(0n);
  pivots.forEach((c, i) => (x[c] = M[i][cols]));
  return x;
}
