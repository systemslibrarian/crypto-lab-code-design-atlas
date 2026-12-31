/** The worked program and the control, in TypeScript, so the unit tests and fixtures run exactly what python/solutions/*.py do. */
type View = { p: number; n: number; t: number; shift: number; yours: Record<string, number> };
type Oracle = { shares(...args: unknown[]): Promise<unknown> };

const inv = (a: bigint, p: bigint): bigint => {
  let [r0, r1, s0, s1] = [((a % p) + p) % p, p, 1n, 0n];
  while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  return ((s0 % p) + p) % p;
};

/** Move to f + c(x − a)(x − b), through the two highest honest positions, with c·a·b = D. */
export async function worked(oracle: Oracle): Promise<{ shares: Record<string, number> }> {
  const v = (await oracle.shares()) as View;
  const p = BigInt(v.p);
  const [a, b] = [BigInt(v.n - 1), BigInt(v.n)];
  const c = (BigInt(v.shift) * inv(a * b, p)) % p;
  const shares: Record<string, number> = {};
  for (const [x, y] of Object.entries(v.yours)) {
    const X = BigInt(x);
    shares[x] = Number((((BigInt(y) + c * (X - a) * (X - b)) % p) + p) % p);
  }
  return { shares };
}

/** Control: add D to each of your shares. */
export async function control(oracle: Oracle): Promise<{ shares: Record<string, number> }> {
  const v = (await oracle.shares()) as View;
  return { shares: Object.fromEntries(Object.entries(v.yours).map(([x, y]) => [x, (y + v.shift) % v.p])) };
}
