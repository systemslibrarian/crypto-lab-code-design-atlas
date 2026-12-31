#!/usr/bin/env node
/*
 * Mutation runner (§4.1c). Every mutation is a CONCRETE PATCH — file, an anchor
 * that must occur exactly once, its replacement — never a sentence. A KILL is
 * defined by four rules, all enforced here:
 *   1. the owning test PASSED unmutated, in this same run;
 *   2. the patch actually CHANGED the file (anchor found exactly once);
 *   3. the run served the MUTATED code — the built bundle's hash moved;
 *   4. a patch that does not compile is DOES NOT BUILD, never a kill.
 * A red run whose output is a build error, a server that never started or a
 * refused connection is classified, not counted. Playwright runs with CI=1 so
 * `reuseExistingServer` is off and no stale server can answer.
 *
 * The records in mutations/observed.json are written by this script from what
 * it ran. Nothing in that file is typed by hand.
 *
 * Usage: node scripts/mutate.mjs            all mutations
 *        node scripts/mutate.mjs M03 M07    selected ids
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

// Both runners treat the name as a REGULAR EXPRESSION. An unescaped "[00]" in a
// test name once matched nothing, ran zero tests and passed — the §4.1e hazard —
// so names are escaped here AND every owner run must report a nonzero count.
const re = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const UNIT = (name) => `npx vitest run -t ${JSON.stringify(re(name))}`;
// --retries=0: a retry that passes on a lucky draw would read as a survivor.
const CLAIM = (name) => `npx playwright test --project=claims --retries=0 -g ${JSON.stringify(re(name))}`;
const A11Y = `npx playwright test --project=a11y --retries=0 -g "dark theme$"`;

export const MUTATIONS = [
  {
    id: 'M01', what: "the syndrome is computed with G instead of H (brief D1)",
    file: 'src/code/hamming.ts',
    anchor: "export const syndrome = (r: readonly number[]): number[] => H_HAM.map(",
    replace: "export const syndrome = (r: readonly number[]): number[] => G_HAM.map(",
    owner: UNIT('Hamming corrects every single-bit error'),
  },
  {
    id: 'M02', what: "the Berlekamp–Welch error locator one degree short (brief D2)",
    file: 'src/code/rs.ts',
    anchor: "  const e = radius;\n",
    replace: "  const e = radius - 1;\n",
    owner: UNIT('corrects up to ⌊(n − k)/2⌋ errors'),
  },
  {
    id: 'M03', what: "minimum distance taken over the generator rows only (brief D3)",
    file: 'src/code/linear.ts',
    anchor: "  const minDistance = nonzero.length ? Math.min(...nonzero) : 0;",
    replace: "  const minDistance = nonzero.length ? Math.min(...c.G.map((r) => weight(r))) : 0;",
    owner: UNIT('minimum distance by enumeration meets the Singleton bound'),
  },
  {
    id: 'M04', what: "the re-encoding check removed (brief D4): a corrupted locator passes",
    file: 'src/code/rs.ts',
    anchor: "  if (errorPositions.length > e) return { status: 'failed'",
    replace: "  if (errorPositions.length > e + 99) return { status: 'failed'",
    owner: UNIT('rejects a corrupted locator inside the radius'),
  },
  {
    id: 'M05', what: "the Hamming decoder flips the bit after the one its syndrome names",
    file: 'src/code/hamming.ts',
    anchor: "const corrected = r.map((b, j) => (j === position ? b ^ 1 : b));",
    replace: "const corrected = r.map((b, j) => (j === position + 1 ? b ^ 1 : b));",
    owner: CLAIM('Hamming: the codeword matches the brief'),
  },
  {
    id: 'M06', what: "the repetition code votes with one bit in three",
    file: 'src/ui/whyPanel.ts',
    anchor: "(r[3 * i] + r[3 * i + 1] + r[3 * i + 2] >= 2 ? 1 : 0)",
    replace: "(r[3 * i] + r[3 * i + 1] + r[3 * i + 2] >= 1 ? 1 : 0)",
    owner: CLAIM('why codes: majority vote re-derived'),
  },
  {
    id: 'M07', what: "the decoding radius ignores erasures",
    file: 'src/code/rs.ts',
    anchor: "  const radius = Math.max(0, Math.floor((nPrime - k) / 2));",
    replace: "  const radius = Math.max(0, Math.floor((received.length - k) / 2));",
    owner: UNIT('erasures shrink the radius'),
  },
  {
    id: 'M08', what: "the Reed–Solomon verdict trusts the decoder’s status instead of comparing with the message",
    file: 'src/ui/rsPanel.ts',
    anchor: "const right = d.status === 'decoded' && d.f!.length === f.length && d.f!.every((c, i) => c === f[i]);",
    replace: "const right = d.status === 'decoded' && f.length > 0;",
    owner: CLAIM('Reed–Solomon: decoded, miscorrected and refused'),
  },
  {
    id: 'M09', what: "the Shamir verdict trusts a decoded secret instead of comparing with the dealer’s",
    file: 'src/ui/shamirPanel.ts',
    anchor: "const right = secret === F1[0];",
    replace: "const right = secret !== null;",
    owner: CLAIM('the negative claim: inside the radius'),
  },
  {
    id: 'M10', what: "the combiner’s radius check is off by one: a check inside the fixture breaks",
    file: 'src/code/scenarios.ts',
    anchor: "ok: agreeOff <= d.radius,",
    replace: "ok: agreeOff < d.radius,",
    owner: CLAIM('the negative claim: inside the radius'),
  },
  {
    id: 'M11', what: "the MDS test accepts distance n − k",
    file: 'src/code/linear.ts',
    anchor: "mds: minDistance === n - k + 1 };",
    replace: "mds: minDistance >= n - k };",
    owner: CLAIM('minimum distance: every listed code enumerated here'),
  },
  {
    id: 'M12', what: "GF(2^8) reduces by the wrong polynomial",
    file: 'src/code/gf256.ts',
    anchor: "    if (hi) a ^= 0x1b;",
    replace: "    if (hi) a ^= 0x1d;",
    owner: UNIT('GF(2^8): the FIPS-197 product'),
  },
  {
    id: 'M13', what: "the branch-number search skips inputs of weight 2",
    file: 'src/code/gf256.ts',
    anchor: "  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let x = 1; x < 256; x++)",
    replace: "  for (let i = 0; i < 0; i++) for (let j = i + 1; j < n; j++) for (let x = 1; x < 256; x++)",
    owner: CLAIM('codes in cryptography: G′ = S·G·P'),
  },
  {
    id: 'M14', what: "the McEliece owner forgets to undo the permutation",
    file: 'src/code/mceliece.ts',
    anchor: "const unpermuted = [0, 1, 2, 3, 4, 5, 6].map((i) => c[k.perm[i]]);",
    replace: "const unpermuted = [0, 1, 2, 3, 4, 5, 6].map((i) => c[i] ?? k.perm[i]);",
    owner: UNIT('toy McEliece'),
  },
  {
    id: 'M15', what: "Shamir’s cheaters move onto f₁ instead of f₂: the fixture never leaves the radius",
    file: 'src/code/scenarios.ts',
    anchor: "  if (c === 'three-bad') return ys.map((y, i) => (i < 3 ? evalAt(SHAMIR_CODE.F, F2, SHAMIR_CODE.xs[i]) : y));",
    replace: "  if (c === 'three-bad') return ys.map((y, i) => (i < 3 ? evalAt(SHAMIR_CODE.F, F1, SHAMIR_CODE.xs[i]) : y));",
    owner: UNIT('C2: three shares from f₂ decode'),
  },
  {
    id: 'M16', what: "§4.1d bite: the limitation text is deleted from the page",
    file: 'src/ui/shamirPanel.ts',
    anchor: "h('p', { id: 'sh-claim' }, 'Within its radius the decoder found the two bad shares and recovered the secret. It identifies inconsistent shares; it does not authenticate shareholders or establish who lied on purpose — and with one more bad share it confidently returns the wrong secret.'),",
    replace: "h('p', { id: 'sh-claim' }, 'Within its radius the decoder found the two bad shares and recovered the secret.'),",
    owner: CLAIM('the negative claim: inside the radius'),
  },
  {
    id: 'M17', what: "accessibility bite: the raw-data listing loses its region role",
    file: 'src/ui/dom.ts',
    anchor: "h('pre', { class: 'listing', tabindex: '0', role: 'region', 'aria-label': summary,",
    replace: "h('pre', { class: 'listing', tabindex: '0', 'aria-label': summary,",
    owner: A11Y,
  },
  // Review 2026-12-31 (docs/review-2026-12-31.md): C1 refusals, the C2 guarantee boundary, the C3 legend.
  {
    id: 'M18', what: "review C1: a received word one symbol short is decoded as a shorter code",
    file: 'src/code/rs.ts',
    anchor: "|| received.length !== c.xs.length) {",
    replace: "|| received.length > c.xs.length) {",
    owner: UNIT('refuses a word one symbol short (n − 1)'),
  },
  {
    id: 'M19', what: "review C1: rsCode accepts a non-integer k",
    file: 'src/code/rs.ts',
    anchor: "if (!Number.isInteger(k) || k < 1 || k > xs.length)",
    replace: "if (k < 1 || k > xs.length)",
    owner: UNIT('refuses a non-integer k'),
  },
  {
    id: 'M20', what: "review C1: a received symbol ≥ p is reduced silently instead of refused",
    file: 'src/code/rs.ts',
    anchor: "if (y < 0n || y >= c.F.p) throw",
    replace: "if (y < 0n) throw",
    owner: UNIT('refuses entries that are not field elements'),
  },
  {
    id: 'M21', what: "review C2: the guarantee boundary 2e ≤ n − t is off by one",
    file: 'src/ui/shamirPanel.ts',
    anchor: "const guaranteed = 2 * cheaters.length <= SHAMIR.n - SHAMIR.t;",
    replace: "const guaranteed = 2 * cheaters.length < SHAMIR.n - SHAMIR.t;",
    owner: CLAIM('Shamir (review C2)'),
  },
  {
    id: 'M22', what: "review C3: the correction budget is n − k for every code, not d − 1",
    file: 'src/ui/distancePanel.ts',
    anchor: "    const budget = e.minDistance - 1;",
    replace: "    const budget = n - k;",
    owner: CLAIM('minimum distance: every listed code enumerated here'),
  },
  {
    id: 'M23', what: "review C3: the legend gives Hamming the Singleton bound as its distance",
    file: 'src/ui/linksPanel.ts',
    anchor: "n: 7, k: 4, d: ham.minDistance,",
    replace: "n: 7, k: 4, d: ham.singleton,",
    owner: CLAIM('curriculum legend (review C3)'),
  },
  {
    id: 'M24', what: "review C3: the legend tests the wrong matrix's minors for MixColumns' distance",
    file: 'src/ui/linksPanel.ts',
    anchor: "const mixMds = minors(MIXCOLUMNS).every((m) => m.det !== 0);",
    replace: "const mixMds = minors(WEAK).every((m) => m.det !== 0);",
    owner: CLAIM('curriculum legend (review C3)'),
  },
];


// Vitest colours its summary even through a pipe, and the colour codes sit between
// "Tests" and the count. Strip them here, before anything parses the output.
const sh = (cmd) => {
  try {
    return { ok: true, out: stripVTControlCharacters(execSync(cmd, { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, CI: '1' }, maxBuffer: 64 << 20 })) };
  } catch (e) {
    return { ok: false, out: stripVTControlCharacters(`${e.stdout ?? ''}${e.stderr ?? ''}`) };
  }
};
const bundleHash = () => {
  const dir = join('dist', 'assets');
  const h = createHash('md5');
  for (const f of readdirSync(dir).sort()) h.update(f).update(readFileSync(join(dir, f)));
  return h.digest('hex');
};
/** Tests actually executed, from the runner's own summary line; 0 means the run proved nothing. */
const testsRan = (out) => {
  const v = /Tests\s+(?:\d+ failed \| )?(\d+) passed/.exec(out) ?? /Tests\s+(\d+) failed/.exec(out);
  const p = /(\d+) passed \(/.exec(out) ?? /(\d+) failed/.exec(out);
  return Number((v ?? p)?.[1] ?? 0);
};
const INFRA = /webServer|ECONNREFUSED|was not able to start|Error: Cannot find module|error TS\d+/;

const wanted = process.argv.slice(2);
const list = wanted.length ? MUTATIONS.filter((m) => wanted.includes(m.id)) : MUTATIONS;

const build0 = sh('npm run build');
if (!build0.ok) throw new Error('baseline build fails; refusing to mutate');
const baseHash = bundleHash();
const ownerBaseline = new Map();
for (const owner of new Set(list.map((m) => m.owner))) {
  const r = sh(owner);
  const n = testsRan(r.out);
  ownerBaseline.set(owner, r.ok && n > 0);
  console.log(`baseline ${r.ok ? 'PASS' : 'FAIL'} (${n} test${n === 1 ? '' : 's'})  ${owner}`);
}

const records = [];
for (const m of list) {
  const src = readFileSync(m.file, 'utf8');
  const count = src.split(m.anchor).length - 1;
  const rec = { id: m.id, what: m.what, file: m.file, owner: m.owner, ownerPassedUnmutated: ownerBaseline.get(m.owner) };
  if (count !== 1) {
    records.push({ ...rec, result: `ANCHOR FOUND ${count} TIMES` });
    console.log(`${m.id} ANCHOR FOUND ${count} TIMES`);
    continue;
  }
  let mutated = src.replace(m.anchor, m.replace);
  if (m.prelude) mutated = mutated.replace(m.prelude.anchor, m.prelude.replace);
  writeFileSync(m.file, mutated);
  try {
    const b = sh('npm run build');
    if (!b.ok) {
      records.push({ ...rec, result: 'DOES NOT BUILD' });
      console.log(`${m.id} DOES NOT BUILD`);
      continue;
    }
    const h = bundleHash();
    const t = sh(m.owner);
    const infra = !t.ok && INFRA.test(t.out);
    const killed = rec.ownerPassedUnmutated && h !== baseHash && !t.ok && !infra;
    const result = killed ? 'KILLED' : infra ? 'INCONCLUSIVE (infrastructure failure)' : h === baseHash ? 'INCONCLUSIVE (bundle unchanged)' : 'SURVIVED';
    const failLine = t.out.split('\n').find((l) => /✘|FAIL|AssertionError|Expected|expect\(/.test(l)) ?? '';
    records.push({ ...rec, bundleHashChanged: h !== baseHash, ownerFailedMutated: !t.ok, result, evidence: failLine.trim().slice(0, 240) });
    console.log(`${m.id} ${result}  ${m.what}`);
  } finally {
    writeFileSync(m.file, src);
  }
}
const restored = sh('npm run build');
const restoredHash = restored.ok ? bundleHash() : 'BUILD FAILED';
const summary = {
  ranAt: new Date().toISOString(),
  baselineBundle: baseHash,
  restoredBundleMatches: restoredHash === baseHash,
  killed: records.filter((r) => r.result === 'KILLED').length,
  total: records.length,
  records,
};
mkdirSync('mutations', { recursive: true });
if (!wanted.length) writeFileSync('mutations/observed.json', JSON.stringify(summary, null, 2) + '\n');
console.log(`\n${summary.killed}/${summary.total} killed; restored bundle matches baseline: ${summary.restoredBundleMatches}`);
if (summary.killed !== summary.total || !summary.restoredBundleMatches) process.exit(1);
