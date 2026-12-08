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

/**
 * `[canonical name, English aliases, Spanish aliases]`
 *
 * Spanish names matter because a licensed Spanish translation (NVI, RVR, LBLA) is
 * imported by the operator and usually uses Spanish book names such as "Juan" or
 * "Apocalipsis". Accents are ignored during matching, so "Génesis" and "Genesis"
 * both work.
 */
const RAW_BOOKS: Array<[string, string[], string[]]> = [
  ['Genesis', ['GEN', 'GE', 'GN'], ['Génesis', 'GEN']],
  ['Exodus', ['EXO', 'EX', 'EXOD'], ['Éxodo', 'EX', 'ÉX']],
  ['Leviticus', ['LEV', 'LV'], ['Levítico', 'LEV']],
  ['Numbers', ['NUM', 'NU', 'NM'], ['Números', 'NÚM', 'NUM']],
  ['Deuteronomy', ['DEU', 'DEUT', 'DT'], ['Deuteronomio', 'DEUT']],
  ['Joshua', ['JOS', 'JOSH'], ['Josué', 'JOS', 'JOSUÉ']],
  ['Judges', ['JDG', 'JUDG', 'JG'], ['Jueces', 'JUE', 'JDC']],
  ['Ruth', ['RUT', 'RU'], ['Rut', 'RT']],
  ['1 Samuel', ['1SA', '1SAM', '1S'], ['1 Samuel', '1SAM', '1 S']],
  ['2 Samuel', ['2SA', '2SAM', '2S'], ['2 Samuel', '2SAM', '2 S']],
  ['1 Kings', ['1KI', '1KGS', '1K'], ['1 Reyes', '1REYES', '1RE', '1 R']],
  ['2 Kings', ['2KI', '2KGS', '2K'], ['2 Reyes', '2REYES', '2RE', '2 R']],
  ['1 Chronicles', ['1CH', '1CHR', '1CHRON'], ['1 Crónicas', '1CRONICAS', '1CR', '1 CRO']],
  ['2 Chronicles', ['2CH', '2CHR', '2CHRON'], ['2 Crónicas', '2CRONICAS', '2CR', '2 CRO']],
  ['Ezra', ['EZR', 'EZRA'], ['Esdras', 'ESD', 'ESDRAS']],
  ['Nehemiah', ['NEH', 'NE'], ['Nehemías', 'NEH', 'NEHEMIAS']],
  ['Esther', ['EST', 'ES'], ['Ester', 'EST', 'ESTER']],
  ['Job', ['JOB', 'JB'], ['Job', 'JOB']],
  ['Psalms', ['PSA', 'PS', 'PSALM', 'PSALMS', 'PSS'], ['Salmos', 'SAL', 'SALMO', 'PS']],
  ['Proverbs', ['PRO', 'PROV', 'PR'], ['Proverbios', 'PROV', 'PR', 'PRO']],
  ['Ecclesiastes', ['ECC', 'ECCL', 'EC'], ['Eclesiastés', 'ECL', 'ECLESIASTES']],
  [
    'Song of Solomon',
    ['SNG', 'SONG', 'SOL', 'CANTICLES'],
    ['Cantares', 'CANT', 'CANTARES', 'CANTARES DE SALOMON'],
  ],
  ['Isaiah', ['ISA', 'IS'], ['Isaías', 'ISA', 'ISAIAS']],
  ['Jeremiah', ['JER', 'JE'], ['Jeremías', 'JER', 'JEREMIAS']],
  ['Lamentations', ['LAM', 'LA'], ['Lamentaciones', 'LAM', 'LAMENTACIONES']],
  ['Ezekiel', ['EZK', 'EZEK', 'EZE'], ['Ezequiel', 'EZE', 'EZEQUIEL']],
  ['Daniel', ['DAN', 'DA', 'DN'], ['Daniel', 'DAN']],
  ['Hosea', ['HOS', 'HO'], ['Oseas', 'OSE', 'OSEAS']],
  ['Joel', ['JOL', 'JOEL'], ['Joel', 'JOL']],
  ['Amos', ['AMO', 'AM'], ['Amós', 'AMO', 'AMOS']],
  ['Obadiah', ['OBA', 'OBAD', 'OB'], ['Obadías', 'OBA', 'OBADIAS']],
  ['Jonah', ['JON', 'JONAH'], ['Jonás', 'JON', 'JONAS']],
  ['Micah', ['MIC', 'MI'], ['Miqueas', 'MIQ', 'MIQUEAS']],
  ['Nahum', ['NAM', 'NAH'], ['Nahúm', 'NAH', 'NAHUM']],
  ['Habakkuk', ['HAB', 'HB'], ['Habacuc', 'HAB', 'HABACUC']],
  ['Zephaniah', ['ZEP', 'ZEPH', 'ZP'], ['Sofonías', 'SOF', 'SOFONIAS']],
  ['Haggai', ['HAG', 'HG'], ['Hageo', 'HAG', 'HAGEO']],
  ['Zechariah', ['ZEC', 'ZECH', 'ZCH'], ['Zacarías', 'ZAC', 'ZACARIAS']],
  ['Malachi', ['MAL', 'ML'], ['Malaquías', 'MAL', 'MALAQUIAS']],
  ['Matthew', ['MAT', 'MATT', 'MT'], ['Mateo', 'MAT', 'MATEO']],
  ['Mark', ['MRK', 'MARK', 'MK'], ['Marcos', 'MAR', 'MR', 'MARCOS']],
  ['Luke', ['LUK', 'LUKE', 'LK'], ['Lucas', 'LUC', 'LUCAS']],
  ['John', ['JHN', 'JOHN', 'JN'], ['Juan', 'JN', 'JUAN']],
  ['Acts', ['ACT', 'AC', 'ACTS'], ['Hechos', 'HCH', 'HECHOS', 'HECHOS DE LOS APOSTOLES']],
  ['Romans', ['ROM', 'RO', 'RM'], ['Romanos', 'ROM', 'ROMANOS']],
  ['1 Corinthians', ['1CO', '1COR', '1C'], ['1 Corintios', '1COR', '1CO', '1 COR']],
  ['2 Corinthians', ['2CO', '2COR', '2C'], ['2 Corintios', '2COR', '2CO', '2 COR']],
  ['Galatians', ['GAL', 'GA'], ['Gálatas', 'GAL', 'GALATAS']],
  ['Ephesians', ['EPH', 'EP'], ['Efesios', 'EFE', 'EFESIOS']],
  ['Philippians', ['PHP', 'PHIL', 'PHI'], ['Filipenses', 'FIL', 'FLP', 'FILIPENSES']],
  ['Colossians', ['COL', 'CO'], ['Colosenses', 'COL', 'COLOSENSES']],
  ['1 Thessalonians', ['1TH', '1THESS', '1T'], ['1 Tesalonicenses', '1TES', '1TS']],
  ['2 Thessalonians', ['2TH', '2THESS', '2T'], ['2 Tesalonicenses', '2TES', '2TS']],
  ['1 Timothy', ['1TI', '1TIM', '1T'], ['1 Timoteo', '1TIM', '1TI']],
  ['2 Timothy', ['2TI', '2TIM', '2T'], ['2 Timoteo', '2TIM', '2TI']],
  ['Titus', ['TIT', 'TI'], ['Tito', 'TIT', 'TITO']],
  ['Philemon', ['PHM', 'PHILE', 'PM'], ['Filemón', 'FLM', 'FILEMON']],
  ['Hebrews', ['HEB', 'HE'], ['Hebreos', 'HEB', 'HEBREOS']],
  ['James', ['JAS', 'JAM', 'JM'], ['Santiago', 'SANT', 'STG', 'SANTIAGO']],
  ['1 Peter', ['1PE', '1PET', '1P'], ['1 Pedro', '1PED', '1PE', '1 P']],
  ['2 Peter', ['2PE', '2PET', '2P'], ['2 Pedro', '2PED', '2PE', '2 P']],
  ['1 John', ['1JN', '1JOHN', '1J'], ['1 Juan', '1JN', '1J']],
  ['2 John', ['2JN', '2JOHN', '2J'], ['2 Juan', '2JN', '2J']],
  ['3 John', ['3JN', '3JOHN', '3J'], ['3 Juan', '3JN', '3J']],
  ['Jude', ['JUD', 'JUDE', 'JD'], ['Judas', 'JUD', 'JDAS']],
  [
    'Revelation',
    ['REV', 'RE', 'RV', 'REVELATION OF JOHN', 'REV OF JOHN', 'APOCALYPSE'],
    ['Apocalipsis', 'APOC', 'AP', 'APOCALIPSIS'],
  ],
];

export const CANONICAL_BOOKS: CanonicalBook[] = RAW_BOOKS.map(
  ([book, aliases, spanish], index) => ({
    book,
    position: index + 1,
    aliases: [book.toUpperCase(), ...aliases, ...spanish].map((alias) => normalizeBookName(alias)),
  }),
);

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

/** Roman numerals used by older datasets, for example "I Samuel" or "II Kings". */
const ROMAN_PREFIXES: Record<string, string> = { I: '1', II: '2', III: '3' };

export function normalizeBookName(bookName: string): string {
  return stripDiacritics(bookName)
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(I{1,3})\s+/, (_match: string, roman: string) => `${ROMAN_PREFIXES[roman]} `)
    .replace(/^([1-3])\s*/, '$1 ')
    .replace(/\s+/g, ' ');
}

/** "Génesis" -> "Genesis", so accented Spanish names match the canonical list. */
export function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Display name for a book, using the canonical spelling when possible. */
export function canonicalBookName(bookName: string): string {
  const normalized = normalizeBookName(bookName);
  const match = CANONICAL_BOOKS.find(
    (entry) => normalizeBookName(entry.book) === normalized || entry.aliases.includes(normalized),
  );
  return match ? match.book : bookName;
}

/** True when the name (English or Spanish) is one of the 66 canonical books. */
export function isCanonicalBook(bookName: string): boolean {
  return getBookPosition(bookName) <= 66;
}

export const OLD_TESTAMENT_BOOKS = CANONICAL_BOOKS.filter((entry) => entry.position <= 39);
export const NEW_TESTAMENT_BOOKS = CANONICAL_BOOKS.filter((entry) => entry.position > 39);
