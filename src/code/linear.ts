/**
 * Linear codes over a prime field F_q (F_2 included): a k×n generator matrix G,
 * codewords m·G for every message m in F_q^k, the weight distribution and the
 * minimum distance by full enumeration of all q^k codewords.
 */
export interface LinearCode {
  readonly name: string;
  readonly q: number;
  readonly G: readonly (readonly number[])[];
}

export const dims = (c: LinearCode): { n: number; k: number } => ({ n: c.G[0].length, k: c.G.length });

export const encode = (c: LinearCode, m: readonly number[]): number[] =>
  c.G[0].map((_, j) => m.reduce((acc, mi, i) => (acc + mi * c.G[i][j]) % c.q, 0));

export const weight = (v: readonly number[]): number => v.filter((x) => x !== 0).length;
export const distance = (a: readonly number[], b: readonly number[]): number => a.filter((x, i) => x !== b[i]).length;

/** Every message in F_q^k, in lexicographic order. */
export function* messages(q: number, k: number): Generator<number[]> {
  const m = new Array<number>(k).fill(0);
  for (;;) {
    yield [...m];
    let i = k - 1;
    while (i >= 0 && m[i] === q - 1) m[i--] = 0;
    if (i < 0) return;
    m[i]++;
  }
}

export interface Enumeration {
  readonly codewords: number;
  readonly distribution: Map<number, number>;
  readonly minDistance: number;
  readonly singleton: number;
  readonly mds: boolean;
}

/** Enumerate all q^k codewords. Refuses codes with more than `limit` codewords. */
export function enumerate(c: LinearCode, limit = 200_000): Enumeration {
  const { n, k } = dims(c);
  if (c.q ** k > limit) throw new RangeError(`${c.q}^${k} codewords is more than this page enumerates (${limit})`);
  const distribution = new Map<number, number>();
  let count = 0;
  for (const m of messages(c.q, k)) {
    const w = weight(encode(c, m));
    distribution.set(w, (distribution.get(w) ?? 0) + 1);
    count++;
  }
  const nonzero = [...distribution.keys()].filter((w) => w > 0);
  const minDistance = nonzero.length ? Math.min(...nonzero) : 0;
  return { codewords: count, distribution: new Map([...distribution].sort((a, b) => a[0] - b[0])), minDistance, singleton: n - k + 1, mds: minDistance === n - k + 1 };
}

/** Rank of a matrix over F_q (q prime), to tell a generator matrix from a degenerate one. */
export function rank(rowsIn: readonly (readonly number[])[], q: number): number {
  const M = rowsIn.map((r) => [...r]);
  const inv = (a: number): number => {
    for (let x = 1; x < q; x++) if ((a * x) % q === 1) return x;
    throw new RangeError('no inverse');
  };
  let r = 0;
  for (let c = 0; c < (M[0]?.length ?? 0) && r < M.length; c++) {
    const p = M.findIndex((row, i) => i >= r && row[c] % q !== 0);
    if (p < 0) continue;
    [M[r], M[p]] = [M[p], M[r]];
    const iv = inv(M[r][c]);
    M[r] = M[r].map((x) => (x * iv) % q);
    for (let i = 0; i < M.length; i++) if (i !== r && M[i][c] !== 0) { const f = M[i][c]; M[i] = M[i].map((x, j) => (((x - f * M[r][j]) % q) + q) % q); }
    r++;
  }
  return r;
}
