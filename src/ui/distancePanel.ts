import { dims, enumerate } from '../code/linear';
import { CODES } from '../code/scenarios';
import { control, h, note, panelIntro, rawData, select, selectWrap, threatModel, toneChip, verdict } from './dom';

export function renderDistancePanel(root: HTMLElement): void {
  const pick = select('md-code', CODES.map((c, i) => [String(i), c.name]), '0');
  const out = h('div', { id: 'md-out', 'aria-live': 'polite' });
  function render(): void {
    const c = CODES[Number(pick.value)];
    const { n, k } = dims(c);
    const e = enumerate(c);
    const rows = [...e.distribution];
    const max = Math.max(...rows.map(([, m]) => m));
    // The legend: rate k/n, and what distance d buys — e errors and s erasures together whenever 2e + s ≤ d − 1.
    // For an MDS code d − 1 = n − k, which is the Reed–Solomon exhibit's budget; below the bound it is smaller.
    const budget = e.minDistance - 1;
    const maxErrors = Math.floor(budget / 2);
    out.replaceChildren(
      h('dl', { class: 'msg-fields', id: 'md-fields' },
        h('dt', {}, 'Length n, dimension k'), h('dd', { 'data-field': 'nk' }, `n = ${n}, k = ${k}, over F${toSub(c.q)}`),
        h('dt', {}, 'Codewords enumerated'), h('dd', { 'data-field': 'count' }, `${e.codewords} = ${c.q}^${k}`),
        h('dt', {}, 'Minimum distance d'), h('dd', { 'data-field': 'd' }, `${e.minDistance} — the smallest weight of a nonzero codeword`),
        h('dt', {}, 'Singleton bound n − k + 1'), h('dd', { 'data-field': 'singleton' }, String(e.singleton)),
        h('dt', {}, 'Rate k/n'), h('dd', { 'data-field': 'rate' }, `${k}/${n} — ${k} message symbol${k === 1 ? '' : 's'} in every ${n} sent`),
        h('dt', {}, 'Corrects'), h('dd', { 'data-field': 'power' }, `${maxErrors} error${maxErrors === 1 ? '' : 's'}, or ${budget} erasure${budget === 1 ? '' : 's'}, or any mix with 2e + s ≤ d − 1 = ${budget}${e.mds ? ` (= n − k, since the code is MDS)` : ` (n − k = ${n - k} would promise more than this code delivers)`}`),
      ),
      h('div', { class: 'table-wrap', role: 'region', 'aria-label': 'Weight distribution', tabindex: '0' },
        h('table', { class: 'compare-table', id: 'md-weights' },
          h('caption', { class: 'sr-caption' }, `Weight distribution of the ${c.name} code`),
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Weight'), h('th', { scope: 'col', class: 'num' }, 'Codewords'), h('th', { scope: 'col' }, 'Share'))),
          h('tbody', {}, ...rows.map(([w, m]) => h('tr', { 'data-weight': String(w), 'data-count': String(m) },
            h('th', { scope: 'row' }, String(w)), h('td', { class: 'num' }, String(m)),
            h('td', {}, h('span', { class: 'bar', style: `width:${Math.max(2, Math.round((m / max) * 100))}%`, 'aria-hidden': 'true' })))))),
      ),
      e.mds
        ? verdict('pass', `MDS — d = ${e.minDistance} meets the Singleton bound n − k + 1 = ${e.singleton}. No code of this length and dimension does better.`)
        : verdict('fail', `BELOW THE BOUND — d = ${e.minDistance}, while n − k + 1 = ${e.singleton}. ${n - k} redundant symbols buy distance ${e.minDistance}, not ${e.singleton}.`),
      k === n ? note('caveat', 'k = n: no redundancy at all. d = 1 meets the bound trivially — the code is MDS and corrects nothing. “MDS” compares a code with its own length and dimension; it is not a promise of strength.') : '',
      h('p', { class: 'help' }, toneChip(e.mds ? 'optimal' : 'ok', e.mds ? 'meets Singleton' : 'below Singleton', 'mds'), ' Every number here is counted by encoding all ', String(e.codewords), ' messages.'),
      rawData('md-raw', 'The enumeration as data', { code: c.name, q: c.q, n, k, G: c.G, codewords: e.codewords, distribution: Object.fromEntries(e.distribution), minDistance: e.minDistance, singleton: e.singleton, mds: e.mds, rate: `${k}/${n}`, budget, maxErrors }),
    );
    out.querySelector('.verdict')?.setAttribute('data-verdict', e.mds ? 'mds' : 'below');
  }
  pick.addEventListener('change', render);
  root.replaceChildren(
    panelIntro(
      'Minimum distance and the Singleton bound',
      'A code’s minimum distance d is the fewest positions in which two codewords differ. For a linear code it equals the smallest weight of a nonzero codeword. A code with distance d corrects ⌊(d − 1)/2⌋ errors, or fills in d − 1 erased symbols.',
      'Singleton’s bound (1964): d ≤ n − k + 1 for any code of length n and dimension k. Codes that meet it are called MDS — maximum distance separable. Reed–Solomon codes are MDS; binary codes beyond a few trivial ones are not. Choose a code; the page encodes every message and counts.',
    ),
    h('div', { class: 'controls' }, control('md-code', 'Code', selectWrap(pick))),
    out,
    threatModel({
      attacker: 'Nobody: this exhibit measures a code, not an attack.',
      access: 'The generator matrix, which is public.',
      trusted: 'Nothing.',
      success: 'Not applicable.',
      notShown: 'Codes too large to enumerate: their distance has to be proved, not counted. Decoding a general linear code is NP-hard (Berlekamp, McEliece and van Tilborg) and so is finding its minimum distance (Vardy); code-based cryptography builds on the first.',
    }),
  );
  render();
}

function toSub(q: number): string {
  return String(q).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);
}
