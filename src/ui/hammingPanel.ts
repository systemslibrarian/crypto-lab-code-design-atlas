import { G_HAM, H_HAM, hammingDecode, hammingEncode } from '../code/hamming';
import { h, panelIntro, rawData, threatModel, verdict } from './dom';

const bitsRow = (bits: readonly number[], id: string, marks: Record<number, string> = {}): HTMLElement =>
  h('ol', { class: 'bit-row', id, 'aria-label': id.replace(/-/g, ' ') },
    ...bits.map((b, i) => h('li', { class: `bit-cell${marks[i] ? ` bit-${marks[i]}` : ''}`, 'data-bit': String(b), 'data-pos': String(i + 1) },
      h('span', { class: 'bit-pos' }, `${i + 1}`), h('span', { class: 'bit-val' }, String(b)), marks[i] ? h('span', { class: 'bit-mark' }, marks[i] === 'flipped' ? '✕ flipped' : marks[i] === 'fixed' ? '✓ fixed' : '⚠ wrongly fixed') : null)));

const matrix = (rows: readonly (readonly number[])[], id: string, caption: string): HTMLElement =>
  h('div', { class: 'table-wrap', role: 'region', 'aria-label': caption, tabindex: '0' },
    h('table', { class: 'compare-table matrix', id },
      h('caption', { class: 'sr-caption' }, caption),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Row'), ...rows[0].map((_, j) => h('th', { scope: 'col', class: 'num' }, `${j + 1}`)))),
      h('tbody', {}, ...rows.map((r, i) => h('tr', {}, h('th', { scope: 'row' }, `${i + 1}`), ...r.map((x) => h('td', { class: 'num' }, String(x))))))));

export function renderHammingPanel(root: HTMLElement): void {
  const data = [1, 0, 1, 1];
  const flips = new Set<number>([2]);
  const dataBoxes = data.map((b, i) => {
    const input = h('input', { type: 'checkbox', id: `hm-d${i}`, checked: b === 1 }) as HTMLInputElement;
    return { input, wrap: h('div', { class: 'check-control' }, input, h('label', { for: `hm-d${i}` }, `Data bit ${i + 1} is 1`)) };
  });
  const flipBoxes = Array.from({ length: 7 }, (_, j) => {
    const input = h('input', { type: 'checkbox', id: `hm-flip-${j + 1}`, checked: flips.has(j) }) as HTMLInputElement;
    return { input, wrap: h('div', { class: 'check-control' }, input, h('label', { for: `hm-flip-${j + 1}` }, `Flip bit ${j + 1}`)) };
  });
  const out = h('div', { id: 'hm-out', 'aria-live': 'polite' });
  function render(): void {
    const d = dataBoxes.map((b) => (b.input.checked ? 1 : 0));
    const flipped = flipBoxes.flatMap((b, j) => (b.input.checked ? [j] : []));
    const c = hammingEncode(d);
    const r = c.map((b, j) => (flipped.includes(j) ? b ^ 1 : b));
    const dec = hammingDecode(r);
    const right = dec.corrected.every((b, j) => b === c[j]);
    const marks: Record<number, string> = {};
    flipped.forEach((j) => (marks[j] = 'flipped'));
    const fixMarks: Record<number, string> = {};
    if (dec.position >= 0) fixMarks[dec.position] = flipped.includes(dec.position) ? 'fixed' : 'wrong';
    out.replaceChildren(
      h('h3', {}, 'Sent'), bitsRow(c, 'hm-sent'),
      h('h3', {}, 'Received'), bitsRow(r, 'hm-received', marks),
      h('p', {}, 'Syndrome H·rᵀ = ', h('code', { 'data-field': 'syndrome' }, dec.syndrome.join('')), dec.position < 0 ? ' — zero: no error seen.' : ` — column ${dec.position + 1} of H, so the decoder flips bit ${dec.position + 1}.`),
      h('h3', {}, 'Decoded'), bitsRow(dec.corrected, 'hm-decoded', fixMarks),
      right
        ? verdict('pass', flipped.length === 0 ? 'NO ERROR — the syndrome is zero and the data comes straight out.' : `CORRECTED — one flipped bit, found by its syndrome and flipped back. Data ${dec.data.join('')}.`)
        : verdict('alarm', `MISCORRECTED — ${flipped.length} flipped bits are beyond what this code corrects. The decoder still found a codeword, just the wrong one: data ${dec.data.join('')} instead of ${d.join('')}.`),
      rawData('hm-raw', 'The codeword, received word and syndrome as data', { data: d, codeword: c, flipped: flipped.map((j) => j + 1), received: r, syndrome: dec.syndrome, position: dec.position + 1, corrected: dec.corrected }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', right ? (flipped.length ? 'corrected' : 'clean') : 'miscorrected');
  }
  [...dataBoxes, ...flipBoxes].forEach((b) => b.input.addEventListener('change', render));
  root.replaceChildren(
    panelIntro(
      'Why codes: Hamming [7,4,3]',
      'An error-correcting code adds redundancy so that a message survives a few corrupted symbols. The same ideas run underneath code-based encryption, secret sharing and the diffusion layers of block ciphers — so a cryptographer meets them everywhere.',
      'Hamming’s code (1950) turns 4 data bits into 7. The generator G makes codewords; the parity-check matrix H sends every codeword to zero. Flip one bit, and H·rᵀ — the syndrome — is exactly that bit’s column of H, so the decoder knows where the error is. Flip two, and it confidently “fixes” the wrong bit.',
    ),
    h('div', { class: 'both-sides' }, matrix(G_HAM, 'hm-G', 'Generator matrix G = [I | P]'), matrix(H_HAM, 'hm-H', 'Parity-check matrix H = [Pᵀ | I]')),
    h('fieldset', { class: 'controls' }, h('legend', {}, 'The data'), ...dataBoxes.map((b) => b.wrap)),
    h('fieldset', { class: 'controls' }, h('legend', {}, 'The channel flips'), ...flipBoxes.map((b) => b.wrap)),
    out,
    threatModel({
      attacker: 'A noisy channel — or anyone who can flip bits in transit.',
      access: 'Any bits of the codeword.',
      trusted: 'Nothing: a code has no key.',
      success: 'The decoder outputs the wrong data.',
      notShown: 'Authentication. A code detects and corrects accidental-looking errors; anyone can compute a valid codeword, so it proves nothing about who sent it.',
    }),
  );
  render();
}
