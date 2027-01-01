/** Calculations behind the everyday tools. No UI, so they can be tested directly. */

const DAY = 86_400_000;

export function calculateGst(amount: number, rate: number, mode: 'add' | 'remove') {
  const base = mode === 'add' ? amount : amount / (1 + rate / 100);
  const tax = mode === 'add' ? (amount * rate) / 100 : amount - base;
  return { base, tax, half: tax / 2, total: base + tax };
}

/** Month-by-month SIP, each instalment paid at the start of the month. Step-up applies yearly. */
export function calculateSip(monthly: number, yearlyReturn: number, years: number, stepUp = 0) {
  const rate = yearlyReturn / 12 / 100;
  let value = 0;
  let invested = 0;
  let instalment = monthly;
  for (let month = 0; month < Math.round(years * 12); month += 1) {
    if (month > 0 && month % 12 === 0) instalment *= 1 + stepUp / 100;
    invested += instalment;
    value = (value + instalment) * (1 + rate);
  }
  return { invested, value, gain: value - invested };
}

export function calculateFd(principal: number, yearlyRate: number, years: number, timesPerYear: number) {
  const value = principal * (1 + yearlyRate / 100 / timesPerYear) ** (timesPerYear * years);
  return { value, interest: value - principal };
}

export function calculateDiscount(price: number, percent: number, extraPercent = 0) {
  const final = price * (1 - percent / 100) * (1 - extraPercent / 100);
  return { final, saved: price - final, effectivePercent: price > 0 ? ((price - final) / price) * 100 : 0 };
}

export const CGPA_FORMULAS = {
  cbse: { label: 'CGPA × 9.5 (CBSE)', run: (c: number) => c * 9.5 },
  ten: { label: 'CGPA × 10', run: (c: number) => c * 10 },
  minus75: { label: '(CGPA − 0.75) × 10', run: (c: number) => (c - 0.75) * 10 },
  minus50: { label: '(CGPA − 0.5) × 10', run: (c: number) => (c - 0.5) * 10 },
} as const;
export type CgpaFormula = keyof typeof CGPA_FORMULAS;

export function cgpaToPercent(cgpa: number, formula: CgpaFormula): number {
  return Math.min(100, Math.max(0, CGPA_FORMULAS[formula].run(cgpa)));
}

/** Parses yyyy-mm-dd as a calendar day, so time zones and clock changes cannot shift it. */
function parseDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Date(time).toISOString().startsWith(value) ? time : null;
}

export function daysBetween(from: string, to: string, includeEnd = false) {
  const a = parseDay(from);
  const b = parseDay(to);
  if (a === null || b === null) return null;
  const start = Math.min(a, b);
  const days = Math.abs(b - a) / DAY + (includeEnd ? 1 : 0);
  let weekdays = Math.floor(days / 7) * 5;
  for (let i = 0; i < days % 7; i += 1) {
    const day = new Date(start + i * DAY).getUTCDay();
    if (day !== 0 && day !== 6) weekdays += 1;
  }
  return { days, weeks: Math.floor(days / 7), extraDays: days % 7, weekdays, weekendDays: days - weekdays };
}

export function addDays(from: string, amount: number): string | null {
  const start = parseDay(from);
  if (start === null || !Number.isInteger(amount) || Math.abs(amount) > 1_000_000) return null;
  return new Date(start + amount * DAY).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

type Units = Record<string, number>;
export const UNIT_GROUPS = {
  Length: { Millimetre: 0.001, Centimetre: 0.01, Metre: 1, Kilometre: 1000, Inch: 0.0254, Foot: 0.3048, Yard: 0.9144, Mile: 1609.344 },
  Weight: { Milligram: 1e-6, Gram: 0.001, Kilogram: 1, Quintal: 100, Tonne: 1000, Ounce: 0.028349523125, Pound: 0.45359237 },
  Temperature: { Celsius: 1, Fahrenheit: 1, Kelvin: 1 },
  Area: {
    'Square foot': 0.09290304, 'Square yard (gaj)': 0.83612736, 'Square metre': 1, Guntha: 101.17141056,
    Acre: 4046.8564224, Hectare: 10000, 'Square kilometre': 1e6, 'Square mile': 2589988.110336,
  },
  Volume: {
    Millilitre: 0.001, Litre: 1, 'Cubic metre': 1000, 'Teaspoon (US)': 0.00492892159375, 'Cup (US)': 0.2365882365,
    'Gallon (US)': 3.785411784, 'Gallon (UK)': 4.54609,
  },
  Speed: { 'Metre per second': 1, 'Kilometre per hour': 1 / 3.6, 'Mile per hour': 0.44704, Knot: 1852 / 3600 },
  Data: { Byte: 1, 'KB (1024 bytes)': 1024, 'MB (1024 KB)': 1024 ** 2, 'GB (1024 MB)': 1024 ** 3, 'TB (1024 GB)': 1024 ** 4 },
} satisfies Record<string, Units>;
export type UnitGroup = keyof typeof UNIT_GROUPS;

export function convertUnit(group: UnitGroup, value: number, from: string, to: string): number {
  if (group === 'Temperature') {
    const celsius = from === 'Fahrenheit' ? ((value - 32) * 5) / 9 : from === 'Kelvin' ? value - 273.15 : value;
    return to === 'Fahrenheit' ? (celsius * 9) / 5 + 32 : to === 'Kelvin' ? celsius + 273.15 : celsius;
  }
  const units: Units = UNIT_GROUPS[group];
  return (value * units[from]) / units[to];
}

const ONES =
  'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' ');
const TENS = '. . Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
const SCALES = {
  indian: [[10_000_000, 'Crore'], [100_000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']],
  international: [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million'], [1000, 'Thousand'], [100, 'Hundred']],
} as const;
export type NumberSystem = keyof typeof SCALES;

function wholeToWords(n: number, system: NumberSystem): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  for (const [size, name] of SCALES[system]) {
    if (n >= size) {
      const rest = n % size;
      return `${wholeToWords(Math.floor(n / size), system)} ${name}${rest ? ` ${wholeToWords(rest, system)}` : ''}`;
    }
  }
  return '';
}

/** Reads the digits as text, so amounts such as 0.29 never pick up rounding errors. */
export function numberToWords(input: string, system: NumberSystem, currency: boolean): string | null {
  const match = /^(\d{1,15})(?:\.(\d{1,2}))?$/.exec(input.replace(/[,\s₹]/g, ''));
  if (!match) return null;
  const whole = Number(match[1]);
  const paise = Number((match[2] ?? '').padEnd(2, '0'));
  const words = wholeToWords(whole, system);
  if (currency) {
    if (paise && !whole) return `${wholeToWords(paise, system)} Paise Only`;
    return `${words} ${whole === 1 ? 'Rupee' : 'Rupees'}${paise ? ` and ${wholeToWords(paise, system)} Paise` : ''} Only`;
  }
  return match[2] ? `${words} Point ${[...match[2]].map((d) => ONES[Number(d)]).join(' ')}` : words;
}

export function encodeText(text: string, kind: 'base64' | 'url'): string {
  if (kind === 'url') return encodeURIComponent(text);
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeText(text: string, kind: 'base64' | 'url'): string {
  try {
    if (kind === 'url') return decodeURIComponent(text.trim().replace(/\+/g, ' '));
    // Accept the URL-safe alphabet and line breaks too.
    const binary = atob(text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    throw new Error(kind === 'url' ? 'This is not valid URL-encoded text.' : 'This is not valid Base64 text.');
  }
}

export function scoreTyping(target: string, typed: string, seconds: number) {
  const expected = Array.from(target);
  const actual = Array.from(typed);
  const correct = actual.filter((char, i) => char === expected[i]).length;
  return {
    wpm: seconds > 0 ? Math.round(correct / 5 / (seconds / 60)) : 0,
    accuracy: actual.length ? Math.round((correct / actual.length) * 100) : 100,
    mistakes: actual.length - correct,
  };
}

export function rgbToFormats(r: number, g: number, b: number) {
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) h = max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return {
    hex,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h * 60) % 360}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
  };
}
