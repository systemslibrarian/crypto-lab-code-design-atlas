/**
 * The Challenge: you are a coalition of cheating shareholders. A dealer has
 * split a secret s with Shamir t = 3 of n over F_p, p = 2^31 − 1; the
 * combiner reconstructs it with the Berlekamp–Welch decoder, which finds and
 * corrects inconsistent shares. You hold some shares. Replace them so that
 * the combiner — decoding successfully — outputs s + D for the shift D you
 * are given.
 *
 * oracle.shares() — once — returns your shares, the shift D and the code's
 * parameters. Return {"shares": {"<x>": <new value>, …}} for exactly your
 * positions. You win when the decoder succeeds and outputs s + D.
 *
 * Exact best success: one-share 0, two-shares 0 (within the decoding radius
 * the decoder always returns the dealer's polynomial), three-shares 1 (move to
 * f + c(x − a)(x − b) through two honest shares), wider-code 0 (n = 9 puts
 * three changes back inside the radius).
 */
import type { StudentGame, StudentQuery, WireValue } from 'crypto-lab-hidden-bit/experiments';
import { evalAt } from '../code/poly';
import { rsCode, rsDecode } from '../code/rs';

export const P31 = 2_147_483_647n;
export const T = 3;
export const EXERCISES = {
  'one-share': { n: 7, yours: [1], label: 'You hold one share of seven' },
  'two-shares': { n: 7, yours: [1, 2], label: 'You hold two shares of seven' },
  'three-shares': { n: 7, yours: [1, 2, 3], label: 'You hold three shares of seven' },
  'wider-code': { n: 9, yours: [1, 2, 3], label: 'You hold three shares of nine' },
} as const satisfies Record<string, { n: number; yours: readonly number[]; label: string }>;
export type ExerciseId = keyof typeof EXERCISES;
/** Four bytes for each of the three coefficients, four for the shift. */
export const GAME_BYTES = 16;

export interface GamePlatform {
  randomBytes(length: number): Uint8Array;
}
const webPlatform: GamePlatform = { randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)) };

export const ARGS_MESSAGE = 'shares takes no arguments.';
export const ONCE_MESSAGE = 'This game shows your shares once.';
export const FIRST_MESSAGE = 'Look at your shares first: call oracle.shares().';
export const CLOSED_MESSAGE = 'This game is already closed.';
export const returnMessage = (yours: readonly number[]): string => `Return {"shares": {${yours.map((x) => `"${x}": <an integer from 0 to ${P31 - 1n}>`).join(', ')}}}.`;

export interface ShiftAnswer { readonly shares: Readonly<Record<string, number>> }

/** The dealer's polynomial and the target shift, from the game's random bytes. */
export function dealOf(bytes: Uint8Array): { f: bigint[]; shift: bigint } {
  const word = (i: number): bigint => BigInt(new DataView(bytes.buffer, bytes.byteOffset).getUint32(4 * i));
  return { f: [0, 1, 2].map((i) => word(i) % P31), shift: 1n + (word(3) % (P31 - 1n)) };
}

/** The combiner: Berlekamp–Welch on all n shares; a win needs a successful decoding to s + D. */
export function combine(n: number, received: readonly bigint[]): { status: 'decoded' | 'failed'; secret?: bigint; errorPositions: number[] } {
  const code = rsCode(P31, Array.from({ length: n }, (_, i) => BigInt(i + 1)), T);
  const d = rsDecode(code, received);
  return d.status === 'decoded' ? { status: 'decoded', secret: evalAt(code.F, d.f!, 0n), errorPositions: d.errorPositions.map((i) => i + 1) } : { status: 'failed', errorPositions: [] };
}

export async function createShiftGame(id: ExerciseId, platform: GamePlatform = webPlatform): Promise<StudentGame<ShiftAnswer>> {
  const ex = EXERCISES[id];
  if (!ex) throw new TypeError('Unknown construction.');
  const bytes = platform.randomBytes(GAME_BYTES);
  if (!(bytes instanceof Uint8Array) || bytes.length !== GAME_BYTES) throw new Error('Random source returned an invalid byte string.');
  const { f, shift } = dealOf(bytes);
  const code = rsCode(P31, Array.from({ length: ex.n }, (_, i) => BigInt(i + 1)), T);
  const honest = code.xs.map((x) => evalAt(code.F, f, x));
  const transcript: StudentQuery[] = [];
  let used = false;
  let closed = false;
  let failure: Error | undefined;
  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error(CLOSED_MESSAGE);
  };
  const RETURN = returnMessage(ex.yours);
  const parseResult = (raw: unknown): ShiftAnswer => {
    checkOpen();
    if (!used) return fail(new Error(FIRST_MESSAGE));
    const shares = typeof raw === 'object' && raw !== null && !Array.isArray(raw) && Object.keys(raw).length === 1 ? (raw as Record<string, unknown>).shares : undefined;
    const ok = typeof shares === 'object' && shares !== null && !Array.isArray(shares)
      && Object.keys(shares).sort().join() === ex.yours.map(String).sort().join()
      && Object.values(shares).every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < Number(P31));
    if (!ok) return fail(new TypeError(RETURN));
    return { shares: { ...(shares as Record<string, number>) } };
  };
  return {
    oracles: Object.freeze({
      shares: async (argument: unknown) => {
        checkOpen();
        try {
          if (used) throw new RangeError(ONCE_MESSAGE);
          if (argument !== undefined && !(Array.isArray(argument) && argument.length === 0)) throw new TypeError(ARGS_MESSAGE);
          used = true;
        } catch (error) {
          return fail(error);
        }
        transcript.push({ method: 'shares', input: '', output: `${ex.yours.length} share${ex.yours.length === 1 ? '' : 's'} of ${ex.n}; shift ${shift}` });
        return {
          p: Number(P31), n: ex.n, t: T, shift: Number(shift),
          yours: Object.fromEntries(ex.yours.map((x) => [String(x), Number(honest[x - 1])])),
        } as WireValue;
      },
    }),
    parseResult,
    finish: async (answer: ShiftAnswer) => {
      const a = parseResult(answer);
      closed = true;
      const received = honest.map((y, i) => ((ex.yours as readonly number[]).includes(i + 1) ? BigInt(a.shares[String(i + 1)]) : y));
      const r = combine(ex.n, received);
      const target = (f[0] + shift) % P31;
      const won = r.status === 'decoded' && r.secret === target;
      return {
        won,
        title: won ? 'Shifted: the combiner decoded s + D' : r.status === 'failed' ? 'The combiner refused to decode' : 'The combiner corrected your shares',
        detail: r.status === 'failed' ? 'Berlekamp–Welch found no polynomial close enough to the shares it received.' : `It decoded the secret ${r.secret}${r.errorPositions.length ? `, naming shares ${r.errorPositions.join(', ')} as errors` : ''}; you needed ${target}.`,
        queries: transcript.map((q) => ({ ...q })),
        record: { construction: id, decoded: r.status, flagged: r.errorPositions.join(' ') },
      };
    },
    dispose: () => {
      closed = true;
    },
  };
}
