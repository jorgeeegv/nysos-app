import { describe, expect, it } from 'vitest';
import { parseEurosToCents } from './money';

describe('parseEurosToCents', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12.50', 1250],
    ['1.234,56', 123456],
    ['1234,56', 123456],
  ])('%s -> %i', (input, cents) => expect(parseEurosToCents(input)).toBe(cents));

  it.each(['', 'abc', '-5', '1,234'])('rejects %s', (input) => expect(parseEurosToCents(input)).toBeNull());
});
