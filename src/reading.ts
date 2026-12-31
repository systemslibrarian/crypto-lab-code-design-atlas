import {
  readingEntries,
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string | null;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Scope & sources panel and the Challenge card also point at papers from inside their own
 * panels. They name each paper by its DOI (or official source) in the Further reading list, with
 * the short name the card's links show. */

const HAMMING = '10.1002/j.1538-7305.1950.tb00463.x';
const RS = '10.1137/0108018';
const SINGLETON = '10.1109/TIT.1964.1053661';
const SHAMIR = '10.1145/359168.359176';
const MS = '10.1145/358746.358762';
const KY = '10.1007/3-540-45465-9_21';
const BMVT = '10.1109/TIT.1978.1055873';
const VARDY = '10.1109/18.641542';
const MCELIECE = 'https://ipnpr.jpl.nasa.gov/progress_report/42-44/44N.html';
const RIJNDAEL = '10.1007/978-3-662-04722-4';
const SHORT_NAMES: Readonly<Record<string, string>> = {
  [HAMMING]: 'Hamming (BSTJ 1950)',
  [RS]: 'Reed and Solomon (J. SIAM 1960)',
  [SINGLETON]: 'Singleton (IEEE TIT 1964)',
  [SHAMIR]: 'Shamir (CACM 1979)',
  [MS]: 'McEliece and Sarwate (CACM 1981)',
  [KY]: 'Kiayias and Yung (ICALP 2002)',
  [BMVT]: 'Berlekamp, McEliece and van Tilborg (IEEE TIT 1978)',
  [VARDY]: 'Vardy (IEEE TIT 1997)',
  [MCELIECE]: 'McEliece (DSN Progress Report 1978)',
  [RIJNDAEL]: 'Daemen and Rijmen, The Design of Rijndael (2002)',
};

const keyOf = (record: ReadingRecord): string => record.doi ?? record.officialSource ?? '';

function paperFromList(key: string): ReadingPaper {
  const record = READING_LIST.find((entry) => keyOf(entry) === key);
  const short = SHORT_NAMES[key];
  if (!record || !short) throw new Error(`An exhibit cites ${key}, which is not in src/reading.json.`);
  return {
    ...(record.doi ? { doi: record.doi } : { url: record.officialSource }),
    cite: record.citation.replace(/\.$/, ''),
    short,
    library: record.catalogId ?? key,
    checkedUtc: record.checkedUtc,
  };
}

/** Exhibit id (an element id on the page) to the Further reading entries its panel cites, with the
 * panel's own sentence. The same sentences, each after its exhibit label, make up those entries'
 * notes in src/reading.json. */
export const EXHIBIT_NOTES = {
  'panel-why': [
    { paper: HAMMING, why: 'The paper that began error-correcting codes: redundant parity bits that let a machine find and repair a wrong bit instead of stopping.' },
  ],
  'panel-hamming': [
    { paper: HAMMING, why: 'The single-error-correcting code with seven bits for four: each parity check covers a different set of positions, so the pattern of failed checks names the flipped bit.' },
  ],
  'panel-distance': [
    { paper: HAMMING, why: 'Introduces the distance between words that now bears his name, and the rule that a code with distance 2e + 1 corrects e errors.' },
    { paper: SINGLETON, why: 'Proves that a code of length n with q^k codewords has distance at most n − k + 1, and studies the codes that reach it — the codes now called MDS.' },
    { paper: BMVT, why: 'Shows that decoding a general linear code is NP-complete — the hard problem that code-based cryptography rests on.' },
    { paper: VARDY, why: 'Proves that computing the minimum distance of a general linear code is NP-hard, so beyond small codes the distance has to be proved, not counted as this exhibit does.' },
  ],
  'panel-rs': [
    { paper: RS, why: 'Messages become polynomials over a finite field and are sent as their values at many points; any k values determine the polynomial, which is where the code’s distance comes from.' },
    { paper: KY, why: 'Beyond half the distance, recovering the polynomial from too many wrong values is believed hard, and they build cryptography on that assumption — the region where this exhibit’s decoder refuses or miscorrects.' },
  ],
  'panel-shamir': [
    { paper: SHAMIR, why: 'The threshold scheme: the secret is the constant term of a random polynomial of degree t − 1, and each share is one of its values.' },
    { paper: MS, why: 'Observes that Shamir’s shares form a Reed–Solomon codeword, so combining shares is decoding, and a combiner with a decoder corrects up to half the redundancy in bad shares.' },
  ],
  'panel-links': [
    { paper: MCELIECE, why: 'The first code-based public-key system: publish a scrambled, permuted generator of a binary Goppa code, and encrypt by adding deliberate errors that only the owner can correct.' },
    { paper: BMVT, why: 'Why McEliece’s attacker is stuck: without the hidden structure, decoding a general linear code is NP-complete.' },
    { paper: RIJNDAEL, why: 'The wide trail strategy: MixColumns has branch number 5, the most a 4 × 4 matrix can have, because the code it generates with the identity is MDS.' },
  ],
  challenge: [
    { paper: SHAMIR, why: 'The sharing each game deals: a fresh random polynomial of degree 2 over the field of integers modulo 2^31 − 1.' },
    { paper: MS, why: 'The combiner the game attacks: Reed–Solomon decoding of all the shares, which corrects at most half the redundancy and returns the closest codeword when there is more.' },
  ],
} as const;

/** The exhibit names that head each note in the Further reading list. */
export const EXHIBIT_LABELS: Readonly<Record<keyof typeof EXHIBIT_NOTES, string>> = {
  'panel-why': 'Why codes',
  'panel-hamming': 'Hamming [7,4,3]',
  'panel-distance': 'Minimum distance',
  'panel-rs': 'Reed–Solomon',
  'panel-shamir': 'Shamir as a code',
  'panel-links': 'Codes in cryptography',
  challenge: 'Challenge',
};

const EXHIBIT_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((key) => [key, paperFromList(key)])),
  exhibits: EXHIBIT_NOTES,
  labels: EXHIBIT_LABELS,
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(EXHIBIT_READING, id, card);
}

/** The papers the exhibits cite, each with its exhibit notes. */
export function readingSources() {
  return readingEntries(EXHIBIT_READING);
}
