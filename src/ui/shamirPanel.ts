import { combinerChecks, F1, F2, honestShares, SHAMIR, SHAMIR_CODE, SHAMIR_LABELS, shamirDecode, shamirReceived, type ShamirCase } from '../code/scenarios';
import { checkList } from './checks';
import { h, note, panelIntro, rawData, threatModel, verdict } from './dom';
import { polyText } from './rsPanel';

const CASES: readonly ShamirCase[] = ['honest', 'two-bad', 'three-bad'];

function card(c: ShamirCase): HTMLElement {
  const honest = honestShares();
  const received = shamirReceived(c);
  const d = shamirDecode(c);
  const rows = combinerChecks(SHAMIR_CODE, received, d);
  const secret = d.f ? d.f[0] ?? 0n : null;
  const right = secret === F1[0];
  const flagged = d.errorPositions.map((j) => j + 1);
  const cheaters = received.flatMap((y, i) => (y !== honest[i] ? [i + 1] : []));
  const state = d.status === 'failed' ? 'refused' : right ? (cheaters.length ? 'corrected' : 'decoded') : 'wrong-secret';
  // The guarantee (McEliece–Sarwate): e wrong shares are always corrected when 2e ≤ n − t.
  // Counting e needs the simulator's knowledge of which shares changed; the combiner never has it.
  const guaranteed = 2 * cheaters.length <= SHAMIR.n - SHAMIR.t;
  const v =
    state === 'wrong-secret'
      ? verdict('alarm', `DECODED — AND THE WRONG SECRET. Every check passed and the combiner returned ${secret}; the dealer’s secret is ${F1[0]}. It marked shares ${flagged.join(' and ')} as inconsistent with the decoded word — the simulator knows those shareholders were honest.`)
      : state === 'refused'
        ? verdict('fail', `REFUSED — ${d.reason}.`)
        : verdict('pass', cheaters.length
          ? `CORRECTED — the combiner marked shares ${flagged.join(' and ')} as inconsistent with the decoded word and recovered the secret ${secret}.`
          : `DECODED — all ${SHAMIR.n} shares lie on one polynomial; secret ${secret}.`);
  v.setAttribute('data-verdict', state);
  return h('section', { class: 'case-card', id: `sh-${c}`, 'data-case': c, 'aria-labelledby': `sh-${c}-h` },
    h('h3', { id: `sh-${c}-h` }, SHAMIR_LABELS[c]),
    h('div', { class: 'table-wrap', role: 'region', 'aria-label': `Shares received: ${SHAMIR_LABELS[c]}`, tabindex: '0' },
      h('table', { class: 'compare-table' },
        h('caption', { class: 'sr-caption' }, `The ${SHAMIR.n} shares the combiner received, what the simulator knows about each, and which the decoder found inconsistent`),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'x'), h('th', { scope: 'col', class: 'num' }, 'Share'), h('th', { scope: 'col' }, 'Simulator knows'), h('th', { scope: 'col' }, 'Decoder finds'))),
        h('tbody', {}, ...received.map((y, i) => h('tr', { 'data-x': String(i + 1), 'data-cheated': String(cheaters.includes(i + 1)), 'data-flagged': String(flagged.includes(i + 1)) },
          h('th', { scope: 'row' }, String(i + 1)),
          h('td', { class: 'num mono' }, String(y)),
          h('td', {}, cheaters.includes(i + 1) ? '✕ changed' : '✓ dealer’s'),
          h('td', {}, flagged.includes(i + 1) ? '⚑ inconsistent' : '—')))))),
    h('p', { class: 'help', 'data-field': 'guarantee', 'data-wrong': String(cheaters.length), 'data-guaranteed': String(guaranteed) },
      guaranteed
        ? `${cheaters.length} changed share${cheaters.length === 1 ? '' : 's'}: 2 × ${cheaters.length} ≤ n − t = ${SHAMIR.n - SHAMIR.t}, inside the guarantee — decoding must return the dealer’s polynomial.`
        : `${cheaters.length} changed shares: 2 × ${cheaters.length} > n − t = ${SHAMIR.n - SHAMIR.t}, beyond the guarantee — the decoder may refuse or return a different valid polynomial, and nothing inside it can tell which.`),
    checkList(`sh-${c}-checks`, rows),
    h('p', { class: 'help', 'data-field': 'decoded' }, d.f ? `Decoded f(x) = ${polyText(d.f, SHAMIR.p)}` : 'No polynomial decoded.'),
    v,
  );
}

export function renderShamirPanel(root: HTMLElement): void {
  const cards = h('div', { class: 'case-grid', id: 'sh-cases' }, ...CASES.map(card));
  root.replaceChildren(
    panelIntro(
      'Shamir’s secret sharing is a Reed–Solomon code',
      `Shamir (1979) hides a secret s as f(0) for a random polynomial f of degree below t, and hands shareholder i the value f(i). That is exactly the Reed–Solomon codeword of f at the points 1…n. McEliece and Sarwate (1981) pointed out what follows: putting shares back together is decoding, and a combiner that runs a decoder corrects up to ⌊(n − t)/2⌋ wrong shares.`,
      `Here t = ${SHAMIR.t}, n = ${SHAMIR.n}, over F_p with p = 2^61 − 1, and the dealer’s polynomial is f₁(x) = ${polyText(F1, SHAMIR.p)}, so the radius is ⌊(7 − 3)/2⌋ = 2: up to two wrong shares are always corrected, and beyond two nothing is promised. The same decoder as the Reed–Solomon exhibit runs on three sets of shares.`,
    ),
    note('info', 'f₁ is a fixed, published example so that every number on this page can be checked by hand. It shows the arithmetic, not the secrecy: a real dealer draws the coefficients of x and x² uniformly at random and keeps f private, and here the “secret” 1234 is printed above. The simulator plays every shareholder, so the “Simulator knows” column records who changed a share. The combiner sees only the values: “Decoder finds ⚑ inconsistent” means a share disagrees with the decoded polynomial — not that its holder cheated.'),
    cards,
    h('div', { class: 'negative-claim', id: 'sh-negative', role: 'note' },
      h('h3', {}, 'What this decoder establishes — and what it does not'),
      h('p', { id: 'sh-claim' }, 'Within its radius the decoder found the two bad shares and recovered the secret. It identifies inconsistent shares; it does not authenticate shareholders or establish who lied on purpose — and with one more bad share it confidently returns the wrong secret.'),
      h('p', {}, `Why: the three cheaters moved their shares onto f₂(x) = f₁(x) + (x − 6)(x − 7) = ${polyText(F2, SHAMIR.p)}. f₂ agrees with the received shares in five places and f₁ in only four, so f₂ is the closest codeword. Re-encoding the answer agrees — f₂ is a perfectly valid codeword — so no check inside the decoder can tell. Catching it takes something outside the code: shares the dealer signed or committed to (verifiable secret sharing).`),
    ),
    note('caveat', 'The decoder is the whole defence on this page. Real systems that must survive cheating shareholders verify each share against the dealer’s commitments before combining; see the Shamir Gate lab for threshold sharing itself and the VSS Gate lab for shares checked against commitments.'),
    rawData('sh-raw', 'The three decodings as data', Object.fromEntries(CASES.map((c) => {
      const d = shamirDecode(c);
      return [c, { received: shamirReceived(c), status: d.status, decoded: d.f ?? null, secret: d.f ? d.f[0] : null, flagged: d.errorPositions.map((j) => j + 1), radius: d.radius, checks: combinerChecks(SHAMIR_CODE, shamirReceived(c), d) }];
    }))),
    threatModel({
      attacker: 'Some shareholders, who may send any values they like.',
      access: 'Their own shares and the public parameters; in the third case they agree on their values together.',
      trusted: 'The dealer, and the combiner’s decoder.',
      success: 'The combiner outputs a secret other than the dealer’s without refusing.',
      notShown: 'Verifiable secret sharing, share authentication, and who cheated on purpose — a share marked inconsistent can belong to an honest shareholder.',
    }),
  );
}
