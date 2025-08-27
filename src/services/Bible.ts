/* eslint-disable @typescript-eslint/no-explicit-any */
/** @type {import('@prisma/client').PrismaClient} */
// services/Bible.ts
"use server";
import { withDb } from '../db';

// Bible database name (will use your existing database with Bible model)
const BIBLE_DB_NAME = 'amp'; // Update this to your actual database name

export interface BibleVerse {
  Book: number;
  Chapter: number;
  Verse: number;
  Scripture: string | null;
}

export interface SearchResult {
  verses: BibleVerse[];
  totalCount: number;
}

export interface SearchOptions {
  limit?: number;
  offset?: number;
  exactMatch?: boolean;
}

// Book number to name mapping (standard Bible book order)
const BOOK_NAMES: { [key: number]: string } = {
  1: 'Genesis', 2: 'Exodus', 3: 'Leviticus', 4: 'Numbers', 5: 'Deuteronomy',
  6: 'Joshua', 7: 'Judges', 8: 'Ruth', 9: '1 Samuel', 10: '2 Samuel',
  11: '1 Kings', 12: '2 Kings', 13: '1 Chronicles', 14: '2 Chronicles',
  15: 'Ezra', 16: 'Nehemiah', 17: 'Esther', 18: 'Job', 19: 'Psalms', 20: 'Proverbs',
  21: 'Ecclesiastes', 22: 'Song of Songs', 23: 'Isaiah', 24: 'Jeremiah',
  25: 'Lamentations', 26: 'Ezekiel', 27: 'Daniel', 28: 'Hosea', 29: 'Joel',
  30: 'Amos', 31: 'Obadiah', 32: 'Jonah', 33: 'Micah', 34: 'Nahum', 35: 'Habakkuk',
  36: 'Zephaniah', 37: 'Haggai', 38: 'Zechariah', 39: 'Malachi',
  40: 'Matthew', 41: 'Mark', 42: 'Luke', 43: 'John', 44: 'Acts', 45: 'Romans',
  46: '1 Corinthians', 47: '2 Corinthians', 48: 'Galatians', 49: 'Ephesians',
  50: 'Philippians', 51: 'Colossians', 52: '1 Thessalonians', 53: '2 Thessalonians',
  54: '1 Timothy', 55: '2 Timothy', 56: 'Titus', 57: 'Philemon', 58: 'Hebrews',
  59: 'James', 60: '1 Peter', 61: '2 Peter', 62: '1 John', 63: '2 John',
  64: '3 John', 65: 'Jude', 66: 'Revelation'
};

// Reverse mapping for book name to number
const BOOK_NUMBERS: { [key: string]: number } = Object.entries(BOOK_NAMES)
  .reduce((acc, [num, name]) => ({ ...acc, [name.toLowerCase()]: parseInt(num) }), {});

export interface DisplayVerse extends BibleVerse {
  bookName: string;
}

/**
 * Search for Bible verses by keyword or reference
 */
export async function searchVerses(
  translation: string,
  query: string,
  options: SearchOptions = {}
): Promise<SearchResult & { verses: DisplayVerse[] }> {
  const { limit = 20, offset = 0, exactMatch = false } = options;
  try {
    const cleanQuery = query.trim().toLowerCase();
    if (!cleanQuery) {
      return { verses: [], totalCount: 0 };
    }
    const referenceMatch = parseReference(cleanQuery);
    let whereClause: any;
    let getAllChapterVerses = false;
    if (referenceMatch) {
      // If reference is only book and chapter, return all verses in that chapter
      if (
        referenceMatch.bookNumber &&
        referenceMatch.chapter &&
        !referenceMatch.startVerse
      ) {
        getAllChapterVerses = true;
        whereClause = {
          Book: referenceMatch.bookNumber,
          Chapter: referenceMatch.chapter,
        };
      } else {
        whereClause = buildReferenceWhereClause(referenceMatch);
      }
    } else {
      whereClause = buildTextSearchWhereClause(cleanQuery, exactMatch);
    }

    console.log({ whereClause });

    return await withDb(translation, async (db) => {
      const [verses, totalCount] = await Promise.all([
        db.bible.findMany({
          where: whereClause,
          orderBy: [{ Book: "asc" }, { Chapter: "asc" }, { Verse: "asc" }],
          take: getAllChapterVerses ? undefined : limit,
          skip: offset,
        }),
        db.bible.count({
          where: whereClause,
        }),
      ]);
      const versesWithBookNames: DisplayVerse[] = verses.map((verse) => ({
        ...verse,
        bookName: getBookName(verse.Book),
      }));
      return {
        verses: versesWithBookNames,
        totalCount,
      };
    });
  } catch (error) {
    console.error("Bible search error:", error);
    throw new Error("Failed to search Bible verses. Please try again.");
  }
}

/**
 * Get a specific verse by book number, chapter, and verse number
 */
export async function getVerse(
  bookNumber: number,
  chapter: number,
  verse: number
): Promise<DisplayVerse | null> {
  try {
    return await withDb(BIBLE_DB_NAME, async (db) => {
      const result = await db.bible.findUnique({
        where: {
          Book_Chapter_Verse: {
            Book: bookNumber,
            Chapter: chapter,
            Verse: verse,
          },
        },
      });

      if (!result) return null;

      return {
        ...result,
        bookName: getBookName(result.Book),
      };
    });
  } catch (error) {
    console.error("Get verse error:", error);
    throw new Error("Failed to retrieve verse.");
  }
}

/**
 * Get a specific verse by book name, chapter, and verse number
 */
export async function getVerseByName(
  bookName: string,
  chapter: number,
  verse: number
): Promise<DisplayVerse | null> {
  const bookNumber = getBookNumber(bookName);
  if (!bookNumber) {
    throw new Error(`Unknown book: ${bookName}`);
  }
  return getVerse(bookNumber, chapter, verse);
}

/**
 * Get all verses from a specific chapter
 */
export async function getChapter(
  bookNumber: number,
  chapter: number
): Promise<DisplayVerse[]> {
  try {
    return await withDb(BIBLE_DB_NAME, async (db) => {
      const verses = await db.bible.findMany({
        where: {
          Book: bookNumber,
          Chapter: chapter,
        },
        orderBy: {
          Verse: "asc",
        },
      });

      return verses.map((verse) => ({
        ...verse,
        bookName: getBookName(verse.Book),
      }));
    });
  } catch (error) {
    console.error("Get chapter error:", error);
    throw new Error("Failed to retrieve chapter.");
  }
}

/**
 * Get all verses from a specific chapter by book name
 */
export async function getChapterByName(
  bookName: string,
  chapter: number
): Promise<DisplayVerse[]> {
  const bookNumber = getBookNumber(bookName);
  if (!bookNumber) {
    throw new Error(`Unknown book: ${bookName}`);
  }
  return getChapter(bookNumber, chapter);
}

/**
 * Get all available books with their numbers
 */
export async function getBooks(): Promise<{ number: number; name: string }[]> {
  try {
    return await withDb(BIBLE_DB_NAME, async (db) => {
      const books = await db.bible.findMany({
        select: {
          Book: true,
        },
        distinct: ["Book"],
        orderBy: {
          Book: "asc",
        },
      });

      return books.map((book) => ({
        number: book.Book,
        name: getBookName(book.Book),
      }));
    });
  } catch (error) {
    console.error("Get books error:", error);
    throw new Error("Failed to retrieve books.");
  }
}

/**
 * Parse a reference string like "John 3:16" or "Psalm 23:1-5"
 */
const parseReference = (
  query: string
): {
  bookNumber: number;
  chapter?: number;
  startVerse?: number;
  endVerse?: number;
} | null => {
  // Normalize input - keep original for spaced patterns
  const original = query.trim().toLowerCase();
  const q = original.replace(/\s+/g, "");

  // Try numbered books first with comprehensive patterns
  // Handles: 1john, 2peter, 1jhn, 2thes, 1john3, 1john3:1, etc.
  const numberedBookPatterns = [
    // With spaces: "1 john 3:1", "2 peter 1", "1 jhn"
    /^(\d)\s+([a-z]+)\s*(\d+)?\s*:?\s*(\d+)?(?:\s*-\s*(\d+))?$/,
    // Without spaces: "1john3:1", "2peter1", "1jhn"
    /^(\d)([a-z]+)(\d+)?(?::(\d+)(?:-(\d+))?)?$/,
  ];

  for (const pattern of numberedBookPatterns) {
    const match = original.match(pattern) || q.match(pattern);
    if (match) {
      const bookNum = match[1];
      const bookName = match[2];
      const bookNameFull = bookNum + bookName;
      const normalizedBookName = normalizeBookName(bookNameFull);
      const bookNumber = getBookNumber(normalizedBookName);

      console.log({ match, bookNameFull, normalizedBookName, bookNumber });

      if (bookNumber) {
        const chapter = match[3] ? parseInt(match[3]) : undefined;
        const startVerse = match[4] ? parseInt(match[4]) : undefined;
        const endVerse = match[5] ? parseInt(match[5]) : startVerse;

        if (chapter && startVerse) {
          return { bookNumber, chapter, startVerse, endVerse };
        } else if (chapter) {
          return { bookNumber, chapter };
        } else {
          return { bookNumber };
        }
      }
    }
  }

  // Regular patterns for non-numbered books
  const patterns = [
    // book chapter:verse, book chapter:verse-verse
    /^([a-z]+)(\d+):(\d+)(-(\d+))?$/,
    // book chapter
    /^([a-z]+)(\d+)$/,
    // book only
    /^([a-z]+)$/,
  ];

  for (const pattern of patterns) {
    const match = q.match(pattern);
    if (match) {
      const bookNameRaw = match[1];
      const bookName = normalizeBookName(bookNameRaw);
      const bookNumber = getBookNumber(bookName);
      if (!bookNumber) continue;

      if (match[2] && match[3]) {
        // Format: book chapter:verse
        const chapter = parseInt(match[2]);
        const startVerse = parseInt(match[3]);
        const endVerse = match[5] ? parseInt(match[5]) : startVerse;
        return { bookNumber, chapter, startVerse, endVerse };
      } else if (match[2]) {
        // Format: book chapter
        const chapter = parseInt(match[2]);
        return { bookNumber, chapter };
      } else {
        // Format: book only
        return { bookNumber };
      }
    }
  }

  return null;
};

/**
 * Get book number from book name
 */
function getBookNumber(bookName: string): number | null {
  const normalized = bookName.toLowerCase();
  return BOOK_NUMBERS[normalized] || null;
}

/**
 * Normalize book names to handle common abbreviations
 */
function normalizeBookName(book: string): string {
  const bookAbbrevMap: { [key: string]: string } = {
    // Common abbreviations
    gen: "genesis",
    ex: "exodus",
    exo: "exodus",
    lev: "leviticus",
    num: "numbers",
    deut: "deuteronomy",
    dt: "deuteronomy",
    josh: "joshua",
    judg: "judges",
    ruth: "ruth",
    "1sam": "1 samuel",
    "2sam": "2 samuel",
    "1ki": "1 kings",
    "2ki": "2 kings",
    "1chr": "1 chronicles",
    "2chr": "2 chronicles",
    ezr: "ezra",
    neh: "nehemiah",
    est: "esther",
    job: "job",
    ps: "psalms",
    psa: "psalms",
    psalm: "psalms",
    prov: "proverbs",
    pr: "proverbs",
    ecc: "ecclesiastes",
    eccl: "ecclesiastes",
    song: "song of songs",
    ss: "song of songs",
    isa: "isaiah",
    is: "isaiah",
    jer: "jeremiah",
    lam: "lamentations",
    eze: "ezekiel",
    ezek: "ezekiel",
    dan: "daniel",
    hos: "hosea",
    joe: "joel",
    amo: "amos",
    oba: "obadiah",
    obad: "obadiah",
    jon: "jonah",
    mic: "micah",
    nah: "nahum",
    hab: "habakkuk",
    zep: "zephaniah",
    zeph: "zephaniah",
    hag: "haggai",
    zec: "zechariah",
    zech: "zechariah",
    mal: "malachi",
    // New Testament
    mt: "matthew",
    matt: "matthew",
    mk: "mark",
    lk: "luke",
    jn: "john",
    jhn: "john",
    act: "acts",
    rom: "romans",
    "1cor": "1 corinthians",
    "2cor": "2 corinthians",
    gal: "galatians",
    eph: "ephesians",
    phi: "philippians",
    phil: "philippians",
    col: "colossians",
    "1th": "1 thessalonians",
    "2th": "2 thessalonians",
    "1thes": "1 thessalonians",
    "2thes": "2 thessalonians",
    "1tim": "1 timothy",
    "2tim": "2 timothy",
    tit: "titus",
    phm: "philemon",
    heb: "hebrews",
    jas: "james",
    "1pet": "1 peter",
    "2pet": "2 peter",
    "1jn": "1 john",
    "2jn": "2 john",
    "3jn": "3 john",
    "1jhn": "1 john",
    "2jhn": "2 john",
    "3jhn": "3 john",
    "1john": "1 john",
    "2john": "2 john",
    "3john": "3 john",
    jude: "jude",
    rev: "revelation",
  };

  const normalized = book.toLowerCase().replace(/\s+/g, "");
  return bookAbbrevMap[normalized] || book.toLowerCase();
}

/**
 * Build where clause for reference-based searches
 */
function buildReferenceWhereClause(ref: {
  bookNumber: number;
  chapter?: number;
  startVerse?: number;
  endVerse?: number;
}) {
  const where: any = {
    Book: ref.bookNumber,
  };
  if (ref.chapter) {
    where.Chapter = ref.chapter;
  }
  if (ref.startVerse && ref.endVerse) {
    where.Verse = {
      gte: ref.startVerse,
      lte: ref.endVerse,
    };
  } else if (ref.startVerse) {
    where.Verse = ref.startVerse;
  }
  return where;
}

/**
 * Build where clause for text-based searches
 */
  function buildTextSearchWhereClause(query: string, exactMatch: boolean = false) {
  if (exactMatch) {
    return {
      Scripture: {
        contains: query,
        // mode: 'insensitive',
      },
    };
  }

  // For multiple word searches, create OR conditions
  const words = query.split(/\s+/).filter(word => word.length > 2);
  
  if (words.length === 1) {
    return {
      Scripture: {
        contains: words[0],
        // mode: 'insensitive',
      },
    };
  }

  // Multiple words - search for verses containing all words
  return {
    AND: words.map(word => ({
      Scripture: {
        contains: word,
        // mode: 'insensitive',
      },
    })),
  };
}

/**
 * Get database statistics
 */
export async function getDatabaseStats(): Promise<{
  totalVerses: number;
  totalBooks: number;
  oldTestamentBooks: number;
  newTestamentBooks: number;
  bookRange: { min: number; max: number };
}> {
  try {
    return await withDb(BIBLE_DB_NAME, async (db) => {
      const [totalVerses, books] = await Promise.all([
        db.bible.count(),
        db.bible.findMany({
          select: { Book: true },
          distinct: ['Book'],
        }),
      ]);

      const bookNumbers = books.map(b => b.Book).sort((a, b) => a - b);
      const otCount = bookNumbers.filter(bookNum => bookNum <= 39).length;
      const ntCount = bookNumbers.filter(bookNum => bookNum >= 40).length;

      return {
        totalVerses,
        totalBooks: bookNumbers.length,
        oldTestamentBooks: otCount,
        newTestamentBooks: ntCount,
        bookRange: {
          min: bookNumbers[0] || 0,
          max: bookNumbers[bookNumbers.length - 1] || 0,
        },
      };
    });
  } catch (error) {
    console.error('Get database stats error:', error);
    throw new Error('Failed to get database statistics.');
  }
}

/**
 * Get book name from book number
 */
function getBookName(bookNumber: number): string {
  return BOOK_NAMES[bookNumber] || `Book ${bookNumber}`;
}