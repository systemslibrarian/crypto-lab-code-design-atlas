/**
 * A toy McEliece over the Hamming [7,4] code: the public generator is
 * G′ = S·G·P for a secret invertible S and permutation P. Encryption adds one
 * bit error; the owner undoes P, corrects the error with the Hamming decoder
 * and undoes S. Real McEliece hides a binary Goppa code with n in the
 * thousands; this toy hides a code an attacker breaks by trying all 16
 * messages, and the page says so.
 */
import { G_HAM, hammingDecode } from './hamming';

export type Bits = number[];
export type Matrix = number[][];

const mulMat = (A: Matrix, B: Matrix): Matrix => A.map((row) => B[0].map((_, j) => row.reduce((acc, a, k) => acc ^ (a & B[k][j]), 0)));
export const vecMat = (v: Bits, M: Matrix): Bits => M[0].map((_, j) => v.reduce((acc, a, k) => acc ^ (a & M[k][j]), 0));

/** Inverse over F_2 by Gauss–Jordan; null if singular. */
export function invert(M: Matrix): Matrix | null {
  const n = M.length;
  const A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    const p = A.findIndex((r, i) => i >= c && r[c] === 1);
    if (p < 0) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let i = 0; i < n; i++) if (i !== c && A[i][c] === 1) A[i] = A[i].map((x, j) => x ^ A[c][j]);
  }
  return A.map((r) => r.slice(n));
}

export interface Keys { readonly S: Matrix; readonly perm: number[]; readonly Gpub: Matrix }

/** Keys from a random source: S drawn until invertible, P a Fisher–Yates shuffle. */
// [extension] point: a binary Goppa code in place of Hamming [7,4] — named on the page as not built here.
export function keygen(random: (n: number) => Uint8Array): Keys {
  let S: Matrix;
  do S = [0, 1, 2, 3].map(() => [...random(4)].map((b) => b & 1)); while (!invert(S));
  const perm = [0, 1, 2, 3, 4, 5, 6];
  for (let i = 6; i > 0; i--) { const j = random(1)[0] % (i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const P = perm.map((to) => [0, 1, 2, 3, 4, 5, 6].map((j) => (j === to ? 1 : 0)));
  return { S, perm, Gpub: mulMat(mulMat(S, G_HAM), P) };
}

export const encrypt = (k: Keys, m: Bits, errorAt: number): Bits => vecMat(m, k.Gpub).map((b, j) => (j === errorAt ? b ^ 1 : b));

export function decrypt(k: Keys, c: Bits): Bits {
  // Undo the permutation: position perm[i] of c came from position i.
  const unpermuted = [0, 1, 2, 3, 4, 5, 6].map((i) => c[k.perm[i]]);
  const mS = hammingDecode(unpermuted).data;
  return vecMat(mS, invert(k.S)!);
}

/** The attacker with only G′: try all 16 messages and keep the one within distance 1. */
export function bruteForce(Gpub: Matrix, c: Bits): { m: Bits; tries: number } {
  for (let x = 0; x < 16; x++) {
    const m = [3, 2, 1, 0].map((s) => (x >> s) & 1);
    const d = vecMat(m, Gpub).filter((b, j) => b !== c[j]).length;
    if (d <= 1) return { m, tries: x + 1 };
  }
  throw new Error('no message within distance 1');
}
