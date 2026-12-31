import { lowWeightSearch, minors, MIXCOLUMNS } from '../code/gf256';
import { bruteForce, decrypt, encrypt, keygen, type Keys } from '../code/mceliece';
import { enumerate } from '../code/linear';
import { CODES, SHAMIR } from '../code/scenarios';
import { control, h, note, panelIntro, rawData, select, selectWrap, threatModel, verdict } from './dom';

const labUrl = (id: string): string => `https://systemslibrarian.github.io/crypto-lab-${id}/`;

export interface LegendRow {
  readonly id: string;
  readonly code: string;
  readonly n: number | string;
  readonly k: number | string;
  readonly d: number | string;
  /** Where d comes from: counted, a theorem, or a test on this page. */
  readonly how: string;
  readonly rate: string;
  readonly corrects: string;
  readonly labs: readonly (readonly [string, string])[];
  readonly caution: string;
}

/**
 * The curriculum legend: the codes on this page, their rate and distance, what
 * 2e + s ≤ d − 1 lets them correct, and the labs where each reappears. d is
 * computed where the page can compute it: enumerated for Hamming, from the
 * 69 minors for MixColumns, and n − k + 1 for Reed–Solomon (MDS, checked by
 * enumeration on the small Reed–Solomon codes in Exhibit 03).
 */
export function legendRows(): LegendRow[] {
  const ham = enumerate(CODES[0]);
  const mixMds = minors(MIXCOLUMNS).every((m) => m.det !== 0);
  const plural = (x: number, w: string): string => `${x} ${w}${x === 1 ? '' : 's'}`;
  const power = (d: number): string => `${plural(Math.floor((d - 1) / 2), 'error')} or ${plural(d - 1, 'erasure')} (2e + s ≤ ${d - 1})`;
  const shamirD = SHAMIR.n - SHAMIR.t + 1;
  const mixD = mixMds ? 8 - 4 + 1 : 'below 5';
  return [
    { id: 'hamming', code: 'Hamming over F₂ (Exhibit 02)', n: 7, k: 4, d: ham.minDistance, how: 'enumerated', rate: '4/7', corrects: power(ham.minDistance), labs: [['mceliece-gate', 'McEliece Gate'], ['hqc-vault', 'HQC Vault']],
      caution: 'The toy McEliece above hides this code and falls to 16 guesses. Nothing about its security carries over to real McEliece, which hides a binary Goppa code thousands of bits long; HQC uses a public Reed–Muller and Reed–Solomon code to remove noise, not to hide anything.' },
    { id: 'shamir', code: 'Reed–Solomon over F_p, p = 2^61 − 1 (Exhibit 05)', n: SHAMIR.n, k: SHAMIR.t, d: shamirD, how: 'n − k + 1: Reed–Solomon is MDS', rate: `${SHAMIR.t}/${SHAMIR.n}`, corrects: power(shamirD), labs: [['shamir-gate', 'Shamir Gate'], ['vss-gate', 'VSS Gate']],
      caution: 'Correcting wrong shares is not authenticating them: past the radius the combiner decodes the wrong secret. Verifiable secret sharing checks each share against the dealer’s commitments instead.' },
    { id: 'storage', code: 'Reed–Solomon at rate 1/2', n: '2k', k: 'k', d: 'k + 1', how: 'n − k + 1: Reed–Solomon is MDS', rate: '1/2', corrects: 'any k erasures: any half of the blocks rebuild the file', labs: [['storage-audit', 'Storage Audit']],
      caution: 'There the code is used for erasures only: tags say which blocks are damaged, and the audit samples blocks to find out whether too many are.' },
    { id: 'mixcolumns', code: '[I | MixColumns] over GF(2⁸) (above)', n: 8, k: 4, d: mixD, how: 'all 69 square submatrices invertible', rate: '4/8', corrects: typeof mixD === 'number' ? power(mixD) : 'not MDS', labs: [['aes-anatomy', 'AES Anatomy']],
      caution: 'In AES the code is never decoded. Its distance is the branch number: one active byte in a column means at least four active bytes out, which bounds one round’s diffusion and nothing more.' },
  ];
}

/** A circulant matrix that is not MDS: every row 01 01 01 01. */
export const WEAK = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]];
const MESSAGE = [1, 0, 1, 1];
const hex2 = (x: number): string => x.toString(16).padStart(2, '0');
const bits = (v: readonly number[]): string => v.join('');

const matrixTable = (M: readonly (readonly number[])[], id: string, caption: string, fmt: (x: number) => string = String): HTMLElement =>
  h('div', { class: 'table-wrap', role: 'region', 'aria-label': caption, tabindex: '0' },
    h('table', { class: 'compare-table matrix', id },
      h('caption', { class: 'sr-caption' }, caption),
      h('tbody', {}, ...M.map((r) => h('tr', {}, ...r.map((x) => h('td', { class: 'num mono' }, fmt(x))))))));

export function renderLinksPanel(root: HTMLElement): void {
  // --- Toy McEliece
  const mcOut = h('div', { id: 'mc-out', 'aria-live': 'polite' });
  const errSel = select('mc-err', [0, 1, 2, 3, 4, 5, 6].map((j) => [String(j), `bit ${j + 1}`]), '4');
  const regen = h('button', { type: 'button', class: 'btn', id: 'mc-keygen' }, 'New key pair');
  let keys: Keys = keygen((n) => crypto.getRandomValues(new Uint8Array(n)));
  function renderMc(): void {
    const at = Number(errSel.value);
    const c = encrypt(keys, MESSAGE, at);
    const owner = decrypt(keys, c);
    const attack = bruteForce(keys.Gpub, c);
    const ownerOk = owner.every((b, i) => b === MESSAGE[i]);
    mcOut.replaceChildren(
      h('p', {}, 'Public key G′ = S·G·P (the Hamming generator, scrambled and permuted):'),
      matrixTable(keys.Gpub, 'mc-gpub', 'The public generator matrix G′'),
      h('dl', { class: 'msg-fields', id: 'mc-fields' },
        h('dt', {}, 'Message'), h('dd', { 'data-field': 'message' }, bits(MESSAGE)),
        h('dt', {}, 'Ciphertext m·G′ + e'), h('dd', { 'data-field': 'ciphertext' }, `${bits(c)} (one error, at bit ${at + 1})`),
        h('dt', {}, 'Owner: undo P, Hamming-decode, undo S'), h('dd', { 'data-field': 'owner' }, bits(owner)),
        h('dt', {}, 'Attacker with only G′'), h('dd', { 'data-field': 'attacker' }, `${bits(attack.m)} after ${attack.tries} of 16 tries`),
      ),
      ownerOk ? verdict('pass', 'DECRYPTED — the owner knows the hidden structure and corrects the error with the syndrome.') : verdict('fail', 'NOT DECRYPTED'),
      verdict('alarm', `BROKEN TOY — with 16 possible messages the attacker just tries them all (${attack.tries} tries here). Real McEliece hides a binary Goppa code with thousands of bits, where decoding without the structure is the hard problem.`),
      rawData('mc-raw', 'The toy McEliece run as data', { S: keys.S, perm: keys.perm.map((p) => p + 1), Gpub: keys.Gpub, message: MESSAGE, errorAt: at + 1, ciphertext: c, owner, attacker: attack }),
    );
  }
  errSel.addEventListener('change', renderMc);
  regen.addEventListener('click', () => { keys = keygen((n) => crypto.getRandomValues(new Uint8Array(n))); renderMc(); });

  // --- MDS diffusion
  const mdsOut = h('div', { id: 'mds-out', 'aria-live': 'polite' });
  const mdsRun = h('button', { type: 'button', class: 'btn', id: 'mds-run' }, 'Search all inputs of weight 1 and 2 (about 390,000)');
  function renderMds(searched: boolean): void {
    const rows = [
      { name: 'AES MixColumns', id: 'mixcolumns', M: MIXCOLUMNS },
      { name: 'All-ones matrix', id: 'weak', M: WEAK },
    ].map((x) => {
      const ms = minors(x.M);
      const zero = ms.filter((m) => m.det === 0).length;
      return { ...x, minors: ms.length, zero, search: searched ? lowWeightSearch(x.M) : null };
    });
    mdsOut.replaceChildren(
      h('div', { class: 'table-wrap', role: 'region', 'aria-label': 'MDS test of two matrices', tabindex: '0' },
        h('table', { class: 'compare-table', id: 'mds-table' },
          h('caption', { class: 'sr-caption' }, 'For each matrix: its square submatrices, how many are singular, and the branch number found by search'),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Matrix'), h('th', { scope: 'col', class: 'num' }, 'Square submatrices'), h('th', { scope: 'col', class: 'num' }, 'Singular'), h('th', { scope: 'col' }, 'Smallest wt(a) + wt(M·a)'))),
          h('tbody', {}, ...rows.map((r) => h('tr', { 'data-matrix': r.id, 'data-minors': String(r.minors), 'data-zero': String(r.zero), 'data-branch': r.search ? String(r.search.best) : '' },
            h('th', { scope: 'row' }, r.name), h('td', { class: 'num' }, String(r.minors)), h('td', { class: 'num' }, String(r.zero)),
            h('td', {}, r.search ? `${r.search.best}, at input ${r.search.witness.map(hex2).join(' ')} (${r.search.inputs.toLocaleString('en-US')} inputs)` : 'not searched yet')))))),
      verdict(rows[0].zero === 0 ? 'pass' : 'fail', rows[0].zero === 0 ? 'MDS — every one of MixColumns’ 69 square submatrices is invertible over GF(2⁸), so [I | M] generates an MDS code and its branch number is 4 + 1 = 5.' : 'NOT MDS'),
      verdict('alarm', `NOT MDS — the all-ones matrix has ${rows[1].zero} singular submatrices. An input with two equal active bytes cancels: few active bytes in, few out, and differential trails get cheap.`),
      rawData('mds-raw', 'The MDS test as data', rows.map((r) => ({ matrix: r.id, M: r.M, minors: r.minors, singular: r.zero, branch: r.search?.best ?? null, witness: r.search?.witness ?? null }))),
    );
  }
  mdsRun.addEventListener('click', () => {
    mdsRun.setAttribute('disabled', '');
    mdsOut.setAttribute('aria-busy', 'true');
    setTimeout(() => { renderMds(true); mdsOut.removeAttribute('aria-busy'); mdsRun.removeAttribute('disabled'); }, 0);
  });

  root.replaceChildren(
    panelIntro(
      'Where codes live inside cryptography',
      'Three places a cryptographer meets the codes from the earlier exhibits. Code-based encryption hides a code that is easy to decode behind a public matrix that looks random. Block ciphers spread each byte over many with a matrix chosen so that its code is MDS. And Shamir’s shares, as Exhibit 05 showed, are a Reed–Solomon codeword.',
    ),
    h('h3', {}, 'McEliece in miniature'),
    h('p', {}, 'McEliece (1978) publishes G′ = S·G·P: a generator G of a code the owner can decode, hidden by a random invertible S and a permutation P. Encryption is m·G′ plus a few deliberate errors. Only the owner can undo P and run the fast decoder.'),
    h('div', { class: 'controls' }, control('mc-err', 'Where the deliberate error goes', selectWrap(errSel))),
    h('div', { class: 'action-row' }, regen),
    mcOut,
    h('h3', {}, 'MDS matrices in block ciphers'),
    h('p', {}, 'A matrix M diffuses well when few active input bytes always produce many active output bytes. The best possible branch number for a 4×4 matrix is 5, and it is reached exactly when [I | M] generates an MDS code — equivalently, when every square submatrix of M is invertible. Daemen and Rijmen chose AES’s MixColumns that way.'),
    h('div', { class: 'action-row' }, mdsRun),
    mdsOut,
    h('h3', {}, 'Rate, distance, correction — and where to go next'),
    h('p', {}, 'Every code on this page is summed up by three numbers [n, k, d]. The rate k/n is how much of what is sent is message. The distance d decides what can be repaired: e wrong symbols and s erased ones together, whenever 2e + s ≤ d − 1. For Reed–Solomon and other MDS codes d − 1 = n − k, the budget the Reed–Solomon exhibit counts against.'),
    (() => {
      const rows = legendRows();
      return h('div', { id: 'legend' },
        h('div', { class: 'table-wrap', role: 'region', 'aria-label': 'Rate, distance and correction of the codes on this page', tabindex: '0' },
          h('table', { class: 'compare-table', id: 'legend-table' },
            h('caption', { class: 'sr-caption' }, 'Each code on this page: its parameters, rate, what it corrects, and the labs where it reappears'),
            h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Code'), h('th', { scope: 'col' }, '[n, k, d]'), h('th', { scope: 'col' }, 'Rate'), h('th', { scope: 'col' }, 'Corrects'), h('th', { scope: 'col' }, 'Next'))),
            h('tbody', {}, ...rows.map((r) => h('tr', { 'data-row': r.id, 'data-n': String(r.n), 'data-k': String(r.k), 'data-d': String(r.d) },
              h('th', { scope: 'row' }, r.code),
              h('td', {}, h('code', {}, `[${r.n}, ${r.k}, ${r.d}]`), h('br', {}), h('span', { class: 'help' }, `d: ${r.how}`)),
              h('td', {}, r.rate),
              h('td', {}, r.corrects),
              h('td', {}, ...r.labs.flatMap(([id, title], i) => [i ? ', ' : '', h('a', { href: labUrl(id), 'data-lab': id }, title)]), h('br', {}), h('span', { class: 'help' }, r.caution))))))),
        rawData('legend-raw', 'The legend as data', rows),
      );
    })(),
    h('h3', {}, 'Not built here'),
    note('info', 'Goppa codes, the family real McEliece uses, are an extension point: the toy above takes Hamming instead. Rank-metric codes (Gabidulin) measure distance by matrix rank — see the Rank Metric lab. Designs, graphs, list decoding and algebraic-geometry codes are out of scope for this lab.'),
    threatModel({
      attacker: 'For the toy McEliece: anyone with the public key and a ciphertext.',
      access: 'G′ and c.',
      trusted: 'The owner keeps S and P secret.',
      success: 'The attacker recovers the message.',
      notShown: 'Attacks on real McEliece parameters (information-set decoding), or any proof that a cipher with an MDS layer is secure — MDS bounds one round’s diffusion, nothing more.',
    }),
  );
  renderMc();
  renderMds(false);
}
