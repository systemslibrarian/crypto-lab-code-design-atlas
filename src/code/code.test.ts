import { describe, expect, it } from 'vitest';
import { enumerate, encode, rank } from './linear';
import { G_HAM, H_HAM, HAMMING, hammingDecode, hammingEncode, syndrome } from './hamming';
import { evalAt, interpolate, mulPoly } from './poly';
import { P61, Fp, solve } from './field';
import { finishDecode, rsCode, rsDecode, rsEncode } from './rs';
import { apply, det, lowWeightSearch, minors, MIXCOLUMNS, mul } from './gf256';
import { bruteForce, decrypt, encrypt, keygen } from './mceliece';
import { CODES, combinerChecks, F1, F2, honestShares, shamirDecode, shamirReceived, SHAMIR_CODE } from './scenarios';
import { seededBytes } from '../testing/seeded';

describe('linear codes', () => {
  it('Hamming [7,4,3]: the brief’s generator rows, G·Hᵀ = 0, weight distribution {0:1, 3:7, 4:7, 7:1}', () => {
    expect(G_HAM.map((r) => r.join(''))).toEqual(['1000110', '0100101', '0010011', '0001111']);
    for (const g of G_HAM) expect(syndrome(g)).toEqual([0, 0, 0]);
    const e = enumerate(HAMMING);
    expect(Object.fromEntries(e.distribution)).toEqual({ 0: 1, 3: 7, 4: 7, 7: 1 });
    expect(e.minDistance).toBe(3);
    expect(e.singleton).toBe(4);
    expect(e.mds).toBe(false);
    expect(rank(H_HAM, 2)).toBe(3);
  });

  it('Hamming corrects every single-bit error in every codeword, and two errors decode to a different codeword', () => {
    for (let x = 0; x < 16; x++) {
      const d = [3, 2, 1, 0].map((s) => (x >> s) & 1);
      const c = hammingEncode(d);
      expect(hammingDecode(c)).toMatchObject({ position: -1, data: d });
      for (let j = 0; j < 7; j++) {
        const r = c.map((b, i) => (i === j ? b ^ 1 : b));
        expect(hammingDecode(r)).toMatchObject({ position: j, corrected: c, data: d });
      }
      const two = c.map((b, i) => (i < 2 ? b ^ 1 : b));
      const out = hammingDecode(two);
      expect(out.corrected).not.toEqual(c);
      expect(syndrome(out.corrected)).toEqual([0, 0, 0]);
    }
  });

  it('minimum distance by enumeration meets the Singleton bound exactly for the Reed–Solomon codes and the k = n code', () => {
    const d = CODES.map((c) => { const e = enumerate(c); return [c.name, e.minDistance, e.singleton, e.mds, e.codewords]; });
    expect(d).toEqual([
      ['Hamming [7,4] over F₂', 3, 4, false, 16],
      ['Repetition [5,1] over F₂', 5, 5, true, 2],
      ['Single parity check [5,4] over F₂', 2, 2, true, 16],
      ['Reed–Solomon [10,2] over F₁₁', 9, 9, true, 121],
      ['Reed–Solomon [6,3] over F₇', 4, 4, true, 343],
      ['No redundancy [4,4] over F₂ (k = n)', 1, 1, true, 16],
    ]);
    // Minimum distance is the minimum weight: check it against all pairwise distances for the RS [10,2] code.
    const rs = CODES[3];
    const words = Array.from({ length: 121 }, (_, i) => encode(rs, [Math.floor(i / 11), i % 11]));
    let min = Infinity;
    for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) min = Math.min(min, words[i].filter((x, t) => x !== words[j][t]).length);
    expect(min).toBe(9);
  });
});

describe('Reed–Solomon and Berlekamp–Welch', () => {
  const F11 = rsCode(11n, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n], 4);

  it('interpolation and linear solving are exact', () => {
    const F = new Fp(P61);
    const xs = [1n, 2n, 3n];
    expect(interpolate(F, xs, xs.map((x) => evalAt(F, F1, x)))).toEqual(F1);
    expect(solve(F, [[1n, 1n], [1n, 1n]], [1n, 2n])).toBeNull();
  });

  it('corrects up to ⌊(n − k)/2⌋ errors and any n − k erasures, at every error pattern of that size tried', () => {
    const f = [3n, 1n, 4n, 1n];
    const c = rsEncode(F11, f);
    expect(rsDecode(F11, c)).toMatchObject({ status: 'decoded', f, errorPositions: [], radius: 3 });
    for (const pos of [[0, 1, 2], [2, 5, 9], [7, 8, 9]]) {
      const r = c.map((y, i) => (pos.includes(i) ? (y + 5n) % 11n : y));
      expect(rsDecode(F11, r)).toMatchObject({ status: 'decoded', f, errorPositions: pos });
    }
    const erased = c.map((y, i) => (i < 6 ? null : y));
    expect(rsDecode(F11, erased)).toMatchObject({ status: 'decoded', f, erasures: [0, 1, 2, 3, 4, 5], radius: 0 });
    // Two erasures and two errors: n′ = 8, radius 2.
    const mixed = c.map((y, i) => (i < 2 ? null : i === 4 || i === 7 ? (y + 1n) % 11n : y));
    expect(rsDecode(F11, mixed)).toMatchObject({ status: 'decoded', f, errorPositions: [4, 7], radius: 2 });
    expect(rsDecode(F11, c.map((y, i) => (i < 7 ? null : y)))).toMatchObject({ status: 'failed', reason: 'only 3 unerased values; at least k = 4 are needed' });
  });

  it('refuses n > p, repeated points and k outside 1…n; k = n is a code with no correcting power', () => {
    expect(() => rsCode(7n, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n], 2)).toThrow('exceeds p = 7');
    expect(() => rsCode(11n, [1n, 12n], 1)).toThrow('distinct');
    expect(() => rsCode(11n, [1n, 2n], 3)).toThrow('k must be an integer between 1 and n');
    const full = rsCode(11n, [1n, 2n, 3n], 3);
    expect(rsDecode(full, [1n, 2n, 3n])).toMatchObject({ status: 'decoded', radius: 0 });
  });
});

describe('review C1 (2026-12-31): the received word must fit the code — each refusal is a named test', () => {
  // F₁₁, points 1…10, k = 4, f = 3 + x + 4x² + x³. Expected values by hand: n = 10; with one explicit
  // erasure n′ = 9 and the radius is ⌊(9 − 4)/2⌋ = 2; with none it is ⌊(10 − 4)/2⌋ = 3.
  const code = rsCode(11n, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n], 4);
  const f = [3n, 1n, 4n, 1n];
  const word = rsEncode(code, f);

  it('refuses a word one symbol short (n − 1) instead of decoding it as a shorter code with a smaller radius', () => {
    expect(() => rsDecode(code, word.slice(0, 9))).toThrow(RangeError);
    expect(() => rsDecode(code, word.slice(0, 9))).toThrow('the received word has 9 symbols; this code has n = 10');
    expect(() => rsDecode(code, [])).toThrow('the received word has 0 symbols; this code has n = 10');
  });

  it('refuses a word one symbol long (n + 1): the extra symbol has no evaluation point', () => {
    expect(() => rsDecode(code, [...word, 5n])).toThrow('the received word has 11 symbols; this code has n = 10');
  });

  it('an explicit null is the way to say a symbol is lost: it is counted as an erasure and shrinks the radius', () => {
    expect(rsDecode(code, word)).toMatchObject({ status: 'decoded', f, erasures: [], radius: 3 });
    expect(rsDecode(code, [...word.slice(0, 9), null])).toMatchObject({ status: 'decoded', f, erasures: [9], radius: 2 });
  });

  it('refuses entries that are not field elements: a JavaScript number, undefined, p itself, −1', () => {
    const at10 = (y: unknown): (bigint | null)[] => [...word.slice(0, 9), y as bigint];
    expect(() => rsDecode(code, at10(3))).toThrow(TypeError);
    expect(() => rsDecode(code, at10(3))).toThrow('symbol 10 is neither a field element nor an erasure (null)');
    expect(() => rsDecode(code, at10(undefined))).toThrow('symbol 10 is neither a field element nor an erasure (null)');
    expect(() => rsDecode(code, at10(11n))).toThrow('symbol 10 is 11, outside F_p = {0, …, 10}');
    expect(() => rsDecode(code, at10(-1n))).toThrow('symbol 10 is -1, outside F_p = {0, …, 10}');
  });

  it('finishDecode applies the same refusal: a short word never reaches the re-encoding check', () => {
    expect(() => finishDecode(code, word.slice(0, 9), [0n], [1n], 0)).toThrow('the received word has 9 symbols; this code has n = 10');
  });

  it('refuses a non-integer k: 2.5, NaN and Infinity are not dimensions', () => {
    for (const k of [2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => rsCode(11n, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n], k)).toThrow('k must be an integer between 1 and n = 10');
    }
  });
});

describe('invariant 3: the re-encoding check', () => {
  const F = SHAMIR_CODE.F;
  const locator = (...roots: bigint[]) => roots.reduce((E, r) => mulPoly(F, E, [F.neg(r), 1n]), [1n]);
  it('rejects a corrupted locator inside the radius: Q = f₂·(x − 1)(x − 2) divides cleanly but f₂ disagrees with fixture C in 5 places', () => {
    const received = shamirReceived('two-bad');
    const E = locator(1n, 2n);
    const bad = finishDecode(SHAMIR_CODE, received, mulPoly(F, F2, E), E, 2);
    expect(bad).toMatchObject({ status: 'failed', reason: 'the decoded word differs from the received one in 5 places, more than 2' });
    const good = finishDecode(SHAMIR_CODE, received, mulPoly(F, F1, E), E, 2);
    expect(good).toMatchObject({ status: 'decoded', f: F1, errorPositions: [0, 1] });
  });
  it('cannot catch a miscorrection beyond the radius: on fixture C2, f₂ passes it, because f₂ is a valid codeword', () => {
    const received = shamirReceived('three-bad');
    const E = locator(4n, 5n);
    expect(finishDecode(SHAMIR_CODE, received, mulPoly(F, F2, E), E, 2)).toMatchObject({ status: 'decoded', f: F2, errorPositions: [3, 4] });
    const rows = combinerChecks(SHAMIR_CODE, received, shamirDecode('three-bad'));
    expect(rows.map((r) => [r.key, r.ok, r.enforced])).toEqual([['locator', true, true], ['degree', true, true], ['radius', true, true]]);
  });
  it('the Reed–Solomon exhibit’s configurations beyond the radius: F₁₁, k = 6, errors at symbols 2, 3, 5 miscorrect; at 1, 2, 3 decoding refuses', () => {
    const code = rsCode(11n, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n], 6);
    const f = [3n, 1n, 4n, 1n, 5n, 9n];
    const sent = rsEncode(code, f);
    const hit = (pos: number[]) => sent.map((y, i) => (pos.includes(i + 1) ? (y + BigInt(i + 1)) % 11n : y));
    const mis = rsDecode(code, hit([2, 3, 5]));
    expect(mis.status).toBe('decoded');
    expect(mis.f).not.toEqual(f);
    expect(mis.errorPositions.length).toBeLessThanOrEqual(2);
    expect(rsDecode(code, hit([1, 2, 3])).status).toBe('failed');
  });
});

describe('the radius counts only the symbols that arrived', () => {
  it('erasures shrink the radius: F₁₁, k = 4, symbols 9 and 10 erased and 1–3 wrong; the decoder returns the one polynomial within 2 of the 8 symbols that arrived, found here by brute force', () => {
    const code = rsCode(11n, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n], 4);
    const f = [3n, 1n, 4n, 1n];
    const received = rsEncode(code, f).map((y, i) => (i >= 8 ? null : i < 3 ? (y + BigInt(i + 1)) % 11n : y));
    const near: bigint[][] = [];
    for (let a0 = 0n; a0 < 11n; a0++) for (let a1 = 0n; a1 < 11n; a1++) for (let a2 = 0n; a2 < 11n; a2++) for (let a3 = 0n; a3 < 11n; a3++) {
      const g = [a0, a1, a2, a3];
      const off = received.filter((y, i) => y !== null && g.reduceRight((acc, c) => (acc * BigInt(i + 1) + c) % 11n, 0n) !== y).length;
      if (off <= 2) near.push(g);
    }
    expect(near).toHaveLength(1);
    expect(near[0]).not.toEqual(f);
    const d = rsDecode(code, received);
    expect(d).toMatchObject({ status: 'decoded', radius: 2, erasures: [8, 9] });
    const padded = [...d.f!, 0n, 0n, 0n, 0n].slice(0, 4);
    expect(padded).toEqual(near[0]);
  });
});

describe('Shamir as Reed–Solomon (McEliece–Sarwate)', () => {
  it('C: two wrong shares are located and corrected; the secret is 1234', () => {
    expect(honestShares().slice(0, 3)).toEqual([1246n, 1272n, 1312n]);
    const d = shamirDecode('two-bad');
    expect(d).toMatchObject({ status: 'decoded', errorPositions: [0, 1], radius: 2 });
    expect(d.f).toEqual(F1);
    expect(evalAt(SHAMIR_CODE.F, d.f!, 0n)).toBe(1234n);
  });

  it('C2: three shares from f₂ decode — consistently — to f₂ and the secret 1276, naming the honest shares 4 and 5 as errors', () => {
    expect(F2).toEqual([1276n, P61 - 8n, 8n]);
    const r = shamirReceived('three-bad');
    const agreeF2 = r.filter((y, i) => y === evalAt(SHAMIR_CODE.F, F2, SHAMIR_CODE.xs[i])).length;
    const agreeF1 = r.filter((y, i) => y === evalAt(SHAMIR_CODE.F, F1, SHAMIR_CODE.xs[i])).length;
    expect([agreeF2, agreeF1]).toEqual([5, 4]);
    const d = shamirDecode('three-bad');
    expect(d).toMatchObject({ status: 'decoded', errorPositions: [3, 4] });
    expect(d.f).toEqual(F2);
    expect(evalAt(SHAMIR_CODE.F, d.f!, 0n)).toBe(1276n);
  });
});

describe('codes inside cryptography', () => {
  it('GF(2^8): the FIPS-197 product 57·83 = c1, and MixColumns maps db 13 53 45 to 8e 4d a1 bc', () => {
    expect(mul(0x57, 0x83)).toBe(0xc1);
    expect(apply(MIXCOLUMNS, [0xdb, 0x13, 0x53, 0x45])).toEqual([0x8e, 0x4d, 0xa1, 0xbc]);
  });

  it('MixColumns is MDS: all 69 square submatrices are nonsingular and no input of weight ≤ 2 gives a branch below 5', () => {
    const ms = minors(MIXCOLUMNS);
    expect(ms).toHaveLength(69);
    expect(ms.every((m) => m.det !== 0)).toBe(true);
    expect(lowWeightSearch(MIXCOLUMNS)).toMatchObject({ best: 5, inputs: 4 * 255 + 6 * 255 * 255 });
    const weak = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]];
    expect(det(weak)).toBe(0);
    expect(lowWeightSearch(weak).best).toBe(2);
  });

  it('toy McEliece: the owner decrypts every message and error position; an attacker with the public matrix alone needs at most 16 tries', () => {
    const k = keygen(seededBytes(7));
    for (let x = 0; x < 16; x++) {
      const m = [3, 2, 1, 0].map((s) => (x >> s) & 1);
      for (let j = 0; j < 7; j++) {
        const c = encrypt(k, m, j);
        expect(decrypt(k, c)).toEqual(m);
        const b = bruteForce(k.Gpub, c);
        expect(b.m).toEqual(m);
        expect(b.tries).toBeLessThanOrEqual(16);
      }
    }
  });
});
