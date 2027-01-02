import { describe, expect, it } from 'vitest';
import { makeTypingText, repeatShuffled, scoreTyping, splitLetters, toWords } from '../src/lib/typing.ts';

describe('typing test', () => {
  const target = toWords('hello world again');

  it('counts five correct characters as a word', () => {
    expect(scoreTyping(target, 'hello worxd', 60)).toEqual({ wpm: 2, accuracy: 91, mistakes: 1, missed: ['world'] });
    expect(scoreTyping(target, '', 0)).toEqual({ wpm: 0, accuracy: 100, mistakes: 0, missed: [] });
  });

  it('never shows 100% when there is a mistake', () => {
    const long = Array.from({ length: 300 }, () => 'word');
    expect(scoreTyping(long, ['wore', ...long.slice(1)].join(' '), 60).accuracy).toBe(99);
  });

  it('limits a missed or extra letter to its own word', () => {
    expect(scoreTyping(target, 'helo world again', 60).missed).toEqual(['hello']);
    expect(scoreTyping(target, 'helloo world again', 60)).toMatchObject({ mistakes: 1, missed: ['hello'] });
  });

  it('does not count the unfinished word as wrong, but does once it is left', () => {
    expect(scoreTyping(target, 'hello wor', 60).mistakes).toBe(0);
    expect(scoreTyping(target, 'hello wor ', 60)).toMatchObject({ mistakes: 2, missed: ['world'] });
  });

  it('matches Hindi letters typed in either Unicode form, and keeps them whole', () => {
    expect(scoreTyping(toWords('\u092A\u0947\u095C'), '\u092A\u0947\u0921\u093C', 60)).toMatchObject({ mistakes: 0, accuracy: 100 });
    expect(splitLetters('की')).toEqual(['की']);
  });

  it('gives new text each time, long enough, with nothing twice in a row', () => {
    for (const lang of ['en', 'hi', 'mr'] as const) {
      for (const level of ['easy', 'normal', 'hard'] as const) {
        expect(makeTypingText(lang, level, 600).length, `${lang} ${level}`).toBeGreaterThanOrEqual(2000);
        expect(makeTypingText(lang, level, 60).join(' ')).not.toBe(makeTypingText(lang, level, 60).join(' '));
      }
    }
    const words = repeatShuffled(['a', 'b', 'c'], 300);
    expect(words.some((w, i) => w === words[i - 1])).toBe(false);
    expect(repeatShuffled([], 10)).toEqual([]);
  });
});
