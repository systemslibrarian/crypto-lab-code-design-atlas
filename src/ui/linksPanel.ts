import { lowWeightSearch, minors, MIXCOLUMNS } from '../code/gf256';
import { bruteForce, decrypt, encrypt, keygen, type Keys } from '../code/mceliece';
import { control, h, note, panelIntro, rawData, select, selectWrap, threatModel, verdict } from './dom';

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
