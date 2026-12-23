import { describe, expect, it } from 'vitest';
import {
  formatPassageReference,
  normalizeWhitespace,
  paginateText,
  sortKey,
  toLines,
  truncate,
  wrapLines,
} from '../../shared/text';

describe('toLines', () => {
  it('normalises CRLF and trims blank edge lines', () => {
    expect(toLines('\n  line one\r\nline two\n\n')).toEqual(['  line one', 'line two']);
  });

  it('returns an empty array for blank text', () => {
    expect(toLines('   \n\n ')).toEqual([]);
  });
});

describe('paginateText', () => {
  it('starts a new slide on a blank line', () => {
    const pages = paginateText('verse one line a\nverse one line b\n\nchorus line');
    expect(pages).toEqual(['verse one line a\nverse one line b', 'chorus line']);
  });

  it('never exceeds the line limit', () => {
    const pages = paginateText('a\nb\nc\nd\ne', { maxLines: 2 });
    expect(pages).toHaveLength(3);
    expect(pages[0]).toBe('a\nb');
    expect(pages[2]).toBe('e');
  });

  it('splits when the character budget would overflow', () => {
    const pages = paginateText('aaaaaaaaaa\nbbbbbbbbbb', { maxLines: 10, maxChars: 12 });
    expect(pages).toEqual(['aaaaaaaaaa', 'bbbbbbbbbb']);
  });

  it('keeps an over-long single line on its own slide', () => {
    const longLine = 'x'.repeat(400);
    const pages = paginateText(`${longLine}\nshort`, { maxLines: 4, maxChars: 100 });
    expect(pages[0]).toBe(longLine);
    expect(pages[1]).toBe('short');
  });

  it('returns no slides for empty text', () => {
    expect(paginateText('')).toEqual([]);
  });
});

describe('formatPassageReference', () => {
  it('formats a single verse', () => {
    expect(formatPassageReference('John', 3, 16, 16)).toBe('John 3:16');
  });

  it('formats a verse range', () => {
    expect(formatPassageReference('John', 3, 16, 18)).toBe('John 3:16-18');
  });
});

describe('small helpers', () => {
  it('normalises whitespace', () => {
    expect(normalizeWhitespace('  a  \n b ')).toBe('a b');
  });

  it('truncates with an ellipsis', () => {
    expect(truncate('abcdef', 4)).toBe('abc…');
    expect(truncate('abc', 4)).toBe('abc');
  });

  it('sorts ignoring leading articles', () => {
    expect(sortKey('The Lord Is My Shepherd')).toBe('lord is my shepherd');
    expect(sortKey('Amazing Grace')).toBe('amazing grace');
  });

  it('wraps long lines without splitting words', () => {
    expect(wrapLines('one two three four', 8)).toEqual(['one two', 'three', 'four']);
  });
});
