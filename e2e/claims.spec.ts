import { expect, test, type Page } from '@playwright/test';
import { boot } from './gate';

/**
 * The claims suite (§4.1b): what the page SAYS, re-derived here by separate code.
 * Every exhibit publishes its evidence as JSON. This file re-encodes with the
 * brief's own generator rows, enumerates codes itself, searches every polynomial
 * where the page says decoding must fail, redoes Shamir's arithmetic over
 * 2^61 − 1 with BigInt, and recomputes GF(2^8) products and determinants.
 */
async function raw<T>(page: Page, id: string): Promise<T> {
  return JSON.parse((await page.locator(`#${id} pre`).textContent()) ?? 'null') as T;
}
async function openTab(page: Page, name: RegExp): Promise<void> {
  await page.getByRole('tab', { name }).click();
  await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
}

// The brief's Hamming generator rows (acceptance check A), written out here.
const G = ['1000110', '0100101', '0010011', '0001111'].map((r) => [...r].map(Number));
const enc2 = (m: number[]): number[] => G[0].map((_, j) => m.reduce((a, b, i) => a ^ (b & G[i][j]), 0));
const allMsgs = (q: number, k: number): number[][] => {
  const out: number[][] = [[]];
  for (let i = 0; i < k; i++) out.splice(0, out.length, ...out.flatMap((m) => Array.from({ length: q }, (_, x) => [...m, x])));
  return out;
};
const hd = (a: readonly number[], b: readonly number[]): number => a.filter((x, i) => x !== b[i]).length;
const evalPoly = (f: readonly bigint[], x: bigint, p: bigint): bigint => f.reduceRight((acc, c) => (acc * x + c) % p, 0n);

// GF(2^8) with the AES polynomial, by shift-and-add.
const gmul = (a: number, b: number): number => {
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
const gdet = (M: number[][]): number => {
  if (M.length === 1) return M[0][0];
  // Laplace expansion along the first row; in characteristic 2, minus is plus.
  return M[0].reduce((acc, a, j) => acc ^ gmul(a, gdet(M.slice(1).map((r) => r.filter((_, c) => c !== j)))), 0);
};
const subsets = (n: number, k: number): number[][] => (k === 0 ? [[]] : n < k ? [] : [...subsets(n - 1, k), ...subsets(n - 1, k - 1).map((s) => [...s, n - 1])]);

test.describe('displayed claims', () => {
  test('why codes: majority vote re-derived; a second flip in one group outvotes the truth', async ({ page }) => {
    await boot(page, 'dark');
    type Data = { sent: number[]; flips: number[]; repetitionReceived: number[]; repetitionDecoded: number[]; plainReceived: number[] };
    for (const extra of [false, true]) {
      if (extra) await page.locator('#why-flip-12').check();
      const d = await raw<Data>(page, 'why-raw');
      expect(d.sent).toEqual([0, 1, 0, 0, 0, 0, 1, 1]); // 'C' = 0x43
      const rx = d.sent.flatMap((b) => [b, b, b]).map((b, j) => (d.flips.includes(j + 1) ? b ^ 1 : b));
      expect(d.repetitionReceived).toEqual(rx);
      const vote = d.sent.map((_, i) => Number(rx[3 * i] + rx[3 * i + 1] + rx[3 * i + 2] >= 2));
      expect(d.repetitionDecoded).toEqual(vote);
      expect(vote.join('') === d.sent.join('')).toBe(!extra);
      await expect(page.locator(`#why-rep[data-ok="${!extra}"]`)).toHaveCount(1);
    }
  });

  test('Hamming: the codeword matches the brief’s generator rows; one flip is the nearest codeword, two flips land on a wrong one', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Hamming \[7,4,3\]/);
    type Data = { data: number[]; codeword: number[]; received: number[]; corrected: number[]; position: number };
    const words = allMsgs(2, 4).map(enc2);
    const nearest = (r: number[]): number[] => words.reduce((best, w) => (hd(w, r) < hd(best, r) ? w : best));
    for (const [flips, verdict] of [[[3], 'corrected'], [[3, 6], 'miscorrected']] as const) {
      if (flips.length === 2) await page.locator('#hm-flip-6').check();
      await expect(page.locator(`#hm-out .verdict[data-verdict="${verdict}"]`)).toBeVisible();
      const d = await raw<Data>(page, 'hm-raw');
      expect(d.codeword).toEqual(enc2(d.data));
      expect(d.received).toEqual(d.codeword.map((b, j) => (flips.includes(j + 1 as never) ? b ^ 1 : b)));
      expect(d.corrected).toEqual(nearest(d.received));
      expect(hd(d.corrected, d.codeword) === 0).toBe(verdict === 'corrected');
    }
  });

  test('minimum distance: every listed code enumerated here; the brief’s distributions and the Singleton verdicts agree', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Minimum distance/);
    type Data = { q: number; n: number; k: number; G: number[][]; codewords: number; distribution: Record<string, number>; minDistance: number; singleton: number; mds: boolean; rate: string; budget: number; maxErrors: number };
    const count = await page.locator('#md-code option').count();
    expect(count).toBe(6);
    for (let i = 0; i < count; i++) {
      await page.locator('#md-code').selectOption(String(i));
      const d = await raw<Data>(page, 'md-raw');
      const dist: Record<string, number> = {};
      for (const m of allMsgs(d.q, d.k)) {
        const w = d.G[0].map((_, j) => m.reduce((a, x, r) => (a + x * d.G[r][j]) % d.q, 0)).filter((x) => x !== 0).length;
        dist[w] = (dist[w] ?? 0) + 1;
      }
      const dmin = Math.min(...Object.keys(dist).map(Number).filter((w) => w > 0));
      expect(d.distribution).toEqual(dist);
      expect(d.minDistance).toBe(dmin);
      expect(d.singleton).toBe(d.n - d.k + 1);
      await expect(page.locator(`#md-out .verdict[data-verdict="${dmin === d.n - d.k + 1 ? 'mds' : 'below'}"]`)).toBeVisible();
      // Review C3: the rate/distance/correction legend, re-derived from this enumeration.
      expect([d.rate, d.budget, d.maxErrors]).toEqual([`${d.k}/${d.n}`, dmin - 1, Math.floor((dmin - 1) / 2)]);
      const power = page.locator('#md-out [data-field="power"]');
      await expect(power).toContainText(`2e + s ≤ d − 1 = ${dmin - 1}`);
      await expect(power).toContainText(dmin - 1 === d.n - d.k ? '(= n − k, since the code is MDS)' : `n − k = ${d.n - d.k} would promise more`);
      await expect(page.locator('#md-out [data-field="rate"]')).toContainText(`${d.k}/${d.n}`);
      if (i === 0) expect(dist).toEqual({ 0: 1, 3: 7, 4: 7, 7: 1 }); // acceptance check A
      if (i === 3) expect([d.q, d.n, d.k, dmin]).toEqual([11, 10, 2, 9]); // acceptance check B
    }
  });

  test('Reed–Solomon: decoded, miscorrected and refused, each checked by brute force over every polynomial of degree < k', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Reed–Solomon/);
    type Data = { p: string; n: number; k: number; message: string[]; sent: string[]; received: (string | null)[]; status: string; decoded: string[] | null; radius: number };
    const p = 11n;
    const xs = Array.from({ length: 10 }, (_, i) => BigInt(i + 1));
    const check = async (verdict: string): Promise<void> => {
      await expect(page.locator(`#rs-out .verdict[data-verdict="${verdict}"]`)).toBeVisible();
      const d = await raw<Data>(page, 'rs-raw');
      const f = d.message.map(BigInt);
      expect(d.sent.map(BigInt)).toEqual(xs.map((x) => evalPoly(f, x, p)));
      const known = d.received.flatMap((y, i) => (y === null ? [] : [[xs[i], BigInt(y)] as const]));
      const off = (g: readonly bigint[]): number => known.filter(([x, y]) => evalPoly(g, x, p) !== y).length;
      const radius = Math.floor((known.length - d.k) / 2);
      expect(d.radius).toBe(radius);
      // Every polynomial of degree < k within the radius of what arrived.
      const close: bigint[][] = [];
      const g = new Array<bigint>(d.k).fill(0n);
      for (;;) {
        if (off(g) <= radius) close.push([...g]);
        let i = 0;
        while (i < d.k && g[i] === 10n) g[i++] = 0n;
        if (i === d.k) break;
        g[i] += 1n;
      }
      expect(close.length).toBeLessThanOrEqual(1); // unique decoding
      if (verdict === 'refused') {
        expect(d.status).toBe('failed');
        expect(close).toHaveLength(0);
      } else {
        expect(d.status).toBe('decoded');
        expect(close).toHaveLength(1);
        const h = [...close[0]];
        while (h.length && h[h.length - 1] === 0n) h.pop();
        expect(d.decoded!.map(BigInt)).toEqual(h);
        expect(h.join() === f.join()).toBe(verdict === 'decoded');
      }
    };
    await check('decoded');
    await page.locator('#rs-k').selectOption('6');
    await page.locator('#rs-fate-7').selectOption('ok');
    await page.locator('#rs-fate-3').selectOption('error');
    await page.locator('#rs-fate-5').selectOption('error');
    await check('miscorrected');
    await page.locator('#rs-fate-5').selectOption('ok');
    await page.locator('#rs-fate-1').selectOption('error');
    await check('refused');
  });

  test('codes in cryptography: G′ = S·G·P from the brief’s G, the toy decrypts; MixColumns has 69 invertible minors, the all-ones matrix branch number 2', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Codes in cryptography/);
    type Mc = { S: number[][]; perm: number[]; Gpub: number[][]; message: number[]; errorAt: number; ciphertext: number[]; owner: number[] };
    const mc = await raw<Mc>(page, 'mc-raw');
    const SG = mc.S.map((row) => G[0].map((_, j) => row.reduce((a, s, r) => a ^ (s & G[r][j]), 0)));
    for (let i = 0; i < 7; i++) for (let r = 0; r < 4; r++) expect(mc.Gpub[r][mc.perm[i] - 1]).toBe(SG[r][i]);
    const c = mc.Gpub[0].map((_, j) => mc.message.reduce((a, m, r) => a ^ (m & mc.Gpub[r][j]), 0) ^ (j === mc.errorAt - 1 ? 1 : 0));
    expect(mc.ciphertext).toEqual(c);
    expect(mc.owner).toEqual(mc.message);

    await page.locator('#mds-run').click();
    await expect(page.locator('#mds-table tr[data-matrix="weak"][data-branch]:not([data-branch=""])')).toHaveCount(1, { timeout: 60_000 });
    type Mds = { matrix: string; M: number[][]; minors: number; singular: number; branch: number; witness: number[] }[];
    const rows = await raw<Mds>(page, 'mds-raw');
    expect(gmul(0x57, 0x83)).toBe(0xc1); // FIPS 197 §4.2
    for (const r of rows) {
      let total = 0;
      let singular = 0;
      for (let k = 1; k <= 4; k++) for (const rs of subsets(4, k)) for (const cs of subsets(4, k)) {
        total++;
        if (gdet(rs.map((i) => cs.map((j) => r.M[i][j]))) === 0) singular++;
      }
      expect([r.minors, r.singular]).toEqual([total, singular]);
      const out = r.M.map((row) => row.reduce((a, m, j) => a ^ gmul(m, r.witness[j]), 0));
      expect(r.witness.filter(Boolean).length + out.filter(Boolean).length).toBe(r.branch);
    }
    expect(rows.map((r) => [r.matrix, r.minors, r.singular, r.branch])).toEqual([['mixcolumns', 69, 0, 5], ['weak', 69, 53, 2]]); // all-ones: every 2×2, 3×3 and the 4×4 minor vanish — 36 + 16 + 1
  });

  test('curriculum legend (review C3): rate, distance and correction re-derived; guided links to the labs where each code reappears', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Codes in cryptography/);
    type Row = { id: string; n: number | string; k: number | string; d: number | string; rate: string; corrects: string; labs: [string, string][]; caution: string };
    const rows = await raw<Row[]>(page, 'legend-raw');
    expect(rows.map((r) => r.id)).toEqual(['hamming', 'shamir', 'storage', 'mixcolumns']);
    // d, by routes independent of the page: Hamming by enumerating the brief's 16 codewords; Reed–Solomon
    // [7, 3] by the Singleton bound it meets; [I | MixColumns] by every one of its 69 minors being nonzero.
    const hamD = Math.min(...allMsgs(2, 4).map(enc2).map((c) => c.filter(Boolean).length).filter((w) => w > 0));
    const MC = [[2, 3, 1, 1], [1, 2, 3, 1], [1, 1, 2, 3], [3, 1, 1, 2]];
    let mcSingular = 0;
    for (let k = 1; k <= 4; k++) for (const rs of subsets(4, k)) for (const cs of subsets(4, k)) if (gdet(rs.map((i) => cs.map((j) => MC[i][j]))) === 0) mcSingular++;
    const expected: Record<string, [number, number, number]> = { hamming: [7, 4, hamD], shamir: [7, 3, 7 - 3 + 1], mixcolumns: [8, 4, mcSingular === 0 ? 8 - 4 + 1 : -1] };
    for (const r of rows) {
      const row = page.locator(`#legend-table tr[data-row="${r.id}"]`);
      await expect(row).toBeVisible();
      if (r.id === 'storage') {
        expect([r.n, r.k, r.d, r.rate]).toEqual(['2k', 'k', 'k + 1', '1/2']);
        expect(r.corrects).toContain('any k erasures');
      } else {
        const [n, k, dd] = expected[r.id];
        expect([r.n, r.k, r.d]).toEqual([n, k, dd]);
        expect(r.rate).toBe(`${k}/${n}`);
        const e = Math.floor((dd - 1) / 2);
        expect(r.corrects).toBe(`${e} error${e === 1 ? '' : 's'} or ${dd - 1} erasure${dd === 2 ? '' : 's'} (2e + s ≤ ${dd - 1})`);
        await expect(row).toContainText(`[${n}, ${k}, ${dd}]`);
      }
      for (const [id, title] of r.labs) {
        const a = row.locator(`a[data-lab="${id}"]`);
        await expect(a).toHaveText(title);
        await expect(a).toHaveAttribute('href', `https://systemslibrarian.github.io/crypto-lab-${id}/`);
      }
    }
    expect(rows.flatMap((r) => r.labs.map(([id]) => id)).sort()).toEqual(['aes-anatomy', 'hqc-vault', 'mceliece-gate', 'shamir-gate', 'storage-audit', 'vss-gate']);
    await expect(page.locator('#legend-table tr[data-row="hamming"]')).toContainText('Nothing about its security carries over to real McEliece');
  });

  test('Shamir (review C2): the guarantee 2e ≤ n − t is computed per case; flagged shares are “inconsistent”, simulator truth kept apart', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Shamir as a code/);
    const p = 2n ** 61n - 1n;
    const f1 = [1234n, 5n, 7n];
    type Case = { received: string[] };
    const d = await raw<Record<string, Case>>(page, 'sh-raw');
    for (const c of ['honest', 'two-bad', 'three-bad']) {
      const changed = d[c].received.map(BigInt).filter((y, i) => y !== evalPoly(f1, BigInt(i + 1), p)).length;
      const inside = 2 * changed <= 7 - 3;
      const g = page.locator(`#sh-${c} [data-field="guarantee"]`);
      await expect(g).toHaveAttribute('data-wrong', String(changed));
      await expect(g).toHaveAttribute('data-guaranteed', String(inside));
      await expect(g).toContainText(inside ? 'inside the guarantee' : 'beyond the guarantee');
      // Inside the guarantee the verdict must be the dealer's secret; beyond it, anything is possible.
      if (inside) await expect(page.locator(`#sh-${c} .verdict`)).not.toHaveAttribute('data-verdict', 'wrong-secret');
    }
    expect(await page.locator('#sh-two-bad [data-field="guarantee"]').getAttribute('data-wrong')).toBe('2');
    expect(await page.locator('#sh-three-bad [data-field="guarantee"]').getAttribute('data-wrong')).toBe('3');
    for (const c of ['two-bad', 'three-bad']) {
      const headers = await page.locator(`#sh-${c} thead th`).allTextContents();
      expect(headers).toEqual(['x', 'Share', 'Simulator knows', 'Decoder finds']);
      await expect(page.locator(`#sh-${c} tbody tr[data-flagged="true"] td`).last()).toHaveText('⚑ inconsistent');
      await expect(page.locator(`#sh-${c} .verdict`)).toContainText('as inconsistent with the decoded word');
      await expect(page.locator(`#sh-${c} .verdict`)).not.toContainText(/blame|cheater/i);
    }
    await expect(page.locator('#sh-three-bad .verdict')).toContainText('the simulator knows those shareholders were honest');
    await expect(page.locator('#panel-shamir').getByText('f₁ is a fixed, published example')).toBeVisible();
  });

  test('the negative claim: inside the radius two bad shares are found; three coordinated shares decode, every check green, to the wrong secret', async ({ page }) => {
    await boot(page, 'dark');
    await openTab(page, /Shamir as a code/);
    const p = 2n ** 61n - 1n;
    const f1 = [1234n, 5n, 7n];
    const f2 = [1276n, p - 8n, 8n]; // f1 + (x − 6)(x − 7), expanded here
    for (let x = 0n; x < 10n; x++) expect(evalPoly(f2, x, p)).toBe((evalPoly(f1, x, p) + (x - 6n) * (x - 7n) + p * 4n) % p);
    // 1. Reached.
    await expect(page.locator('#sh-three-bad .verdict[data-verdict="wrong-secret"]')).toBeVisible();
    await expect(page.locator('#sh-three-bad .verdict')).toContainText('DECODED — AND THE WRONG SECRET');
    await expect(page.locator('#sh-two-bad .verdict[data-verdict="corrected"]')).toBeVisible();
    // 2. Every check the combiner makes is enforced and green, in both cases.
    for (const id of ['sh-two-bad-checks', 'sh-three-bad-checks']) {
      const keys = await page.locator(`#${id} [data-check]`).evaluateAll((n) => n.map((e) => `${(e as HTMLElement).dataset.check}:${(e as HTMLElement).dataset.ok}`));
      expect(keys).toEqual(['locator:true', 'degree:true', 'radius:true']);
      await expect(page.locator(`#${id} [data-enforced="false"]`)).toHaveCount(0);
    }
    type Case = { received: string[]; status: string; decoded: string[]; secret: string; flagged: number[] };
    const d = await raw<Record<string, Case>>(page, 'sh-raw');
    const xs = [1n, 2n, 3n, 4n, 5n, 6n, 7n];
    const agree = (f: bigint[], ys: bigint[]): number => xs.filter((x, i) => evalPoly(f, x, p) === ys[i]).length;
    const two = d['two-bad'].received.map(BigInt);
    expect(agree(f1, two)).toBe(5);
    expect(d['two-bad'].decoded.map(BigInt)).toEqual(f1);
    expect([d['two-bad'].secret, d['two-bad'].flagged]).toEqual(['1234', [1, 2]]); // acceptance check C
    const three = d['three-bad'].received.map(BigInt);
    expect([agree(f2, three), agree(f1, three)]).toEqual([5, 4]);
    expect(d['three-bad'].decoded.map(BigInt)).toEqual(f2);
    expect([d['three-bad'].secret, d['three-bad'].flagged]).toEqual(['1276', [4, 5]]); // acceptance check C2
    // 3. The limitation is stated, visibly.
    const claim = page.locator('#sh-claim');
    await expect(claim).toBeVisible();
    await expect(claim).toContainText('It identifies inconsistent shares; it does not authenticate shareholders or establish who lied on purpose');
    await expect(claim).toContainText('with one more bad share it confidently returns the wrong secret');
  });
});
