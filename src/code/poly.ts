/** Polynomials over F_p as coefficient arrays, lowest degree first. */
import type { Fp } from './field';

export type Poly = bigint[];

export const trim = (a: Poly): Poly => {
  const r = [...a];
  while (r.length > 1 && r[r.length - 1] === 0n) r.pop();
  return r.length ? r : [0n];
};
export const degree = (a: Poly): number => {
  const t = trim(a);
  return t.length === 1 && t[0] === 0n ? -1 : t.length - 1;
};
export const evalAt = (F: Fp, a: Poly, x: bigint): bigint => a.reduceRight((acc, c) => F.add(F.mul(acc, x), c), 0n);

export function mulPoly(F: Fp, a: Poly, b: Poly): Poly {
  const out = new Array<bigint>(a.length + b.length - 1).fill(0n);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = F.add(out[i + j], F.mul(x, y)))));
  return trim(out);
}
export function addPoly(F: Fp, a: Poly, b: Poly): Poly {
  const n = Math.max(a.length, b.length);
  return trim(Array.from({ length: n }, (_, i) => F.add(a[i] ?? 0n, b[i] ?? 0n)));
}

/** Polynomial long division: a = q·b + r. */
export function divmod(F: Fp, a: Poly, b: Poly): { q: Poly; r: Poly } {
  const db = degree(b);
  if (db < 0) throw new RangeError('division by the zero polynomial');
  let r = trim(a).map((x) => F.mod(x));
  const q = new Array<bigint>(Math.max(1, r.length - db)).fill(0n);
  const lead = F.inv(b[db]);
  while (degree(r) >= db) {
    const dr = degree(r);
    const c = F.mul(r[dr], lead);
    q[dr - db] = c;
    for (let i = 0; i <= db; i++) r[dr - db + i] = F.sub(r[dr - db + i], F.mul(c, b[i]));
    r = trim(r);
  }
  return { q: trim(q), r };
}

/** The unique polynomial of degree < points.length through the points (Lagrange). */
export function interpolate(F: Fp, xs: readonly bigint[], ys: readonly bigint[]): Poly {
  let out: Poly = [0n];
  xs.forEach((xi, i) => {
    let basis: Poly = [1n];
    let denom = 1n;
    xs.forEach((xj, j) => {
      if (j === i) return;
      basis = mulPoly(F, basis, [F.neg(xj), 1n]);
      denom = F.mul(denom, F.sub(xi, xj));
    });
    const scale = F.div(ys[i], denom);
    out = addPoly(F, out, basis.map((c) => F.mul(c, scale)));
  });
  return trim(out);
}
