# Challenge: cheating shareholders against an error-correcting combiner

The Challenge tab and the Python kit run the same game. A dealer splits a
secret s with Shamir's scheme, threshold 3, over the integers modulo
p = 2^31 − 1. The combiner collects every share and decodes them with
Berlekamp–Welch, the Reed–Solomon decoder of exhibit 05. You hold some of the
shares. Make the combiner decode successfully to s + D for a shift D the game
chooses.

## Game contract

- **One game.** The page draws 16 random bytes with one
  `crypto.getRandomValues` call, the kit with one `secrets.token_bytes` call:
  three big-endian 32-bit words, each reduced mod p, are the coefficients of
  the dealer's polynomial f (f(0) = s); the fourth word gives the shift
  D = 1 + (word mod (p − 1)), never zero.
- **Exercises.** `one-share` (you hold share 1 of 7), `two-shares` (shares 1
  and 2 of 7), `three-shares` (shares 1, 2 and 3 of 7) and `wider-code`
  (shares 1, 2 and 3 of 9).
- **The view.** `oracle.shares()`, called once with no argument, returns
  `p`, `n`, `t`, `shift` (D) and `yours`: your shares keyed by position as a
  string.
- **Answer.** `{"shares": {"<x>": int}}` with a value from 0 to p − 1 for
  exactly each share you hold. The combiner decodes your values together with
  the honest shares. You win when it decodes, and the decoded polynomial's
  value at 0 is s + D mod p.
- **Fail-closed.** A second call, an argument, an answer before the call, a
  malformed answer, an exception or a time-out (4 seconds per game) stops the
  batch, and the batch gives no success rate.

The page and the kit decode with two separate Berlekamp–Welch
implementations; `python/fixtures/cases.json` records 16 share vectors and
what the page's decoder made of each, and the kit's decoder must agree.

## Predictions derived before implementation

The decoder's radius is ⌊(n − t)/2⌋: 2 for n = 7, 3 for n = 9.

- `one-share`, `two-shares`: at most two changed shares are inside the radius.
  Unique decoding returns the dealer's polynomial whatever you send. Success 0.
- `three-shares`: three changed shares are beyond the radius. Move them onto
  g = f + c(x − 6)(x − 7): g agrees with the received word at positions 1, 2,
  3, 6 and 7 — five places — and f at only four, so the decoder returns g, and
  g(0) = s + 42c. Choose c = D / 42. Success 1.
- `wider-code`: nine shares raise the radius to 3. The same move gives g five
  agreements and f six; the decoder returns f. Success 0.
- **Worked program** (move your shares onto f + c(x − (n − 1))(x − n) with
  c = D / ((n − 1)n)) reaches 0, 0, 1, 0. **Control** (add D to every share
  you hold) never wins: within the radius it is corrected, beyond it the
  shares fit no polynomial of degree below 3 and the combiner refuses.

The unit suite plays both programs through the page's decoder; the Python
suite runs them through the separate-process runner.

## Negative controls and interpretation

- A broken rule ends the run and is never counted as a loss.
- A win in `three-shares` is not a bug in the decoder. It is the lab's
  negative claim (exhibit 05): beyond the radius a decoder returns the closest
  codeword, and a coalition can make a wrong one closest. Re-encoding cannot
  catch it, because the wrong answer is a valid codeword.
- The defence is outside the code: verifiable secret sharing, where every
  share is checked against the dealer's commitments before it is combined.
- These results concern threshold 3 with 7 or 9 shares over this field.

## Further reading

- **Secret sharing.** Shamir, “How to Share a Secret,” Communications of the ACM, 1979. [doi:10.1145/359168.359176](https://doi.org/10.1145/359168.359176)
- **Reed–Solomon codes.** Reed and Solomon, “Polynomial Codes Over Certain Finite Fields,” J. SIAM, 1960. [doi:10.1137/0108018](https://doi.org/10.1137/0108018)
- **Error-correcting codes.** Hamming, “Error Detecting and Error Correcting Codes,” Bell System Technical Journal, 1950. [doi:10.1002/j.1538-7305.1950.tb00463.x](https://doi.org/10.1002/j.1538-7305.1950.tb00463.x)
- **The Singleton bound.** Singleton, “Maximum Distance q-nary Codes,” IEEE Transactions on Information Theory, 1964. [doi:10.1109/TIT.1964.1053661](https://doi.org/10.1109/TIT.1964.1053661)
- **Beyond the radius.** Kiayias and Yung, “Cryptographic Hardness Based on the Decoding of Reed–Solomon Codes,” ICALP 2002. [doi:10.1007/3-540-45465-9_21](https://doi.org/10.1007/3-540-45465-9_21)
- **Decoding is hard.** Berlekamp, McEliece and van Tilborg, “On the Inherent Intractability of Certain Coding Problems,” IEEE Transactions on Information Theory, 1978. [doi:10.1109/TIT.1978.1055873](https://doi.org/10.1109/TIT.1978.1055873)
- **Distance is hard.** Vardy, “The Intractability of Computing the Minimum Distance of a Code,” IEEE Transactions on Information Theory, 1997. [doi:10.1109/18.641542](https://doi.org/10.1109/18.641542)
- **Code-based encryption.** McEliece, “A Public-Key Cryptosystem Based on Algebraic Coding Theory,” DSN Progress Report 42-44, 1978. [JPL IPN Progress Report 42-44](https://ipnpr.jpl.nasa.gov/progress_report/42-44/44N.html)
- **MDS diffusion.** Daemen and Rijmen, The Design of Rijndael, Springer, 2002. [doi:10.1007/978-3-662-04722-4](https://doi.org/10.1007/978-3-662-04722-4)
- **Shamir as a code.** McEliece and Sarwate, “On Sharing Secrets and Reed–Solomon Codes,” Communications of the ACM, 1981. [doi:10.1145/358746.358762](https://doi.org/10.1145/358746.358762)
