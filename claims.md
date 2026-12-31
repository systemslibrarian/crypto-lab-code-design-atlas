# Claims and their evidence — Code & Design Atlas

Every claim the page makes, how it is produced, the test that pins it, the source, and how far it can be read.

| Claim | Execution mode | Evidence (test name) | Source | Interpretation limit |
|---|---|---|---|---|
| A 3× repetition code corrects one flip per group by majority vote; two flips in a group outvote the truth | computed | claims `why codes: majority vote re-derived…` | Hamming 1950 | — |
| Hamming [7,4,3]: generator rows 1000110, 0100101, 0010011, 0001111; G·Hᵀ = 0; weight distribution {0:1, 3:7, 4:7, 7:1}; every single error corrected; two errors decode to another codeword | computed | unit `Hamming [7,4,3]: the brief’s generator rows…`, `Hamming corrects every single-bit error…`; claims `Hamming: the codeword matches the brief’s generator rows…` | Hamming 1950 | — |
| Minimum distance by enumeration of all q^k codewords; Reed–Solomon [10,2] over F₁₁ has d = 9 = n − k + 1; k = n is MDS with d = 1 and corrects nothing | computed | unit `minimum distance by enumeration meets the Singleton bound…`; claims `minimum distance: every listed code enumerated here…` | Singleton 1964; Reed and Solomon 1960 | Only codes small enough to enumerate; in general computing d is NP-hard (Vardy 1997) |
| Berlekamp–Welch corrects e errors and s erasures whenever 2e + s ≤ n − k; beyond that it refuses or miscorrects, and the page says which only because it knows what was sent | computed | unit `corrects up to ⌊(n − k)/2⌋ errors…`, `the Reed–Solomon exhibit’s configurations beyond the radius…`; claims `Reed–Solomon: decoded, miscorrected and refused, each checked by brute force…` | Reed and Solomon 1960; Kiayias and Yung 2002 | Unique decoding only; no list decoding |
| Invariant 3: the decoder re-encodes its answer; this rejects a corrupted locator inside the radius and cannot catch a miscorrection beyond it | computed | unit `rejects a corrupted locator inside the radius…`, `cannot catch a miscorrection beyond the radius…` | McEliece and Sarwate 1981 | — |
| Shamir 3-of-7 over 2^61 − 1 is Reed–Solomon: two bad shares at x = 1, 2 are found and the secret 1234 recovered | computed | unit `C: two wrong shares are located and corrected…`; claims `the negative claim…` | Shamir 1979; McEliece and Sarwate 1981 | — |
| Toy McEliece: G′ = S·G·P over Hamming [7,4]; the owner decrypts every message and error position; an attacker tries at most 16 messages | computed | unit `toy McEliece…`; claims `codes in cryptography: G′ = S·G·P from the brief’s G…` | McEliece 1978; Berlekamp, McEliece and van Tilborg 1978 | A toy: real McEliece hides a binary Goppa code |
| MixColumns is MDS: all 69 square submatrices invertible over GF(2⁸), branch number 5 by search over inputs of weight 1 and 2; the all-ones matrix has 53 singular submatrices and branch number 2 | computed | unit `GF(2^8): the FIPS-197 product…`, `MixColumns is MDS…`; claims `codes in cryptography…` | Daemen and Rijmen 2002 | MDS bounds one layer’s diffusion, not a cipher’s security |
| Challenge: the worked program wins 0, 0, 1, 0; the control never wins; the kit’s own decoder agrees with the page’s on 16 recorded share vectors | computed | unit `the worked program wins exactly as predicted…`, fixtures; Python `test_shared_browser_python_fixtures`, `test_worked_program_wins_exactly_as_predicted`; claims `the worked Python program wins exactly as predicted…` | McEliece and Sarwate 1981 | Threshold 3, 7 or 9 shares, this field |
| Negative claim | computed | claims `the negative claim: inside the radius two bad shares are found; three coordinated shares decode, every check green, to the wrong secret` | McEliece and Sarwate 1981 | See below |

## Negative claim

> Within its radius the decoder found the two bad shares and recovered the secret. It identifies inconsistent shares; it does not authenticate shareholders or establish who lied on purpose — and with one more bad share it confidently returns the wrong secret.

Fixture: exhibit 05. Beside fixture C (shares 1 and 2 arbitrary; both named; secret 1234), fixture C2 replaces shares 1, 2 and 3 with values of f₂ = f₁ + (x − 6)(x − 7) = 1276 − 8x + 8x². The combiner's checks — Berlekamp–Welch found a locator that divides Q ✓, the decoded polynomial has degree < 3 ✓, re-encoded it disagrees with at most 2 of the 7 shares ✓ — all pass, and it returns **DECODED — AND THE WRONG SECRET**: 1276, naming honest shareholders 4 and 5. The claims suite redoes the arithmetic in BigInt: f₂ agrees with the received shares in 5 places and f₁ in 4.

No check inside the decoder can catch this: f₂ is a valid codeword. The defence sits outside the code — verifiable secret sharing, which checks every share against the dealer's commitments before combining.

## Mutations

`scripts/mutate.mjs`: 17 of 17 killed (`mutations/observed.json`). `mutations/check-student-challenge.mjs`: 12 of 12 killed (`docs/evidence/student-challenge-mutations.json`).
