# Code & Design Atlas

**Linear codes · minimum distance · Reed–Solomon · Shamir as a code**

Browser-based coding theory for cryptographers — Hamming and Reed–Solomon codes with generator and parity-check matrices, minimum distance measured by enumeration, the Singleton bound met by MDS codes, and Shamir secret sharing revealed as Reed–Solomon encoding side by side

## What It Is

An error-correcting code adds redundant symbols so that a message survives a few corrupted ones. Cryptographers meet codes everywhere: code-based encryption (McEliece) hides a code that is easy to decode, the diffusion layer of AES is built so that its code is MDS, and Shamir's secret shares are — as McEliece and Sarwate observed in 1981 — a Reed–Solomon codeword.

This lab computes all of it exactly, in the page. Hamming [7,4,3] encodes and syndrome-decodes over F₂. Minimum distance is counted by encoding every message of each code and compared with the Singleton bound d ≤ n − k + 1. Reed–Solomon codes over F₁₁ are decoded with Berlekamp–Welch: it solves for an error-locator polynomial, divides, and re-encodes its answer to check it. Shamir 3-of-7 sharing over F_p, p = 2^61 − 1, runs through the same decoder, which corrects two cheating shareholders — and, for three that agree on a different polynomial, decodes with every check green to the wrong secret. What is modelled: the channel, the shareholders and the toy McEliece key (a Hamming code an attacker breaks in 16 tries, labelled as such). **Not production software — a teaching demo.**

## Exhibits

1. **Why codes** — the letter “C” sent as 8 bits and as a 3× repetition code; choose which bits the channel flips; a second flip in one group outvotes the truth.
2. **Hamming [7,4,3]** — the generator G = [I | P] and parity check H = [Pᵀ | I] as tables; flip bits; the syndrome names one flipped bit, and two flips are confidently “fixed” into the wrong codeword.
3. **Minimum distance** — six codes enumerated (Hamming, repetition, parity check, two Reed–Solomon codes, and k = n); weight distribution, d against n − k + 1, the MDS verdict, the rate k/n, and what d buys: e errors and s erasures together whenever 2e + s ≤ d − 1 (which equals n − k only for MDS codes).
4. **Reed–Solomon** — F₁₁, n = 10, k from 2 to 6; mark each symbol intact, erased or wrong; the 2e + s ≤ n − k budget; decoded, refused, or miscorrected (teaching mode: the page knows what was sent). The decoder refuses a received word that is not exactly n symbols, each a field element or an explicit erasure.
5. **Shamir as a code** — the dealer’s f₁(x) = 1234 + 5x + 7x² with t = 3, n = 7 — a fixed, published example for checking the arithmetic, not a random private sharing; honest shares, two arbitrary bad shares (corrected, both marked inconsistent with the decoded word) and three shares moved onto f₂ = f₁ + (x − 6)(x − 7) (decoded, every check green, secret 1276) side by side. Each case states whether it is inside the guarantee 2e ≤ n − t = 4, and the simulator’s knowledge of who changed a share is kept in its own column, apart from what the decoder finds.
6. **Codes in cryptography** — a toy McEliece (G′ = S·G·P over Hamming [7,4]) the owner decrypts and an attacker breaks by trying 16 messages; MixColumns’ 69 square submatrices all invertible over GF(2⁸), and its branch number 5 found by searching about 390,000 inputs, against an all-ones matrix that reaches 2. A legend gives each code on the page its [n, k, d], rate and correction budget, with links to the labs where it reappears (McEliece Gate, HQC Vault, Shamir Gate, VSS Gate, Storage Audit, AES Anatomy) — and says that nothing about the toy McEliece’s security carries over to the real scheme. Goppa codes and rank-metric codes are named as not built here.
7. **Challenge** — `def forge(oracle) -> dict:` in Python: play a coalition of cheating shareholders and make the combiner decode s + D.

## When to Use It

- To see why a syndrome names an error, and why a decoder with distance d corrects ⌊(d − 1)/2⌋.
- To see the Singleton bound met and missed, by counting rather than by proof.
- To see Shamir reconstruction as Reed–Solomon decoding — and what that buys against cheating shareholders.
- **Do NOT** read a successful decoding as authentication: exhibit 05. An error-correcting combiner identifies inconsistent shares; it does not prove who sent them or that the result is the dealer’s secret.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-code-design-atlas/

## What Can Go Wrong

Beyond half the minimum distance a decoder may refuse, or it may return a different valid codeword — and re-encoding cannot tell, because the wrong answer is itself a codeword. Two flips miscorrect Hamming; three coordinated shareholders move a Shamir secret past a Berlekamp–Welch combiner.

## Real-World Usage

- Reed and Solomon (1960) introduced the codes as polynomial evaluations over a finite field; McEliece and Sarwate (1981) showed that Shamir’s 1979 shares are their codewords, so reconstruction can correct bad shares.
- McEliece (1978) built public-key encryption on hiding a Goppa code; Berlekamp, McEliece and van Tilborg (1978) showed decoding a general linear code is NP-complete.
- Daemen and Rijmen (2002) chose AES’s MixColumns so that its branch number is 5, the maximum for a 4 × 4 matrix, which bounds every differential and linear trail through two rounds.

## How to Run Locally

```bash
npm ci
npm run dev          # http://localhost:5173/crypto-lab-code-design-atlas/
npm test             # unit tests (Vitest)
npm run test:e2e:all # accessibility gate + claims suite (Playwright, builds first)
npm run test:python  # native Python kit and shared fixtures
npm run test:mutations
npm run test:student-mutations
```

## Build & Verify

- **Unit tests (Vitest): 36 tests in 5 files** — the brief’s acceptance checks written out: A (Hamming rows, weight distribution {0:1, 3:7, 4:7, 7:1}, d = 3, every single error corrected), B (Reed–Solomon [10,2] over F₁₁ has d = 9), C (two bad shares located at x = 1, 2, secret 1234), C2 (three shares from f₂ decode consistently to 1276, naming the honest shares 4 and 5); Berlekamp–Welch at every error pattern within the radius, with erasures; refusals for n > p, repeated points and k outside 1…n or not an integer; refusals of a received word one symbol short or long and of entries that are not field elements (review C1 — an explicit null is the only way to mark a lost symbol); invariant 3 — the re-encoding check rejects a corrupted locator inside the radius and cannot catch a miscorrection beyond it; GF(2⁸) against FIPS 197 (57·83 = c1, MixColumns db 13 53 45 → 8e 4d a1 bc); the toy McEliece; the Challenge game, its fail-closed paths and shared fixtures; the reading list.
- **Native Python kit: 14 tests** — the same game with an independently written Berlekamp–Welch decoder, which must agree with the page’s on 16 recorded share vectors; the brief’s fixtures C and C2; the worked program and control; an oracle that offers `shares` and nothing else in a separate process; caught misuse; async programs; the 4-second limit and the `run_game.py` command. Passes on Python 3.14.
- **Claims suite (Playwright): 23 tests** — eight displayed-claim tests that re-derive the page from the evidence each exhibit publishes (the majority vote; Hamming codewords from the brief’s generator rows and nearest-codeword decoding; every listed code enumerated in the test; every polynomial of degree < k searched by brute force where Reed–Solomon decodes, miscorrects or refuses; G′ = S·G·P and GF(2⁸) determinants of all 69 minors recomputed; the rate/distance/correction legend and its links re-derived; the guarantee boundary 2e ≤ n − t counted per Shamir case and the decoder’s “inconsistent” kept apart from the simulator’s truth; and the negative-claim fixture with Shamir’s arithmetic redone in BigInt), the reading section, and the Challenge’s identity, exact runs, fail-closed paths, lifecycle, sharing and accessibility states.
- **Maintenance controls: 20 tests** on the workflow, pinning and provenance, run before every build.
- **Mutation ledgers: 36 of 36 killed** — 24 in `scripts/mutate.mjs`, including the brief’s four (a syndrome from G instead of H, an error locator one degree short, distance over the generator rows only, the re-encoding check removed), canned verdicts in the Reed–Solomon and Shamir exhibits, both §4.1d bites, an accessibility bite, a radius that ignores erasures, a wrong GF(2⁸) polynomial, a search that skips weight-2 inputs, a McEliece owner who forgets the permutation, and seven from the 2026-12-31 review (a short received word decoded as a shorter code, a non-integer k, a symbol ≥ p reduced silently, the Shamir guarantee off by one, a correction budget of n − k for every code, Hamming’s distance taken as its Singleton bound, MixColumns’ distance from the wrong matrix); and 12 in `mutations/check-student-challenge.mjs` (inverted scorer, a target without the shift, a combiner that never sees your shares, a wider code that is not wider, a second look, arguments, sticky failure, out-of-range values, wrong positions, an answer before a look, honest shares at the wrong points, the random source). Evidence in `mutations/observed.json` and `docs/evidence/student-challenge-mutations.json`.
- **Accessibility gate: 4 full-drive tests** — axe-core WCAG 2.1 A/AA, arithmetic and non-text contrast, reflow at 380px, scroll-region and focus oracles over every driven state in dark and light.

## Claim-to-evidence table

The full table is in [claims.md](claims.md).

## Negative claim

> Within its radius the decoder found the two bad shares and recovered the secret. It identifies inconsistent shares; it does not authenticate shareholders or establish who lied on purpose — and with one more bad share it confidently returns the wrong secret.

Evidence fixture (exhibit 05): fixture C (shares 1 and 2 arbitrary) decodes green, both named, secret 1234; fixture C2 beside it (shares 1, 2 and 3 from f₂ = f₁ + (x − 6)(x − 7)) decodes with every combiner check green — locator found, degree below 3, re-encoding within 2 of the shares — to **DECODED — AND THE WRONG SECRET**, 1276, marking the shares of honest shareholders 4 and 5 as inconsistent with the decoded word.

## Outside review (2026-12-31)

An outside source review raised three findings (C1 received-word validation, C2 the theorem boundary and “inconsistent” wording, C3 a curriculum legend). Each was checked against the code and the sources before anything changed; what was done and why, with the evidence, is in [docs/review-2026-12-31.md](docs/review-2026-12-31.md).

## Notes on the brief

The brief is in [docs/brief.md](docs/brief.md); its module names (`code/bw.ts`, `shamir/asrs.ts`) became `src/code/rs.ts` (Berlekamp–Welch with its final check split out as `finishDecode`) and `src/code/scenarios.ts`. Exhibit numbering follows the brief: Shamir is exhibit 05. The decoder runs on the main thread: the largest job, the MDS search, takes well under a second, so no worker was needed. The DOI checks are in [docs/doi-verification.json](docs/doi-verification.json).

## Performance

Every exhibit computes on demand in milliseconds, except the MDS search (about 390,000 inputs for each of two matrices), which runs when its button is pressed.

## Non-goals

Designs, graphs, list decoding (Sudan, Guruswami–Sudan), algebraic-geometry codes, Goppa codes (an extension point in `src/code/mceliece.ts`), rank-metric codes (see the Rank Metric lab), fast decoders, and verifiable secret sharing.

## Further Reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Error-correcting codes.** Richard W. Hamming, “Error Detecting and Error Correcting Codes,” Bell System Technical Journal 29(2), 1950, pp. 147–160. [doi:10.1002/j.1538-7305.1950.tb00463.x](https://doi.org/10.1002/j.1538-7305.1950.tb00463.x). Why codes: The paper that began error-correcting codes: redundant parity bits that let a machine find and repair a wrong bit instead of stopping. Hamming [7,4,3]: The single-error-correcting code with seven bits for four: each parity check covers a different set of positions, so the pattern of failed checks names the flipped bit. Minimum distance: Introduces the distance between words that now bears his name, and the rule that a code with distance 2e + 1 corrects e errors.
- **Reed–Solomon codes.** Irving S. Reed and Gustave Solomon, “Polynomial Codes Over Certain Finite Fields,” Journal of the Society for Industrial and Applied Mathematics 8(2), 1960, pp. 300–304. [doi:10.1137/0108018](https://doi.org/10.1137/0108018). Reed–Solomon: Messages become polynomials over a finite field and are sent as their values at many points; any k values determine the polynomial, which is where the code’s distance comes from.
- **The Singleton bound.** Richard C. Singleton, “Maximum Distance q-nary Codes,” IEEE Transactions on Information Theory 10(2), 1964, pp. 116–118. [doi:10.1109/TIT.1964.1053661](https://doi.org/10.1109/TIT.1964.1053661). Minimum distance: Proves that a code of length n with q^k codewords has distance at most n − k + 1, and studies the codes that reach it — the codes now called MDS.
- **Secret sharing.** Adi Shamir, “How to Share a Secret,” Communications of the ACM 22(11), 1979, pp. 612–613. [doi:10.1145/359168.359176](https://doi.org/10.1145/359168.359176). Shamir as a code: The threshold scheme: the secret is the constant term of a random polynomial of degree t − 1, and each share is one of its values. Challenge: The sharing each game deals: a fresh random polynomial of degree 2 over the field of integers modulo 2^31 − 1.
- **Shamir as a code.** Robert J. McEliece and Dilip V. Sarwate, “On Sharing Secrets and Reed–Solomon Codes,” Communications of the ACM 24(9), 1981, pp. 583–584. [doi:10.1145/358746.358762](https://doi.org/10.1145/358746.358762). Shamir as a code: Observes that Shamir’s shares form a Reed–Solomon codeword, so combining shares is decoding, and a combiner with a decoder corrects up to half the redundancy in bad shares. Challenge: The combiner the game attacks: Reed–Solomon decoding of all the shares, which corrects at most half the redundancy and returns the closest codeword when there is more.
- **Beyond the radius.** Aggelos Kiayias and Moti Yung, “Cryptographic Hardness Based on the Decoding of Reed–Solomon Codes,” ICALP 2002, LNCS 2380, pp. 232–243. [doi:10.1007/3-540-45465-9_21](https://doi.org/10.1007/3-540-45465-9_21). Reed–Solomon: Beyond half the distance, recovering the polynomial from too many wrong values is believed hard, and they build cryptography on that assumption — the region where this exhibit’s decoder refuses or miscorrects.
- **Decoding is hard.** Elwyn R. Berlekamp, Robert J. McEliece and Henk C. A. van Tilborg, “On the Inherent Intractability of Certain Coding Problems,” IEEE Transactions on Information Theory 24(3), 1978, pp. 384–386. [doi:10.1109/TIT.1978.1055873](https://doi.org/10.1109/TIT.1978.1055873). Minimum distance: Shows that decoding a general linear code is NP-complete — the hard problem that code-based cryptography rests on. Codes in cryptography: Why McEliece’s attacker is stuck: without the hidden structure, decoding a general linear code is NP-complete.
- **Distance is hard.** Alexander Vardy, “The Intractability of Computing the Minimum Distance of a Code,” IEEE Transactions on Information Theory 43(6), 1997, pp. 1757–1766. [doi:10.1109/18.641542](https://doi.org/10.1109/18.641542). Minimum distance: Proves that computing the minimum distance of a general linear code is NP-hard, so beyond small codes the distance has to be proved, not counted as this exhibit does.
- **Code-based encryption.** Robert J. McEliece, “A Public-Key Cryptosystem Based on Algebraic Coding Theory,” DSN Progress Report 42-44, Jet Propulsion Laboratory, 15 April 1978, pp. 114–116. [JPL IPN Progress Report 42-44](https://ipnpr.jpl.nasa.gov/progress_report/42-44/44N.html). Codes in cryptography: The first code-based public-key system: publish a scrambled, permuted generator of a binary Goppa code, and encrypt by adding deliberate errors that only the owner can correct.
- **MDS diffusion.** Joan Daemen and Vincent Rijmen, The Design of Rijndael: AES — The Advanced Encryption Standard, Springer, 2002. [doi:10.1007/978-3-662-04722-4](https://doi.org/10.1007/978-3-662-04722-4). Codes in cryptography: The wide trail strategy: MixColumns has branch number 5, the most a 4 × 4 matrix can have, because the code it generates with the identity is MDS.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Shamir Gate](https://systemslibrarian.github.io/crypto-lab-shamir-gate/)
- [McEliece Gate](https://systemslibrarian.github.io/crypto-lab-mceliece-gate/)
- [Rank Metric](https://systemslibrarian.github.io/crypto-lab-rank-metric/)
- [Syndrome Hints](https://systemslibrarian.github.io/crypto-lab-syndrome-hints/)
- [Pseudorandom Code](https://systemslibrarian.github.io/crypto-lab-pseudorandom-code/)

<!-- END GENERATED RELATED DEMOS -->

## Challenge and Python kit

The final tab uses the shared Challenge component and self-hosted Pyodide. You are a coalition of shareholders; your Python `forge(oracle)` calls `oracle.shares()` once and returns new values for the shares you hold. You win when the Berlekamp–Welch combiner decodes successfully to s + D.

- **One share of seven, two shares of seven:** inside the radius 2 — success 0.
- **Three shares of seven:** move onto f + c(x − 6)(x − 7) — success 1.
- **Three shares of nine:** the radius is 3 — success 0.

Download `code-design-atlas-python-kit.zip` from the panel for `oracle.py`, `run_game.py`, the starter, worked solutions, shared fixtures and native tests. The contract and derivations are in [docs/attack-challenge.md](docs/attack-challenge.md).

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
