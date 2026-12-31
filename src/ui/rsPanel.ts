import { rsCode, rsDecode, rsEncode } from '../code/rs';
import type { Poly } from '../code/poly';
import { control, h, panelIntro, rawData, select, selectWrap, threatModel, verdict } from './dom';

const P = 11n;
const N = 10;
/** The message polynomial's coefficients; the first k are used. */
export const RS_MESSAGE: readonly bigint[] = [3n, 1n, 4n, 1n, 5n, 9n, 2n, 6n];
type Fate = 'ok' | 'erase' | 'error';

export function renderRsPanel(root: HTMLElement): void {
  const kSel = select('rs-k', [2, 3, 4, 5, 6].map((k) => [String(k), `k = ${k}`]), '4');
  const fates: Fate[] = new Array<Fate>(N).fill('ok');
  fates[1] = 'error';
  fates[6] = 'erase';
  const fateSel = fates.map((f, i) => {
    const s = select(`rs-fate-${i + 1}`, [['ok', 'arrives intact'], ['erase', 'erased (known lost)'], ['error', 'wrong value (unknown)']], f);
    s.addEventListener('change', () => { fates[i] = s.value as Fate; render(); });
    return control(`rs-fate-${i + 1}`, `Symbol ${i + 1}`, selectWrap(s));
  });
  const out = h('div', { id: 'rs-out', 'aria-live': 'polite' });
  function render(): void {
    const k = Number(kSel.value);
    const code = rsCode(P, Array.from({ length: N }, (_, i) => BigInt(i + 1)), k);
    const f: Poly = RS_MESSAGE.slice(0, k);
    const sent = rsEncode(code, f);
    const received = sent.map((y, i) => (fates[i] === 'erase' ? null : fates[i] === 'error' ? (y + BigInt(i + 1)) % P : y));
    const d = rsDecode(code, received);
    const s = fates.filter((x) => x === 'erase').length;
    const e = fates.filter((x) => x === 'error').length;
    const within = 2 * e + s <= N - k;
    const right = d.status === 'decoded' && d.f!.length === f.length && d.f!.every((c, i) => c === f[i]);
    const decodedWord = d.status === 'decoded' ? rsEncode(code, d.f!) : null;
    const state = d.status === 'failed' ? 'refused' : right ? 'decoded' : 'miscorrected';
    out.replaceChildren(
      h('p', { id: 'rs-budget', 'data-errors': String(e), 'data-erasures': String(s), 'data-within': String(within) },
        `Budget: 2 × errors + erasures = 2 × ${e} + ${s} = ${2 * e + s}, against n − k = ${N - k}. `,
        within ? 'Within the budget: decoding is guaranteed.' : 'Over the budget: nothing is guaranteed.'),
      h('div', { class: 'table-wrap', role: 'region', 'aria-label': 'Symbols sent, received and decoded', tabindex: '0' },
        h('table', { class: 'compare-table', id: 'rs-table' },
          h('caption', { class: 'sr-caption' }, 'Each symbol: the point x, the value sent, the value received and the value decoded'),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'x'), h('th', { scope: 'col', class: 'num' }, 'Sent f(x)'), h('th', { scope: 'col', class: 'num' }, 'Received'), h('th', { scope: 'col', class: 'num' }, 'Decoded'))),
          h('tbody', {}, ...sent.map((y, i) => h('tr', { 'data-x': String(i + 1), 'data-fate': fates[i], 'data-flagged': String(d.errorPositions.includes(i)) },
            h('th', { scope: 'row' }, String(i + 1)),
            h('td', { class: 'num' }, String(y)),
            h('td', { class: 'num' }, received[i] === null ? '— erased' : `${received[i]}${fates[i] === 'error' ? ' ✕' : ''}`),
            h('td', { class: 'num' }, decodedWord ? `${decodedWord[i]}${d.errorPositions.includes(i) ? ' ← corrected' : ''}` : '—'))))),
      ),
      state === 'decoded'
        ? verdict('pass', `DECODED — Berlekamp–Welch found the ${e} wrong value${e === 1 ? '' : 's'} with radius ${d.radius} after ${s} erasure${s === 1 ? '' : 's'}, and recovered f(x) = ${polyText(d.f!)}.`)
        : state === 'refused'
          ? verdict('fail', `REFUSED — ${d.reason}. The decoder says so instead of guessing.`)
          : verdict('alarm', `MISCORRECTED — the decoder returned f(x) = ${polyText(d.f!)}, a different message whose codeword is closer to what arrived. It flags symbols ${d.errorPositions.map((j) => j + 1).join(', ')} — the wrong ones.`),
      rawData('rs-raw', 'The decoding as data', { p: P, n: N, k, message: f, sent, received, fates, status: d.status, decoded: d.f ?? null, flagged: d.errorPositions.map((j) => j + 1), radius: d.radius, reason: d.reason ?? null }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', state);
  }
  kSel.addEventListener('change', render);
  root.replaceChildren(
    panelIntro(
      'Reed–Solomon: errors and erasures',
      'Reed and Solomon (1960) made a message into a polynomial f of degree below k and sent its values at n points. Any k values pin f down, so the n − k extra values are redundancy. Over F₁₁ with n = 10 points the code is [10, k, 11 − k]: it meets the Singleton bound.',
      'An erasure is a value known to be lost; an error is a wrong value nobody flagged. Correcting an error costs twice what filling an erasure does: the decoder succeeds whenever 2 × errors + erasures ≤ n − k. The page decodes with the Berlekamp–Welch method — it solves for an error-locator polynomial that vanishes at the wrong positions — and then re-encodes its answer to check it.',
    ),
    h('div', { class: 'controls' }, control('rs-k', 'Message length k', selectWrap(kSel))),
    h('fieldset', { class: 'controls fate-grid' }, h('legend', {}, 'What happens to each symbol'), ...fateSel),
    out,
    threatModel({
      attacker: 'A channel that loses or changes some symbols.',
      access: 'Any positions it likes; changed symbols get a value the page picks (the sent value plus the position).',
      trusted: 'The receiver knows which symbols were lost (erasures), not which were changed.',
      success: 'The decoder returns the wrong message without refusing.',
      notShown: 'List decoding beyond half the distance (Sudan, Guruswami–Sudan) and fast decoders; this one solves a linear system.',
    }),
  );
  render();
}

/** A polynomial for reading: coefficients above p/2 are shown as negatives, so f₁ + (x − 6)(x − 7) reads 1276 − 8x + 8x². */
export function polyText(f: readonly bigint[], p?: bigint): string {
  const signed = f.map((c) => (p !== undefined && c > p / 2n ? c - p : c));
  let out = '';
  signed.forEach((c, i) => {
    if (c === 0n) return;
    const mag = c < 0n ? -c : c;
    const body = i === 0 ? String(mag) : `${mag === 1n ? '' : mag}x${i === 1 ? '' : supText(i)}`;
    out += out === '' ? (c < 0n ? `−${body}` : body) : c < 0n ? ` − ${body}` : ` + ${body}`;
  });
  return out || '0';
}
const supText = (i: number): string => String(i).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
