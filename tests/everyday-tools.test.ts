import { describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import { getRelatedTools } from '../src/components/RelatedTools.tsx';
import { TOOL_CATALOG } from '../src/data/catalog.ts';
import {
  addDays, calculateDiscount, calculateFd, calculateGst, calculateSip, cgpaToPercent, convertUnit, daysBetween,
  decodeText, encodeText, numberToWords, rgbToFormats, scoreTyping,
} from '../src/lib/everyday.ts';

describe('money', () => {
  it('adds and removes GST', () => {
    expect(calculateGst(1000, 18, 'add')).toEqual({ base: 1000, tax: 180, half: 90, total: 1180 });
    const removed = calculateGst(1180, 18, 'remove');
    expect(removed.base).toBeCloseTo(1000);
    expect(removed.tax).toBeCloseTo(180);
  });
  it('matches published SIP and FD figures', () => {
    const sip = calculateSip(5000, 12, 10);
    expect(Math.round(sip.value)).toBe(1161695);
    expect(sip.invested).toBe(600000);
    expect(calculateSip(1000, 0, 2, 10).invested).toBeCloseTo(25200);
    expect(Math.round(calculateFd(100000, 7, 5, 4).value)).toBe(141478);
  });
  it('stacks discounts', () => {
    const out = calculateDiscount(1000, 20, 10);
    expect([out.final, out.saved]).toEqual([720, 280]);
    expect(out.effectivePercent).toBeCloseTo(28);
    expect(calculateDiscount(0, 20).effectivePercent).toBe(0);
  });
});

describe('study, dates and units', () => {
  it('converts CGPA within 0 to 100', () => {
    expect(cgpaToPercent(8.5, 'cbse')).toBeCloseTo(80.75);
    expect(cgpaToPercent(8, 'minus75')).toBeCloseTo(72.5);
    expect(cgpaToPercent(0.2, 'minus50')).toBe(0);
  });
  it('counts days, leap years and working days', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')?.days).toBe(2);
    expect(daysBetween('2027-01-01', '2027-12-31', true)).toMatchObject({ days: 365, weekdays: 261, weekendDays: 104 });
    expect(daysBetween('2027-01-10', '2027-01-01')?.days).toBe(9);
    expect(daysBetween('2027-02-30', '2027-03-01')).toBeNull();
    expect(addDays('2027-01-31', 30)).toContain('2 March 2027');
    expect(addDays('2027-01-01', 1.5)).toBeNull();
  });
  it('converts units', () => {
    expect(convertUnit('Length', 1, 'Foot', 'Centimetre')).toBeCloseTo(30.48);
    expect(convertUnit('Area', 1, 'Acre', 'Guntha')).toBeCloseTo(40);
    expect(convertUnit('Area', 1, 'Guntha', 'Square foot')).toBeCloseTo(1089);
    expect(convertUnit('Temperature', -40, 'Celsius', 'Fahrenheit')).toBe(-40);
    expect(convertUnit('Temperature', 212, 'Fahrenheit', 'Kelvin')).toBeCloseTo(373.15);
    expect(convertUnit('Speed', 36, 'Kilometre per hour', 'Metre per second')).toBeCloseTo(10);
  });
});

describe('text', () => {
  it('writes amounts in words', () => {
    expect(numberToWords('1,25,000.50', 'indian', true)).toBe('One Lakh Twenty Five Thousand Rupees and Fifty Paise Only');
    expect(numberToWords('0.29', 'indian', true)).toBe('Twenty Nine Paise Only');
    expect(numberToWords('1', 'indian', true)).toBe('One Rupee Only');
    expect(numberToWords('123456789', 'indian', false)).toBe(
      'Twelve Crore Thirty Four Lakh Fifty Six Thousand Seven Hundred Eighty Nine'
    );
    expect(numberToWords('100000000000000', 'indian', false)).toBe('One Crore Crore');
    expect(numberToWords('1000001', 'international', false)).toBe('One Million One');
    expect(numberToWords('12.345', 'indian', true)).toBeNull();
    expect(numberToWords('abc', 'indian', true)).toBeNull();
  });
  it('encodes and decodes Hindi and emoji, and rejects bad input', () => {
    for (const kind of ['base64', 'url'] as const) {
      expect(decodeText(encodeText('नमस्ते 😀 a+b&c', kind), kind)).toBe('नमस्ते 😀 a+b&c');
    }
    expect(() => decodeText('***', 'base64')).toThrow(/valid Base64/);
    expect(() => decodeText('%E0%A4', 'url')).toThrow(/valid URL/);
  });
  it('scores typing and formats colours', () => {
    expect(scoreTyping('hello world', 'hello worxd', 60)).toEqual({ wpm: 2, accuracy: 91, mistakes: 1 });
    expect(scoreTyping('abc', '', 0)).toEqual({ wpm: 0, accuracy: 100, mistakes: 0 });
    expect(rgbToFormats(255, 128, 0)).toEqual({ hex: '#FF8000', rgb: 'rgb(255, 128, 0)', hsl: 'hsl(30, 100%, 50%)' });
    expect(rgbToFormats(128, 128, 128).hsl).toBe('hsl(0, 0%, 50%)');
  });
});

describe('connections', () => {
  it('gives every tool four different related tools', () => {
    for (const tool of TOOL_CATALOG) {
      const ids = getRelatedTools(tool).map((t) => t.id);
      expect(new Set(ids).size, tool.id).toBe(4);
      expect(ids, tool.id).not.toContain(tool.id);
    }
  });
  it('lists every tool in the sitemap', async () => {
    const server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      const { port } = server.address() as { port: number };
      const xml = await (await fetch(`http://127.0.0.1:${port}/sitemap.xml`)).text();
      expect(TOOL_CATALOG.filter((t) => !xml.includes(`${t.slug}</loc>`)).map((t) => t.slug)).toEqual([]);
    } finally {
      server.close();
    }
  });
});
