/**
 * Shared browser/Python fixtures: received share vectors and what the page's
 * Berlekamp–Welch combiner did with each (decoded secret and flagged shares,
 * or failure). The Python kit's own decoder must agree on every case.
 * Regenerate with WRITE_FIXTURES=1 npx vitest run src/challenge/fixtures.test.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXERCISES, GAME_BYTES, P31, combine, dealOf, type ExerciseId } from './shift-game';
import { control, worked } from './strategies';

interface Case { exercise: ExerciseId; received: number[]; status: string; secret: number | null; errors: number[] }
const FILE = resolve('python/fixtures/cases.json');

async function compute(): Promise<Case[]> {
  const out: Case[] = [];
  for (const id of Object.keys(EXERCISES) as ExerciseId[]) {
    const ex = EXERCISES[id];
    for (const s of [1, 2]) {
      const bytes = Uint8Array.from({ length: GAME_BYTES }, (_, i) => (s * 97 + i * 13 + id.length) & 255);
      const { f, shift } = dealOf(bytes);
      const honest = Array.from({ length: ex.n }, (_, i) => (f[0] + f[1] * BigInt(i + 1) + f[2] * BigInt((i + 1) ** 2)) % P31);
      const view = { p: Number(P31), n: ex.n, t: 3, shift: Number(shift), yours: Object.fromEntries(ex.yours.map((x) => [String(x), Number(honest[x - 1])])) };
      const oracle = { shares: async () => view };
      for (const strategy of [worked, control]) {
        const a = await strategy(oracle);
        const received = honest.map((y, i) => ((ex.yours as readonly number[]).includes(i + 1) ? BigInt(a.shares[String(i + 1)]) : y));
        const r = combine(ex.n, received);
        out.push({ exercise: id, received: received.map(Number), status: r.status, secret: r.secret === undefined ? null : Number(r.secret), errors: r.errorPositions });
      }
    }
  }
  return out;
}

describe('shared browser/Python fixtures', () => {
  it('cases.json: the page’s combiner gives every recorded outcome', async () => {
    const cases = await compute();
    if (process.env.WRITE_FIXTURES) writeFileSync(FILE, `${JSON.stringify({ cases }, null, 1)}\n`);
    expect((JSON.parse(readFileSync(FILE, 'utf8')) as { cases: Case[] }).cases).toEqual(cases);
    expect(new Set(cases.map((c) => c.status))).toEqual(new Set(['decoded', 'failed']));
  });
});
