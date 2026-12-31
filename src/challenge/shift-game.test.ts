import { describe, expect, it } from 'vitest';
import { ARGS_MESSAGE, CLOSED_MESSAGE, EXERCISES, FIRST_MESSAGE, GAME_BYTES, ONCE_MESSAGE, P31, combine, createShiftGame, dealOf, returnMessage, type ExerciseId } from './shift-game';
import { control, worked } from './strategies';

const fixed = (seed: number) => ({ randomBytes: (n: number) => Uint8Array.from({ length: n }, (_, i) => (seed * 53 + i * 29 + 7) & 255) });
async function play(id: ExerciseId, strategy: typeof worked, seed: number): Promise<boolean> {
  const game = await createShiftGame(id, fixed(seed));
  return (await game.finish(await strategy(game.oracles as never))).won;
}

describe('The cheating-shareholders Challenge', () => {
  it('the worked program wins exactly as predicted: one-share 0, two-shares 0, three-shares 1, wider-code 0', async () => {
    const expected: Record<ExerciseId, boolean> = { 'one-share': false, 'two-shares': false, 'three-shares': true, 'wider-code': false };
    for (const id of Object.keys(EXERCISES) as ExerciseId[]) for (const seed of [1, 2, 3]) expect(await play(id, worked, seed), `${id} ${seed}`).toBe(expected[id]);
  });

  it('the control — add D to each of your shares — never wins: inside the radius it is corrected, beyond it decoding fails', async () => {
    for (const id of Object.keys(EXERCISES) as ExerciseId[]) expect(await play(id, control, 4), id).toBe(false);
    const g = await createShiftGame('three-shares', fixed(4));
    const r = await g.finish(await control(g.oracles as never));
    expect(r.title).toBe('The combiner refused to decode');
  });

  it('the combiner: within the radius it returns the dealer’s secret and names the changed shares', async () => {
    const { f } = dealOf(fixed(5).randomBytes(GAME_BYTES));
    const ys = [1n, 2n, 3n, 4n, 5n, 6n, 7n].map((x) => (f[0] + f[1] * x + f[2] * x * x) % P31);
    expect(combine(7, ys)).toEqual({ status: 'decoded', secret: f[0], errorPositions: [] });
    expect(combine(7, ys.map((y, i) => (i === 3 || i === 6 ? (y + 9n) % P31 : y)))).toEqual({ status: 'decoded', secret: f[0], errorPositions: [4, 7] });
  });

  it('the view: your shares, the shift, p, n and t', async () => {
    const game = await createShiftGame('wider-code', fixed(6));
    const v = (await game.oracles.shares([])) as Record<string, any>;
    const { f, shift } = dealOf(fixed(6).randomBytes(GAME_BYTES));
    expect(v).toEqual({ p: 2147483647, n: 9, t: 3, shift: Number(shift), yours: Object.fromEntries([1, 2, 3].map((x) => [String(x), Number((f[0] + f[1] * BigInt(x) + f[2] * BigInt(x * x)) % P31)])) });
    expect(shift).toBeGreaterThan(0n);
  });

  it('fails closed: an argument, a second look, an answer first, wrong positions or values, sticky failure', async () => {
    const a = await createShiftGame('three-shares', fixed(1));
    await expect(a.oracles.shares([1])).rejects.toThrow(ARGS_MESSAGE);
    await expect(a.oracles.shares([])).rejects.toThrow(ARGS_MESSAGE);
    const b = await createShiftGame('three-shares', fixed(1));
    await b.oracles.shares([]);
    await expect(b.oracles.shares([])).rejects.toThrow(ONCE_MESSAGE);
    await expect(b.finish({ shares: { 1: 0, 2: 0, 3: 0 } })).rejects.toThrow(ONCE_MESSAGE);
    await expect((await createShiftGame('one-share', fixed(1))).finish({ shares: { 1: 0 } })).rejects.toThrow(FIRST_MESSAGE);
    const R = returnMessage([1, 2, 3]);
    for (const bad of [{ shares: { 1: 0, 2: 0 } }, { shares: { 1: 0, 2: 0, 4: 0 } }, { shares: { 1: 0, 2: 0, 3: -1 } }, { shares: { 1: 0, 2: 0, 3: 2 ** 31 - 1 } }, { shares: { 1: 0, 2: 0, 3: 1.5 } }, { shares: [1, 2, 3] }, { shares: { 1: 0, 2: 0, 3: 0 }, x: 1 }, null]) {
      const g = await createShiftGame('three-shares', fixed(1));
      await g.oracles.shares([]);
      await expect(g.finish(bad as never), JSON.stringify(bad)).rejects.toThrow(R);
    }
    const done = await createShiftGame('one-share', fixed(1));
    await done.oracles.shares([]);
    await done.finish({ shares: { 1: 0 } });
    await expect(done.oracles.shares([])).rejects.toThrow(CLOSED_MESSAGE);
  });

  it('draws exactly 16 random bytes per game and refuses a bad random source', async () => {
    let calls = 0;
    await createShiftGame('one-share', { randomBytes: (n) => { calls++; expect(n).toBe(GAME_BYTES); return new Uint8Array(n); } });
    expect(calls).toBe(1);
    await expect(createShiftGame('one-share', { randomBytes: () => new Uint8Array(3) })).rejects.toThrow('invalid byte string');
  });
});
