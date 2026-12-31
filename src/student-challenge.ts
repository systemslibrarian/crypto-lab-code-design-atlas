import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import 'crypto-lab-hidden-bit/experiments/style.css';
import { createShiftGame, EXERCISES, type ExerciseId, type ShiftAnswer } from './challenge/shift-game';
import { withReading } from './reading';

export const PYTHON_WORKED = `def forge(oracle) -> dict:
    v = oracle.shares()
    p, n, d = v["p"], v["n"], v["shift"]
    # Move every share you hold to f + c(x - a)(x - b): a polynomial that still
    # agrees with the honest shares at a and b, and whose value at 0 is s + c·a·b.
    a, b = n - 1, n
    c = d * pow(a * b, -1, p) % p
    shares = {}
    for x, y in v["yours"].items():
        X = int(x)
        shares[x] = (y + c * (X - a) * (X - b)) % p
    return {"shares": shares}
`;

export const PYTHON_CONTROL = `def forge(oracle) -> dict:
    v = oracle.shares()
    # Control: add D to every share you hold. They no longer lie on any
    # polynomial of degree < 3 together with the honest shares.
    return {"shares": {x: (y + v["shift"]) % v["p"] for x, y in v["yours"].items()}}
`;

export const PYTHON_STARTER = `def forge(oracle) -> dict:
    v = oracle.shares()
    # v["yours"]: {position: share} for the shares you hold, out of v["n"].
    # v["shift"]: D. The combiner must decode s + D, where s is the dealer's secret.
    # v["p"], v["t"]: the field F_p and the threshold (polynomials of degree < t).
    # TODO: choose new values. This sends your shares unchanged, so the secret stays s.
    return {"shares": dict(v["yours"])}
`;

const JS_WORKED = `async function forge(oracle) {
  const v = await oracle.shares();
  const p = BigInt(v.p), a = BigInt(v.n - 1), b = BigInt(v.n), d = BigInt(v.shift);
  const inv = (z) => { let [r0, r1, s0, s1] = [z % p, p, 1n, 0n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return ((s0 % p) + p) % p; };
  const c = (d * inv(a * b)) % p;
  const shares = {};
  for (const [x, y] of Object.entries(v.yours)) { const X = BigInt(x); shares[x] = Number((((BigInt(y) + c * (X - a) * (X - b)) % p) + p) % p); }
  return { shares };
}`;
const JS_CONTROL = `async function forge(oracle) {
  const v = await oracle.shares();
  return { shares: Object.fromEntries(Object.entries(v.yours).map(([x, y]) => [x, (y + v.shift) % v.p])) };
}`;
const starter = `async function forge(oracle) {
  const v = await oracle.shares();
  return { shares: { ...v.yours } };
}`;

const apiHint = 'async function forge(oracle) returns { shares: { "<x>": value } } for exactly your positions. await oracle.shares() takes no argument and returns { p, n, t, shift, yours }.';
const pythonApiHint = 'def forge(oracle) -> dict: return {"shares": {"<x>": int}} for exactly your positions, each from 0 to p − 1. Call oracle.shares() once, with no argument. It returns {"p", "n", "t", "shift", "yours": {"<x>": share}}.';

const QUICK_REFERENCE: readonly [string, string][] = [
  ['Follow the starter', 'Your function is <code>def forge(oracle) -&gt; dict</code>. It returns <code>{"shares": {...}}</code>: a new value for each share you hold, keyed by its position as a string.'],
  ['Synchronous functions', 'Call the oracle without <code>await</code>: <code>v = oracle.shares()</code>. A program that starts with <code>async def</code> must write <code>await oracle.shares()</code>.'],
  ['Return shapes', 'The view is a dict; <code>v["yours"]</code> maps positions (strings) to shares (integers mod p). Python’s <code>pow(a, -1, p)</code> gives an inverse mod p.'],
  ['Bytes:', ''],
  ['Helpers:', ''],
  ['Compare bytes', ''],
];

function adaptQuickReference(panel: HTMLElement): void {
  const helpers = panel.querySelector<HTMLElement>('#student-python-helpers-help');
  if (helpers) {
    helpers.textContent = 'This game deals in integers mod p = 2^31 − 1, not bytes. The byte helpers the shared workspace offers are not needed here.';
    helpers.dataset.labReference = 'code-design-atlas';
  }
  for (const item of panel.querySelectorAll<HTMLLIElement>('#student-python-reference li')) {
    const text = item.textContent ?? '';
    const match = QUICK_REFERENCE.find(([start]) => text.startsWith(start));
    if (!match) continue;
    if (match[1]) {
      item.innerHTML = match[1];
      item.dataset.labReference = 'code-design-atlas';
    } else item.remove();
  }
}

const EXPLAIN: Readonly<Record<ExerciseId, { best: string; why: string; control: string }>> = {
  'one-share': { best: '0%', why: 'One changed share of seven is inside the decoding radius of 2: Berlekamp–Welch returns the dealer’s polynomial whatever you send, and names your share.', control: 'Success 0%: corrected.' },
  'two-shares': { best: '0%', why: 'Two changed shares are still inside the radius ⌊(7 − 3)/2⌋ = 2. Unique decoding means no choice of values moves the output.', control: 'Success 0%: corrected.' },
  'three-shares': { best: '100%', why: 'Three changed shares are beyond the radius. Move them onto f + c(x − 6)(x − 7): that polynomial agrees with the received word in five places, the dealer’s in only four, so the decoder confidently returns it — and its value at 0 is s + 42c.', control: 'Success 0%: the decoder finds no polynomial close enough, and refuses.' },
  'wider-code': { best: '0%', why: 'Nine shares raise the radius to ⌊(9 − 3)/2⌋ = 3. The same three changes are now corrected: the dealer’s polynomial agrees in six places, yours in five.', control: 'Success 0%: corrected.' },
};

function exercise(id: ExerciseId): StudentExercise<ShiftAnswer> {
  const ex = EXERCISES[id];
  const e = EXPLAIN[id];
  return {
    id,
    label: ex.label,
    description: `A dealer split a secret s, Shamir 3 of ${ex.n} over F_p with p = 2^31 − 1. The combiner decodes with Berlekamp–Welch. You hold share${ex.yours.length === 1 ? '' : 's'} ${ex.yours.join(', ')}. Make it decode s + D.`,
    inputHint: 'oracle.shares() returns your shares, the shift D, p, n and t.',
    apiHint,
    metric: {
      kind: 'forgery',
      explanation: `Success rate = games in which the combiner decodes successfully to s + D ÷ games. Each game draws a new secret, polynomial and shift. The 95% interval is the Wilson interval. The best possible success here is ${e.best}.`,
    },
    card: withReading('challenge', {
      construction: ex.label,
      game: `The page runs the real decoder on all ${ex.n} shares: Berlekamp–Welch over F_p, with the decoded polynomial re-encoded and checked. You choose only the values of the shares you hold.`,
      budget: 'One call of oracle.shares in each game, then one answer.',
      predict: 'Before you run: how many shares must the coalition hold before it can move the secret, and does the answer depend on n?',
    }),
    starter,
    python: { starter: PYTHON_STARTER, apiHint: pythonApiHint },
    worked: {
      source: JS_WORKED,
      pythonSource: PYTHON_WORKED,
      title: 'Move onto another codeword through two honest shares',
      prediction: `Success ${e.best}.`,
      explanation: e.why,
      extension: {
        source: JS_CONTROL,
        pythonSource: PYTHON_CONTROL,
        title: 'Control: add D to every share you hold',
        prediction: e.control,
        explanation: 'The control shows why the shift must be a codeword: shares that fit no polynomial of degree < 3 are either corrected or refused.',
      },
    },
    createGame: () => createShiftGame(id),
  };
}

export const shiftExercises: readonly StudentExercise<ShiftAnswer>[] = (Object.keys(EXERCISES) as ExerciseId[]).map(exercise);

export function mountShiftChallenge(panel: HTMLElement): void {
  mountStudentWorkspace(panel, {
    exercises: shiftExercises,
    kind: 'Forge',
    level: 'Intermediate',
    goal: 'Play a coalition of cheating shareholders: write a Python program that makes an error-correcting combiner decode the wrong secret — and find out how many shares that takes.',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    intro: 'Shamir shares are a Reed–Solomon codeword, so a combiner can correct a few bad shares. It cannot tell a few bad shares from a different, consistent secret. You hold some shares; four exercises differ in how many you hold and how many there are.',
    rules: 'Your program may call oracle.shares() once and must return {"shares": {...}} with a value from 0 to p − 1 for exactly each share you hold. You win when the combiner decodes successfully to s + D. A second call, an argument, a malformed answer, an error or a timeout stops the whole batch.',
    runtimeHint: 'Each game runs your program again from the start, with a new secret, polynomial and shift. Python runs in a separate worker. A game that takes longer than 4 seconds stops the worker; the next Run starts a new one.',
    traceHint: 'The record shows, for each game, how many shares you held and the shift you were asked for.',
    languages: ['python'],
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Before running, predict for each exercise whether the coalition can move the secret.',
        'Run the starter, the worked program and the control on each exercise. Do the results match your predictions?',
        'Explain from the Singleton bound why three shares suffice for n = 7 and not for n = 9.',
        'Exhibit 04 shows the same miscorrection. Say what the combiner would need — beyond the code — to catch it.',
      ],
      handIn: 'Hand in your Python program, your predictions, the measured success rates, and one paragraph on what an error-correcting combiner proves and what it cannot.',
      link: { href: 'https://github.com/systemslibrarian/crypto-lab-code-design-atlas/blob/main/docs/attack-challenge.md', label: 'Instructor and student worksheet' },
    },
    defaultTrials: 16,
    maxTrials: 1000,
    pythonKit: { href: 'code-design-atlas-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'code-design-atlas-shift-experiment.json',
    onMount: adaptQuickReference,
  });
}
