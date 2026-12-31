# Code & Design Atlas — Python kit

Play a coalition of cheating shareholders against an error-correcting Shamir combiner, in plain Python.

```bash
python run_game.py starters/shift.py --exercise three-shares
python run_game.py solutions/worked.py --exercise three-shares --trials 64
python -m unittest discover -s tests -v
```

Your program defines `def forge(oracle) -> dict:`. It calls `oracle.shares()` once
and returns `{"shares": {"<x>": value}}` with a value from 0 to p − 1 for exactly
each share you hold. The dealer's secret s is shared Shamir 3 of n over F_p,
p = 2^31 − 1; the combiner decodes all n shares with Berlekamp–Welch. You win
when it decodes successfully to s + D.

As on the page, your program runs in a separate Python process. It receives an
oracle with the method `shares` and nothing else. A second call, an argument, a
malformed answer, an exception or more than 4 seconds ends the whole run.

## Exercises

- `one-share`: you hold share 1 of 7.
- `two-shares`: shares 1 and 2 of 7.
- `three-shares`: shares 1, 2 and 3 of 7.
- `wider-code`: shares 1, 2 and 3 of 9.

## Files

- `labkit/game.py` — the game, with its own Berlekamp–Welch decoder written
  independently of the page's.
- `fixtures/cases.json` — 16 share vectors and what the page's decoder did with
  each; the kit's decoder must agree.
- `starters/shift.py` — sends your shares unchanged.
- `solutions/worked.py` — moves onto f + c(x − a)(x − b): success 0, 0, 1, 0.
- `solutions/control.py` — adds D to every share: never a win.
