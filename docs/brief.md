# Build brief — crypto-lab-code-design-atlas

Written 23 November 2026; revised the same day after an external review (corrections are built into the text). Paste this whole file to the coding agent, or save it as `brief.md` in the new
repo. It is self-contained apart from `_MASTER-TEMPLATE.md`, which must be in the repo root (or
readable at `audits/_MASTER-TEMPLATE.md` in the crypto-lab catalog repo).

> **STATUS: READY — build after the PRE-FLIGHT checks and the items marked "confirm".**

> **NOTE: the catalog cluster behind this proposal (313 papers) is mostly pure coding theory and combinatorial designs. This brief scopes a foundations lab that links existing code-based and secret-sharing labs; designs and strongly regular graphs are left out.**

**Where this lab came from.** The owner's Master Catalog (Google Sheet "00 - Master Catalog - All
Crypto Papers") was matched against all 264 Crypto Lab labs on 23 November 2026. 313 papers in the
owner's library matched no existing lab well and were grouped automatically under
"Proposed: Code & Design Atlas" (see the catalog's **Proposed New Labs** tab and the packet file
"CL packets - Proposed new labs"). That grouping is loose. Build from the canonical sources below,
not from the whole group.

**Using the owner's papers.** The sources below are in the Master Catalog with Paper IDs, DOIs and
Google Drive links; your session has Drive access — read them there to fill gaps and to confirm
every fact this brief tells you to confirm. Some copies are paywalled or institution-licensed:
use what you learn from them, cite them by title and DOI, quote at most a sentence where exact
wording matters, and never copy text, figures, tables or the PDFs themselves into the repo or the
README. Figures and tables from the papers may be recreated from the underlying concepts and the
lab's own computed data, in the lab's own design. Do not trace or replicate a paper's figure
layout, labels, or styling. Sources marked "not in the library" must be obtained from the
publisher; if you cannot reach one, say so in your report and do not reconstruct its content from
memory.

---

## KICKOFF (read this first)

Build a new Crypto Lab browser demo (Vite + TypeScript, static site, no backend) in the
repository **`crypto-lab-code-design-atlas`**.

Read `_MASTER-TEMPLATE.md` in full and treat it as the BINDING spec for build, teaching, look,
accessibility, README and deploy. If `audits/kickoff.md` has been given to you, it governs how you
work inside this repo. This brief supplies only the demo-specific facts and the acceptance checks.
Where the template and this brief disagree on build/teach/look/a11y, the template wins. Where this
brief states cryptographic facts, check them against the cited primary source and by computation;
if you find one wrong, do not silently deviate: write "Brief said X; that is wrong because Y
(source or computation)" in your report and build the correct thing.

Build to every standard in the template, in its order: §1 Build, §3 Look, §2 Teach,
§4 Accessibility (including §4.1a setup rules, §4.1b claims suite, §4.1c mutation discipline run
from a script, §4.1d negative claim, §4.1e zero-test guard), §5 README, §6 Deploy with §6.1 and §6.2.

Hard rules (from the template; repeated because they are the ones that get broken): real
computation only, never a canned or simulated verdict; honest scoping in the page and the README;
do NOT weaken a gate to get a green run; if something cannot pass honestly, leave it failing and
say so. Do not touch the shared catalog files. Copy the top bar from an existing lab. Copy the
accessibility gate and `claims.spec.ts` shape from `crypto-lab-schnorr-forge` and rewrite every
lab-specific passage. Tests are written from the expected outcomes in this brief and the cited
sources, never from your own implementation's output; a mutation must break the mechanism behind a
verdict, not the flag that displays it.

When done, report: one-line summary with the test count; the mutation ledger (each mutation,
killed or not); every "confirm" item below with what the source actually says; confirmation that
grouping / auto-merge / PR gate / workflow_dispatch are all present; and the card metadata listed
at the end of this brief.

---

## BATCH-WIDE REQUIREMENTS (apply to every lab in this batch)

1. **Claim-to-evidence table** in the README and in a `claims.md`: claim | execution mode (computed / simulated model / text only) | evidence (test name) | source (section/page) | interpretation limit.
2. **Split the tests:** deterministic correctness; source KATs; property tests; statistical demonstrations. Only the first three gate CI. Statistical results are displayed with N and a 95% confidence interval and never used as flaky pass/fail cut-offs.
3. **Randomness:** the UI uses `crypto.getRandomValues`; tests inject a deterministic seeded RNG through an interface. Test seeding must never leak into the shipped default (a test asserts the default RNG is the cryptographic one).
4. **Exact encodings:** state the byte encoding of every hash/HMAC input, transcript, group element, integer and domain-separation label, in the code comments and the README.
5. **Independent oracle:** every "brief author's computation" is reproduced by a concrete independent route — a published vector, a second algorithm, an algebraic invariant, or a separately written reference in the test — and is never the only oracle.
6. **Boundaries:** subgroup/on-curve checks, canonical encodings, strict parsing and domain-separated transcript hashes wherever group elements, signatures or ciphertexts cross a module boundary.
7. **Threat-model line on every attack exhibit:** attacker inputs, oracle access, trusted components, success event, and what the exhibit does not establish.
8. **Units:** report trials, queries, samples and operations as separate, named quantities.
9. **No stochastic ordering assertions** ("A must be lower than B") unless a theorem guarantees them; use fixed fixtures or estimates with uncertainty.
10. **Wording:** never "secure" from a browser trial. Use "passed this check", "observed in this experiment", or "no distinguisher found within this budget". A timeout is "not completed within the budget".
11. **Figures:** may be recreated from the papers' concepts and the lab's own computed data, in the lab's own design; never trace a paper's layout, labels or styling.

---

## NEW DEMO BRIEF

- Repo name:         crypto-lab-code-design-atlas
- Short name (H1):   Code & Design Atlas
- Subtitle:          Linear codes · minimum distance · Reed–Solomon · Shamir as a code
- One-liner:         Browser-based coding theory for cryptographers — Hamming and Reed–Solomon codes with generator and parity-check matrices, minimum distance measured by enumeration, the Singleton bound met by MDS codes, and Shamir secret sharing revealed as Reed–Solomon encoding side by side
- Concept to teach:  Error-correcting codes sit under code-based encryption, secret sharing and MDS diffusion layers. A few ideas — generator matrix, minimum distance, the Singleton bound — explain why McEliece, Shamir and AES MixColumns work.
- Primitives/spec:   MacWilliams & Sloane, The Theory of Error-Correcting Codes (NOT in library). R. McEliece, D. Sarwate, "On Sharing Secrets and Reed-Solomon Codes", Comm. ACM 1981 (in the intake folder). Library: "Cryptographic Hardness based on the Decoding of Reed-Solomon Codes" (EP2007-0153).
- Accent (--accent): #f5ea47   (assigned centrally for this batch of 25 to differ from every accent recorded in the crypto-lab corpus on 23 November 2026; confirm against the live catalog and neighbouring cards)
- Favicon emoji:     🧩
- In scope:          see SCOPE below
- Non-goals:         see SCOPE below

GitHub "About" line: use the one-liner above.

---

## PRE-FLIGHT (verify, do not assume)

1. Confirm the repository name is free under `systemslibrarian` and no catalog card is titled
   "Code & Design Atlas".
2. In the catalog repo, search `CATALOG.md`, `corpus/labs.jsonl` and the lab READMEs for
   `linear code`, `Reed-Solomon`, `minimum distance`, `Singleton`, `Hamming`. If an existing lab already teaches this lab's core
   mechanism, STOP and report which lab and which panel — do not build a duplicate.
3. Labs the brief author expects to be neighbours (link the ones that exist under Related Demos,
   and do not re-teach what they already teach):
   - Rank Metric (`crypto-lab-rank-metric`)
   - McEliece Gate (`crypto-lab-mceliece-gate`)
   - Pseudorandom Code (`crypto-lab-pseudorandom-code`)
   - Shamir Gate (`crypto-lab-shamir-gate`)
   - Syndrome Hints (`crypto-lab-syndrome-hints`)
   - MDS Matrix Forge (proposed in this same batch; may not exist yet)
4. Playwright port: ask the catalog tool (`node tools/port-sync.js` in the catalog repo). If you
   cannot reach the catalog repo, stop and ask the owner for a port. Never 4173.

---

## SOURCES AND WHAT EACH IS FOR

In the owner's Master Catalog (rows marked "intake (new)" were supplied on 23 November 2026 and sit in the Drive folder "04 - Upload New Papers Here" until catalogued):

| Paper ID | Title | Year | Venue | DOI | Copy |
|---|---|---|---|---|---|
| EP2007-0153 | Cryptographic Hardness based on the Decoding of Reed-Solomon Codes | 2007 | Automata, Languages and Programming | 10.1007/3-540-45465-9_21 | [Drive](https://drive.google.com/file/d/19BOmZw-psyd95m6S-mgRuCZe3Qj8RBDa/view?usp=drivesdk) |
| intake (new) | On Sharing Secrets and Reed-Solomon Codes (McEliece, Sarwate) | 1981 | Comm. ACM 24(9) | 10.1145/358746.358762 | [Drive](https://drive.google.com/file/d/1sQnN_PjXHe84mEZHzs2DtxaKOm7sdJYO/view?usp=drivesdk) |

Not in the library (obtain from the publisher; cite by title, authors, venue, year):
- MacWilliams–Sloane

---

## FACTS (write tests from these, not from your code)

1. **Linear [n, k, d] code**: generator G (k×n), parity check H with G·H^T = 0; d = minimum nonzero weight.
2. **Singleton bound** d ≤ n − k + 1; MDS codes meet it; RS codes over F_q (n ≤ q) are MDS.
3. **Shamir = RS:** shares of a degree-(t−1) polynomial f at evaluation points 1…n (the secret point x = 0 is not transmitted) form a codeword of the [n, t] Reed–Solomon code on that evaluation set. Reconstruction is erasure decoding; within the unique-decoding radius ⌊(n − t)/2⌋, Berlekamp–Welch recovers f and locates the inconsistent shares (McEliece–Sarwate).
4. **Beyond the radius** a decoder may fail OR miscorrect to a different valid codeword. Re-encoding the output cannot detect a miscorrection, because the wrong answer is itself a valid codeword.
5. **k = n** is a valid [n, n, 1] code with no redundancy; correction needs k < n.

---

## SCOPE

In scope, as exhibits in this order:

1. **Why codes.** Plain intro.
2. **Hamming [7,4,3]:** encode, flip a bit, syndrome-decode.
3. **Minimum distance** by enumeration with weight distribution.
4. **Reed–Solomon over F_p:** encode, erase, correct (Berlekamp–Welch).
5. **Shamir as RS:** same polynomial, same decoder; cheating shareholders corrected.
6. **Links:** McEliece (hidden code), MDS layers, rank-metric.

Non-goals (say so on the page and in the README): designs, graphs, list decoding, algebraic-geometry codes.

---

## SECURITY / CORRECTNESS INVARIANTS

1. All arithmetic exact over F_p / F_2.
2. Minimum distance computed by enumeration (feasible sizes) and compared with the bound.
3. Decoder output is re-encoded and checked for consistency within the radius; the page states that this check cannot catch a miscorrection beyond it.

If an invariant conflicts with a feature, the invariant wins.

---

## ARCHITECTURE

`code/linear.ts`, `code/hamming.ts`, `code/rs.ts`, `code/bw.ts`, `shamir/asrs.ts`. Pure modules with no DOM under `src/`, UI under `src/ui/`, long runs in a cancellable
worker with a time budget ("not finished within the budget" is never reported as a result).

---

## UI AND VISUAL SEMANTICS

Follow §3. Matrices as tables; codeword with error positions marked by glyph + label. State is never carried by colour alone (icon + text + colour); layout stacks
below 640px; plain-language "what is this / why it matters" intro before any number or hex.

---

## EDGE CASES (each fails closed and teaches via its message)

- Errors beyond the unique-decoding radius: the decoder may fail or return a different valid codeword; the page says which happened only when the true codeword is known (teaching mode), and never claims re-encoding proves correctness.
- n > p for RS: refused.
- k = n: allowed as a code with no redundancy; correction features disabled with the reason.

---

## EXTENSION SEAMS (shape now, do not build)

Goppa codes. Mark each with `// [extension] point` and name it on the page as "not built here".

---

## ACCEPTANCE CHECKS — expected outcomes, derived independently of any implementation

Values marked "brief author's computation" were computed in Python from the definitions stated
here; reproduce them with your own code. Any value labelled "confirm" must be checked against the
named source before it becomes a test.

Brief author's computation:
**A. Hamming:** generator rows 1000110, 0100101, 0010011, 0001111; weight distribution {0:1, 3:7, 4:7, 7:1}; d = 3; every single-bit error corrected.
**B. RS over F_11,** evaluation points 1…10, k = 2: minimum distance 9 = n − k + 1 (enumerated).
**C. Shamir as RS:** t = 3, n = 7 over F_p (p = 2^61 − 1), f1(x) = 1234 + 5x + 7x², shares at x = 1…7. With shares at x = 1, 2 replaced by arbitrary wrong values, Berlekamp–Welch (e = 2) recovers f1, secret 1234, error positions {1, 2}.
**C2. Deterministic miscorrection:** let f2 = f1 + (x − 6)(x − 7). Replace the shares at x = 1, 2, 3 with f2(1), f2(2), f2(3). The received word agrees with f2 on 5 positions and with f1 on 4, so the decoder returns f2, secret f2(0) = 1276, error positions {4, 5}; re-encoding f2 is consistent. The test asserts this and the page teaches the limit.
**D. Mutations:** (1) syndrome uses G instead of H; (2) BW error-locator degree off by one; (3) distance computed over generator rows only; (4) re-encoding check removed within the radius (killed by C with a corrupted locator).
**E. Fail-closed named tests:** each EDGE CASE; invariant 3.
**E2. Added after the outside review of 2026-12-31 (docs/review-2026-12-31.md), expected values by hand:** over F₁₁ with points 1…10 and k = 4, a received word of 9 or 11 symbols is refused (not decoded as a shorter code); the same 9 symbols plus an explicit null decode with erasure {10} and radius ⌊(9 − 4)/2⌋ = 2; an entry that is a JavaScript number, undefined, 11 or −1 is refused; k = 2.5, NaN or ∞ is refused. Shamir fixture C has e = 2 changed shares, inside the guarantee 2·2 ≤ 7 − 3; fixture C2 has e = 3, beyond it (2·3 > 4). Hamming [7,4,3] corrects 2e + s ≤ d − 1 = 2, less than n − k = 3; MixColumns' [8,4,5] corrects 2e + s ≤ 4.

---

## NEGATIVE CLAIM (§4.1d)

Claim, scoped to the construction on the page: **"Within its radius the decoder found the two bad shares and recovered the secret. It identifies inconsistent shares; it does not authenticate shareholders or establish who lied on purpose — and with one more bad share it confidently returns the wrong secret."**

Evidence fixture: Exhibit 5: fixture C (2 bad shares) decodes green with positions named; fixture C2 beside it decodes "successfully" to 1276, `DECODED — AND THE WRONG SECRET`.

The three §4.1d assertions go in `e2e/claims.spec.ts`. Bite tests: delete the negative-claim text
and assertion 3 must fail; break a check inside the fixture and assertion 2 must fail.

---

## README NOTES

Follow §5. "What It Is" names the exact primitives, the security model, what is real vs modelled,
and "not production software — a teaching demo". "When to Use It" includes at least one "do NOT".
"What Can Go Wrong" is the concept line. "Real-World Usage": only what a cited primary source
states, with dates. "Build & Verify": test count, the KATs above, the mutation ledger summary, and
the a11y gate. Credit papers by title, authors and DOI, linking publisher pages, never PDF copies.
Note the scoping.

---

## CARD METADATA TO REPORT BACK (for the catalog session; do not edit the catalog yourself)

Title: Code & Design Atlas. Subtitle as above. Suggested category: the math-foundations category (check CATEGORIES). Suggested level:
intermediate. Chips: only what the source actually implements. Accent #f5ea47. After the
lab is live, the catalog session should rerun the Master Catalog lab match so the "Proposed:
Code & Design Atlas" papers move to this lab.

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
