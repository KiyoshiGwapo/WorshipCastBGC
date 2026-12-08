/**
 * Canonical order of the 66 books of the Protestant Bible.
 * Used when importing a translation and when sorting search results.
 */
export interface CanonicalBook {
  book: string;
  position: number;
  /** Common abbreviations, upper-cased, accepted by the reference parser. */
  aliases: string[];
}

const RAW_BOOKS: Array<[string, string[]]> = [
  ['Genesis', ['GEN', 'GE', 'GN']],
  ['Exodus', ['EXO', 'EX', 'EXOD']],
  ['Leviticus', ['LEV', 'LV']],
  ['Numbers', ['NUM', 'NU', 'NM']],
  ['Deuteronomy', ['DEU', 'DEUT', 'DT']],
  ['Joshua', ['JOS', 'JOSH']],
  ['Judges', ['JDG', 'JUDG', 'JG']],
  ['Ruth', ['RUT', 'RU']],
  ['1 Samuel', ['1SA', '1SAM', '1S']],
  ['2 Samuel', ['2SA', '2SAM', '2S']],
  ['1 Kings', ['1KI', '1KGS', '1K']],
  ['2 Kings', ['2KI', '2KGS', '2K']],
  ['1 Chronicles', ['1CH', '1CHR', '1CHRON']],
  ['2 Chronicles', ['2CH', '2CHR', '2CHRON']],
  ['Ezra', ['EZR', 'EZRA']],
  ['Nehemiah', ['NEH', 'NE']],
  ['Esther', ['EST', 'ES']],
  ['Job', ['JOB', 'JB']],
  ['Psalms', ['PSA', 'PS', 'PSALM', 'PSALMS', 'PSS']],
  ['Proverbs', ['PRO', 'PROV', 'PR']],
  ['Ecclesiastes', ['ECC', 'ECCL', 'EC']],
  ['Song of Solomon', ['SNG', 'SONG', 'SOL', 'CANTICLES']],
  ['Isaiah', ['ISA', 'IS']],
  ['Jeremiah', ['JER', 'JE']],
  ['Lamentations', ['LAM', 'LA']],
  ['Ezekiel', ['EZK', 'EZEK', 'EZE']],
  ['Daniel', ['DAN', 'DA', 'DN']],
  ['Hosea', ['HOS', 'HO']],
  ['Joel', ['JOL', 'JOEL']],
  ['Amos', ['AMO', 'AM']],
  ['Obadiah', ['OBA', 'OBAD', 'OB']],
  ['Jonah', ['JON', 'JONAH']],
  ['Micah', ['MIC', 'MI']],
  ['Nahum', ['NAM', 'NAH']],
  ['Habakkuk', ['HAB', 'HB']],
  ['Zephaniah', ['ZEP', 'ZEPH', 'ZP']],
  ['Haggai', ['HAG', 'HG']],
  ['Zechariah', ['ZEC', 'ZECH', 'ZCH']],
  ['Malachi', ['MAL', 'ML']],
  ['Matthew', ['MAT', 'MATT', 'MT']],
  ['Mark', ['MRK', 'MARK', 'MK']],
  ['Luke', ['LUK', 'LUKE', 'LK']],
  ['John', ['JHN', 'JOHN', 'JN']],
  ['Acts', ['ACT', 'AC', 'ACTS']],
  ['Romans', ['ROM', 'RO', 'RM']],
  ['1 Corinthians', ['1CO', '1COR', '1C']],
  ['2 Corinthians', ['2CO', '2COR', '2C']],
  ['Galatians', ['GAL', 'GA']],
  ['Ephesians', ['EPH', 'EP']],
  ['Philippians', ['PHP', 'PHIL', 'PHI']],
  ['Colossians', ['COL', 'CO']],
  ['1 Thessalonians', ['1TH', '1THESS', '1T']],
  ['2 Thessalonians', ['2TH', '2THESS', '2T']],
  ['1 Timothy', ['1TI', '1TIM', '1T']],
  ['2 Timothy', ['2TI', '2TIM', '2T']],
  ['Titus', ['TIT', 'TI']],
  ['Philemon', ['PHM', 'PHILE', 'PM']],
  ['Hebrews', ['HEB', 'HE']],
  ['James', ['JAS', 'JAM', 'JM']],
  ['1 Peter', ['1PE', '1PET', '1P']],
  ['2 Peter', ['2PE', '2PET', '2P']],
  ['1 John', ['1JN', '1JOHN', '1J']],
  ['2 John', ['2JN', '2JOHN', '2J']],
  ['3 John', ['3JN', '3JOHN', '3J']],
  ['Jude', ['JUD', 'JUDE', 'JD']],
  ['Revelation', ['REV', 'RE', 'RV']],
];

export const CANONICAL_BOOKS: CanonicalBook[] = RAW_BOOKS.map(([book, aliases], index) => ({
  book,
  position: index + 1,
  aliases: [book.toUpperCase(), ...aliases],
}));

export function getBookPosition(bookName: string): number {
  const normalized = normalizeBookName(bookName);
  const match = CANONICAL_BOOKS.find(
    (entry) => normalizeBookName(entry.book) === normalized || entry.aliases.includes(normalized),
  );
  return match ? match.position : 999;
}

export function getTestament(bookName: string): 'OT' | 'NT' {
  return getBookPosition(bookName) <= 39 ? 'OT' : 'NT';
}

export function normalizeBookName(bookName: string): string {
  return bookName
    .toUpperCase()
    .replace(/^([1-3])\s+/, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Display name for a book, using the canonical spelling when possible. */
export function canonicalBookName(bookName: string): string {
  const normalized = normalizeBookName(bookName);
  const match = CANONICAL_BOOKS.find(
    (entry) => normalizeBookName(entry.book) === normalized || entry.aliases.includes(normalized),
  );
  return match ? match.book : bookName;
}

export const OLD_TESTAMENT_BOOKS = CANONICAL_BOOKS.filter((entry) => entry.position <= 39);
export const NEW_TESTAMENT_BOOKS = CANONICAL_BOOKS.filter((entry) => entry.position > 39);
