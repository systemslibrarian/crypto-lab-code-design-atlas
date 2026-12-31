import { h, panelIntro, rawData, threatModel, verdict } from './dom';

/** The letter "C" as 8 bits. */
export const WHY_BYTE = [0, 1, 0, 0, 0, 0, 1, 1];

const decodeRep = (r: readonly number[]): number[] => WHY_BYTE.map((_, i) => (r[3 * i] + r[3 * i + 1] + r[3 * i + 2] >= 2 ? 1 : 0));
const char = (bits: readonly number[]): string => String.fromCharCode(bits.reduce((a, b) => a * 2 + b, 0));

export function renderWhyPanel(root: HTMLElement): void {
  const flips = new Set<number>([2, 10]);
  const boxes = Array.from({ length: 24 }, (_, j) => {
    const input = h('input', { type: 'checkbox', id: `why-flip-${j + 1}`, checked: flips.has(j) }) as HTMLInputElement;
    input.addEventListener('change', () => { if (input.checked) flips.add(j); else flips.delete(j); render(); });
    return h('div', { class: 'check-control' }, input, h('label', { for: `why-flip-${j + 1}` }, `Bit ${j + 1}`));
  });
  const out = h('div', { id: 'why-out', 'aria-live': 'polite' });
  function render(): void {
    const plainFlips = [...flips].filter((j) => j < 8);
    const plainRx = WHY_BYTE.map((b, i) => (plainFlips.includes(i) ? b ^ 1 : b));
    const rep = WHY_BYTE.flatMap((b) => [b, b, b]);
    const repRx = rep.map((b, j) => (flips.has(j) ? b ^ 1 : b));
    const repOut = decodeRep(repRx);
    const plainOk = plainRx.every((b, i) => b === WHY_BYTE[i]);
    const repOk = repOut.every((b, i) => b === WHY_BYTE[i]);
    out.replaceChildren(
      h('div', { class: 'both-sides' },
        h('section', { 'aria-labelledby': 'why-plain-h', id: 'why-plain', 'data-ok': String(plainOk) },
          h('h3', { id: 'why-plain-h' }, 'No code: 8 bits'),
          h('p', {}, 'Flips that land on bits 1–8 change the letter, and nothing notices.'),
          h('p', { class: 'mono' }, `Received ${plainRx.join('')} → “${char(plainRx)}”`),
          plainOk ? verdict('pass', 'ARRIVED — no flip landed on the 8 bits.') : verdict('alarm', `CHANGED — the receiver reads “${char(plainRx)}” and has no way to know.`)),
        h('section', { 'aria-labelledby': 'why-rep-h', id: 'why-rep', 'data-ok': String(repOk) },
          h('h3', { id: 'why-rep-h' }, 'Repeat each bit 3 times: 24 bits'),
          h('p', {}, 'The receiver takes a majority vote in each group of three, so one flip per group is outvoted.'),
          h('p', { class: 'mono' }, `Received ${repRx.join('')} → “${char(repOut)}”`),
          repOk ? verdict('pass', `CORRECTED — ${flips.size} flip${flips.size === 1 ? '' : 's'}, at most one per group: the vote restores “C”.`) : verdict('alarm', `MISCORRECTED — two flips in one group outvote the truth: “${char(repOut)}”.`)),
      ),
      rawData('why-raw', 'Both transmissions as data', { sent: WHY_BYTE, flips: [...flips].sort((a, b) => a - b).map((j) => j + 1), plainReceived: plainRx, repetitionReceived: repRx, repetitionDecoded: repOut }),
    );
  }
  root.replaceChildren(
    panelIntro(
      'Why codes',
      'Bits get flipped — by a scratched disc, a noisy radio, a cosmic ray in memory. An error-correcting code adds redundant symbols so that the receiver can repair a few of them. The simplest code repeats every bit three times. It works, but it triples the cost; the next exhibits show codes that buy the same protection far more cheaply.',
      'Cryptography meets codes everywhere: code-based encryption hides a code’s structure, secret sharing is a code in disguise, and the diffusion layers of block ciphers are built from codes. Send the letter “C” (8 bits) both ways, and choose which of the 24 transmitted bit positions the channel flips.',
    ),
    h('fieldset', { class: 'controls flip-grid' }, h('legend', {}, 'The channel flips'), ...boxes),
    out,
    threatModel({
      attacker: 'A noisy channel.',
      access: 'Any transmitted bits.',
      trusted: 'Nothing: a code has no key.',
      success: 'The receiver reads the wrong letter.',
      notShown: 'Secrecy or authenticity. A code fixes accidents; anyone can encode, so a valid codeword proves nothing about who sent it.',
    }),
  );
  render();
}
