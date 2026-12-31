/**
 * GF(2^8) with the AES polynomial x^8 + x^4 + x^3 + x + 1 (0x11b), and the MDS
 * test for a diffusion matrix: M is MDS — the code [I | M] has minimum distance
 * n − k + 1, i.e. branch number 5 for a 4×4 matrix — exactly when every square
 * submatrix of M is nonsingular.
 */
export const mul = (a: number, b: number): number => {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) r ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x1b;
    b >>= 1;
  }
  return r;
};
export const inv = (a: number): number => {
  if (a === 0) throw new RangeError('0 has no inverse');
  for (let x = 1; x < 256; x++) if (mul(a, x) === 1) return x;
  throw new RangeError('no inverse');
};

/** Determinant over GF(2^8) by elimination (addition is XOR, so signs vanish). */
export function det(Min: readonly (readonly number[])[]): number {
  const M = Min.map((r) => [...r]);
  const n = M.length;
  let d = 1;
  for (let c = 0; c < n; c++) {
    const p = M.findIndex((r, i) => i >= c && r[c] !== 0);
    if (p < 0) return 0;
    [M[c], M[p]] = [M[p], M[c]];
    d = mul(d, M[c][c]);
    const iv = inv(M[c][c]);
    for (let i = c + 1; i < n; i++) {
      if (M[i][c] === 0) continue;
      const f = mul(M[i][c], iv);
      for (let j = c; j < n; j++) M[i][j] ^= mul(f, M[c][j]);
    }
  }
  return d;
}

const subsets = (n: number, size: number): number[][] => {
  const out: number[][] = [];
  const go = (start: number, acc: number[]): void => {
    if (acc.length === size) { out.push([...acc]); return; }
    for (let i = start; i < n; i++) go(i + 1, [...acc, i]);
  };
  go(0, []);
  return out;
};

export interface Minor { readonly rows: number[]; readonly cols: number[]; readonly det: number }
/** Every square submatrix's determinant: 16 + 36 + 16 + 1 = 69 of them for a 4×4 matrix. */
export function minors(M: readonly (readonly number[])[]): Minor[] {
  const n = M.length;
  const out: Minor[] = [];
  for (let s = 1; s <= n; s++) for (const rows of subsets(n, s)) for (const cols of subsets(n, s)) out.push({ rows, cols, det: det(rows.map((r) => cols.map((c) => M[r][c]))) });
  return out;
}

export const apply = (M: readonly (readonly number[])[], a: readonly number[]): number[] => M.map((row) => row.reduce((acc, m, j) => acc ^ mul(m, a[j]), 0));
const wt = (v: readonly number[]): number => v.filter((x) => x !== 0).length;

/**
 * Search every input of weight 1 or 2 for the smallest wt(a) + wt(M·a). For an
 * MDS 4×4 matrix this is 5; a smaller value comes with its witness input.
 */
export function lowWeightSearch(M: readonly (readonly number[])[]): { best: number; witness: number[]; inputs: number } {
  const n = M.length;
  let best = Infinity;
  let witness: number[] = [];
  let inputs = 0;
  const consider = (a: number[]): void => {
    inputs++;
    const b = wt(a) + wt(apply(M, a));
    if (b < best) { best = b; witness = a; }
  };
  for (let i = 0; i < n; i++) for (let x = 1; x < 256; x++) { const a = new Array<number>(n).fill(0); a[i] = x; consider(a); }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let x = 1; x < 256; x++) for (let y = 1; y < 256; y++) { const a = new Array<number>(n).fill(0); a[i] = x; a[j] = y; consider(a); }
  return { best, witness, inputs };
}

/** AES MixColumns: the circulant matrix with first row 02 03 01 01. */
export const MIXCOLUMNS = [[2, 3, 1, 1], [1, 2, 3, 1], [1, 1, 2, 3], [3, 1, 1, 2]];
