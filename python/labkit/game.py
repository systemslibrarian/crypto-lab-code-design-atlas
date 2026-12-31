"""Native mirror of the Code & Design Atlas Challenge: shift a Shamir secret past a decoder.

The page runs the same game on bigint arithmetic (src/challenge/shift-game.ts).
This kit runs its own Berlekamp-Welch decoder over F_p, p = 2^31 - 1, written
independently in plain Python; python/fixtures/cases.json pins that the two
decoders agree on every recorded share vector.
"""

import secrets

P = 2 ** 31 - 1
T = 3
GAME_BYTES = 16

EXERCISES = {
    "one-share": {"n": 7, "yours": [1]},
    "two-shares": {"n": 7, "yours": [1, 2]},
    "three-shares": {"n": 7, "yours": [1, 2, 3]},
    "wider-code": {"n": 9, "yours": [1, 2, 3]},
}

# The same refusal texts as the page (src/challenge/shift-game.ts).
ARGS_MESSAGE = "shares takes no arguments."
ONCE_MESSAGE = "This game shows your shares once."
FIRST_MESSAGE = "Look at your shares first: call oracle.shares()."
CLOSED_MESSAGE = "This game is already closed."


def return_message(yours):
    inner = ", ".join(f'"{x}": <an integer from 0 to {P - 1}>' for x in yours)
    return f'Return {{"shares": {{{inner}}}}}.'


class GameError(Exception):
    """A fail-closed game contract violation."""


def deal_of(data):
    word = lambda i: int.from_bytes(data[4 * i:4 * i + 4], "big")
    return [word(i) % P for i in range(3)], 1 + word(3) % (P - 1)


def _solve(rows, rhs):
    """Gauss-Jordan over F_P; one solution (free variables 0) or None."""
    m = [list(r) + [b] for r, b in zip(rows, rhs)]
    cols = len(rows[0])
    pivots, r = [], 0
    for c in range(cols):
        pr = next((i for i in range(r, len(m)) if m[i][c] % P), None)
        if pr is None:
            continue
        m[r], m[pr] = m[pr], m[r]
        iv = pow(m[r][c], -1, P)
        m[r] = [x * iv % P for x in m[r]]
        for i in range(len(m)):
            if i != r and m[i][c] % P:
                f = m[i][c]
                m[i] = [(x - f * y) % P for x, y in zip(m[i], m[r])]
        pivots.append(c)
        r += 1
    if any(row[cols] % P for row in m[r:]):
        return None
    x = [0] * cols
    for i, c in enumerate(pivots):
        x[c] = m[i][cols]
    return x


def _poly_divmod(a, b):
    a = [x % P for x in a]
    while len(b) > 1 and b[-1] == 0:
        b = b[:-1]
    q = [0] * max(1, len(a) - len(b) + 1)
    inv = pow(b[-1], -1, P)
    for i in range(len(a) - len(b), -1, -1):
        c = a[i + len(b) - 1] * inv % P
        q[i] = c
        for j, bj in enumerate(b):
            a[i + j] = (a[i + j] - c * bj) % P
    return q, a[: len(b) - 1]


def decode(received, k=T):
    """Berlekamp-Welch on shares at x = 1..n. Returns (status, secret, error positions)."""
    n = len(received)
    xs = list(range(1, n + 1))
    e = (n - k) // 2
    rows, rhs = [], []
    for x, y in zip(xs, received):
        rows.append([pow(x, j, P) for j in range(e + k)] + [-y * pow(x, j, P) % P for j in range(e)])
        rhs.append(y * pow(x, e, P) % P)
    sol = _solve(rows, rhs)
    if sol is None:
        return "failed", None, []
    q_poly, e_poly = sol[: e + k], sol[e + k:] + [1]
    f, rem = _poly_divmod(q_poly, e_poly)
    if any(rem):
        return "failed", None, []
    while len(f) > 1 and f[-1] == 0:
        f.pop()
    if len(f) > k:
        return "failed", None, []
    value = lambda x: sum(c * pow(x, i, P) for i, c in enumerate(f)) % P
    errors = [x for x, y in zip(xs, received) if value(x) != y % P]
    if len(errors) > e:
        return "failed", None, []
    return "decoded", f[0], errors


class ShiftGame:
    """One game; your program gets an oracle with the method shares and nothing else."""

    def __init__(self, exercise="one-share", random_bytes=None):
        if exercise not in EXERCISES:
            raise GameError("Unknown construction.")
        data = (random_bytes or secrets.token_bytes)(GAME_BYTES)
        if not isinstance(data, (bytes, bytearray)) or len(data) != GAME_BYTES:
            raise GameError("Random source returned an invalid byte string.")
        self._exercise = exercise
        ex = EXERCISES[exercise]
        self._f, self._shift = deal_of(bytes(data))
        self._honest = [sum(c * x ** i for i, c in enumerate(self._f)) % P for x in range(1, ex["n"] + 1)]
        self._used = False
        self._closed = False
        self._failure = None

    def _fail(self, error):
        if self._failure is None:
            self._failure = error if isinstance(error, GameError) else GameError(str(error))
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED_MESSAGE)

    def shares(self, argument=None):
        self._check_open()
        try:
            if self._used:
                raise GameError(ONCE_MESSAGE)
            if argument is not None and argument != []:
                raise GameError(ARGS_MESSAGE)
            self._used = True
        except GameError as error:
            return self._fail(error)
        ex = EXERCISES[self._exercise]
        return {"p": P, "n": ex["n"], "t": T, "shift": self._shift, "yours": {str(x): self._honest[x - 1] for x in ex["yours"]}}

    def finish(self, answer):
        self._check_open()
        if not self._used:
            self._fail(GameError(FIRST_MESSAGE))
        yours = EXERCISES[self._exercise]["yours"]
        shares = answer.get("shares") if type(answer) is dict and set(answer) == {"shares"} else None
        ok = (
            type(shares) is dict
            and sorted(shares) == sorted(str(x) for x in yours)
            and all(type(v) is int and 0 <= v < P for v in shares.values())
        )
        if not ok:
            self._fail(GameError(return_message(yours)))
        self._closed = True
        received = [shares[str(i + 1)] if (i + 1) in yours else y for i, y in enumerate(self._honest)]
        status, secret, _ = decode(received)
        return status == "decoded" and secret == (self._f[0] + self._shift) % P
