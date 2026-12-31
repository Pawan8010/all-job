import { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { downloadBlob } from '../../lib/files';

export type HighReachToolId =
  | 'age-calculator'
  | 'emi-calculator'
  | 'bmi-calculator'
  | 'percentage-calculator'
  | 'case-converter'
  | 'text-diff-checker';

function useCopyState() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copy = async (text: string, key = 'default') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };
  return { copiedKey, copy };
}

function getZodiacSign(month: number, day: number): string {
  const signs: Array<[number, number, string]> = [
    [1, 19, 'Capricorn'],
    [2, 18, 'Aquarius'],
    [3, 20, 'Pisces'],
    [4, 19, 'Aries'],
    [5, 20, 'Taurus'],
    [6, 20, 'Gemini'],
    [7, 22, 'Cancer'],
    [8, 22, 'Leo'],
    [9, 22, 'Virgo'],
    [10, 22, 'Libra'],
    [11, 21, 'Scorpio'],
    [12, 21, 'Sagittarius'],
    [12, 31, 'Capricorn'],
  ];
  for (const [m, d, name] of signs) {
    if (month < m || (month === m && day <= d)) return name;
  }
  return 'Capricorn';
}

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getBirthdayInYear(year: number, monthIndex: number, dayOfMonth: number): Date {
  // Handle Feb 29 birthdays cleanly in non-leap years (celebrated on Feb 28)
  if (monthIndex === 1 && dayOfMonth === 29) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return new Date(year, 1, isLeap ? 29 : 28);
  }
  return new Date(year, monthIndex, dayOfMonth);
}

function AgeCalculator() {
  const todayStr = getLocalTodayStr();
  const [dob, setDob] = useState('2000-01-01');
  const [asOf, setAsOf] = useState(todayStr);
  const { copiedKey, copy } = useCopyState();

  const result = useMemo(() => {
    if (!dob || !asOf) return null;
    const start = new Date(`${dob}T00:00:00`);
    const end = new Date(`${asOf}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    if (start > end) return { error: 'Date of birth cannot be after the target date.' as const };

    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonthDays = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
      days += prevMonthDays;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const totalMs = end.getTime() - start.getTime();
    const totalDays = Math.floor(totalMs / 86_400_000);
    const totalWeeks = Math.floor(totalDays / 7);
    const totalMonths = years * 12 + months;
    const totalHours = totalDays * 24;
    const totalMinutes = totalHours * 60;

    let nextBday = getBirthdayInYear(end.getFullYear(), start.getMonth(), start.getDate());
    if (nextBday < end) {
      nextBday = getBirthdayInYear(end.getFullYear() + 1, start.getMonth(), start.getDate());
    }
    const daysToNextBday = Math.round((nextBday.getTime() - end.getTime()) / 86_400_000);
    const weekdayBorn = start.toLocaleDateString('en-US', { weekday: 'long' });
    const nextBdayWeekday = nextBday.toLocaleDateString('en-US', { weekday: 'long' });
    const zodiac = getZodiacSign(start.getMonth() + 1, start.getDate());

    return {
      years,
      months,
      days,
      totalMonths,
      totalWeeks,
      totalDays,
      totalHours,
      totalMinutes,
      daysToNextBday,
      weekdayBorn,
      nextBdayWeekday,
      zodiac,
    };
  }, [dob, asOf]);

  const summaryText =
    result && !('error' in result)
      ? `Age: ${result.years} years, ${result.months} months, ${result.days} days (${result.totalDays.toLocaleString()} total days). Next birthday in ${result.daysToNextBday} days (${result.nextBdayWeekday}). Born on a ${result.weekdayBorn}. Zodiac: ${result.zodiac}.`
      : '';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface border border-line rounded-[12px] p-5">
        <label className="block">
          <span className="text-[13px] font-semibold text-ink">Date of birth</span>
          <input
            type="date"
            value={dob}
            max={asOf}
            onChange={(e) => setDob(e.target.value)}
            className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink"
          />
        </label>
        <label className="block">
          <span className="text-[13px] font-semibold text-ink">Calculate age as of</span>
          <input
            type="date"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink"
          />
        </label>
      </div>

      {result && 'error' in result ? (
        <p className="text-[14px] text-bad-text bg-bad/10 border border-bad/30 rounded-[10px] p-4">
          {result.error}
        </p>
      ) : result ? (
        <>
          <div className="bg-surface border border-line rounded-[12px] p-6 text-center">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
              Exact Age
            </p>
            <p className="font-display text-3xl sm:text-4xl font-bold text-ink mt-2 tabular-nums">
              {result.years} <span className="text-lg font-semibold text-ink-muted">years</span>{' '}
              {result.months} <span className="text-lg font-semibold text-ink-muted">months</span>{' '}
              {result.days} <span className="text-lg font-semibold text-ink-muted">days</span>
            </p>
            <button
              type="button"
              onClick={() => void copy(summaryText, 'age')}
              className="mt-4 min-h-[38px] px-4 rounded-[8px] border border-line bg-canvas hover:bg-surface-raised text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'age' ? <Check className="w-4 h-4 text-ok-text" /> : <Copy className="w-4 h-4" />}
              <span>{copiedKey === 'age' ? 'Copied summary' : 'Copy result'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'Next birthday', value: result.daysToNextBday === 0 ? 'Today!' : `${result.daysToNextBday} days` },
              { label: 'Next birthday day', value: result.nextBdayWeekday },
              { label: 'Day born', value: result.weekdayBorn },
              { label: 'Zodiac sign', value: result.zodiac },
              { label: 'Total months', value: result.totalMonths.toLocaleString() },
              { label: 'Total weeks', value: result.totalWeeks.toLocaleString() },
              { label: 'Total days', value: result.totalDays.toLocaleString() },
              { label: 'Total hours', value: result.totalHours.toLocaleString() },
            ].map((item) => (
              <div key={item.label} className="bg-surface border border-line rounded-[10px] p-4">
                <p className="text-[12px] text-ink-subtle">{item.label}</p>
                <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">{item.value}</p>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
];

function EmiCalculator() {
  const [currency, setCurrency] = useState('INR');
  const [principal, setPrincipal] = useState(2500000);
  const [annualRate, setAnnualRate] = useState(8.5);
  const [tenureUnit, setTenureUnit] = useState<'years' | 'months'>('years');
  const [tenureVal, setTenureVal] = useState(20);

  const sym = CURRENCIES.find((c) => c.code === currency)?.symbol || '₹';

  const calc = useMemo(() => {
    const P = Number.isFinite(principal) ? Math.max(0, principal) : 0;
    const rawTenure = Number.isFinite(tenureVal) ? Math.max(1, tenureVal) : 1;
    const totalMonths = Math.max(
      1,
      Math.min(1200, Math.round(rawTenure * (tenureUnit === 'years' ? 12 : 1)))
    );
    const safeRate = Number.isFinite(annualRate) ? Math.max(0, Math.min(100, annualRate)) : 0;
    const r = safeRate / 12 / 100;

    const factor = Math.pow(1 + r, totalMonths);
    const rawEmi = r === 0 || !Number.isFinite(factor) || factor === 1 ? P / totalMonths : (P * r * factor) / (factor - 1);
    const emi = Number.isFinite(rawEmi) ? rawEmi : 0;
    const totalPayment = emi * totalMonths;
    const totalInterest = Math.max(0, totalPayment - P);
    const principalPct = totalPayment > 0 ? Math.max(0, Math.min(100, (P / totalPayment) * 100)) : 100;

    const yearlyRows: Array<{ year: number; principalPaid: number; interestPaid: number; balance: number }> = [];
    let balance = P;
    let yrPrincipal = 0;
    let yrInterest = 0;
    for (let m = 1; m <= totalMonths; m++) {
      const interest = balance * r;
      const princ = Math.min(balance, Math.max(0, emi - interest));
      balance = Math.max(0, balance - princ);
      yrPrincipal += princ;
      yrInterest += interest;
      if (m % 12 === 0 || m === totalMonths) {
        yearlyRows.push({
          year: Math.ceil(m / 12),
          principalPaid: yrPrincipal,
          interestPaid: yrInterest,
          balance,
        });
        yrPrincipal = 0;
        yrInterest = 0;
      }
    }

    return { principal: P, emi, totalPayment, totalInterest, principalPct, totalMonths, yearlyRows };
  }, [principal, annualRate, tenureUnit, tenureVal]);

  const fmt = (n: number) => `${sym}${Math.round(n).toLocaleString()}`;

  const exportCsv = () => {
    const lines = [
      'Year,Principal Paid,Interest Paid,Ending Balance',
      ...calc.yearlyRows.map(
        (row) =>
          `${row.year},${row.principalPaid.toFixed(2)},${row.interestPaid.toFixed(2)},${row.balance.toFixed(2)}`
      ),
    ];
    downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }), 'emi-schedule.csv');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-surface border border-line rounded-[12px] p-5 space-y-4">
          <label className="block">
            <span className="text-[13px] font-semibold text-ink">Currency</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="mt-1.5 w-full min-h-[40px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold text-ink">Loan amount ({sym})</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={principal}
              onChange={(e) => setPrincipal(Number(e.target.value))}
              className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold text-ink">Interest rate (% per year)</span>
            <input
              type="number"
              min={0}
              max={60}
              step={0.1}
              value={annualRate}
              onChange={(e) => setAnnualRate(Number(e.target.value))}
              className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums"
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block">
              <span className="text-[13px] font-semibold text-ink">Loan tenure</span>
              <input
                type="number"
                min={1}
                max={tenureUnit === 'years' ? 50 : 600}
                value={tenureVal}
                onChange={(e) => setTenureVal(Number(e.target.value))}
                className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold text-ink">Unit</span>
              <select
                value={tenureUnit}
                onChange={(e) => setTenureUnit(e.target.value as 'years' | 'months')}
                className="mt-1.5 w-full min-h-[42px] px-2 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink"
              >
                <option value="years">Years</option>
                <option value="months">Months</option>
              </select>
            </label>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-surface border border-line rounded-[12px] p-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">
              Monthly EMI
            </p>
            <p className="font-display text-3xl sm:text-4xl font-bold text-ink mt-1 tabular-nums">
              {fmt(calc.emi)}
              <span className="text-base font-medium text-ink-muted"> / month</span>
            </p>

            <div className="mt-5 h-3.5 w-full rounded-full overflow-hidden bg-surface-raised flex">
              <div
                style={{ width: `${calc.principalPct}%` }}
                className="bg-[var(--icon-blue)] h-full transition-all duration-200"
              />
              <div
                style={{ width: `${100 - calc.principalPct}%` }}
                className="bg-accent h-full transition-all duration-200"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-[12.5px] text-ink-muted tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--icon-blue)]" />
                Principal: {calc.principalPct.toFixed(1)}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-accent" />
                Interest: {(100 - calc.principalPct).toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-surface border border-line rounded-[10px] p-4">
              <p className="text-[12px] text-ink-subtle">Principal amount</p>
              <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">{fmt(calc.principal)}</p>
            </div>
            <div className="bg-surface border border-line rounded-[10px] p-4">
              <p className="text-[12px] text-ink-subtle">Total interest</p>
              <p className="font-display text-lg font-bold text-accent-text mt-1 tabular-nums">{fmt(calc.totalInterest)}</p>
            </div>
            <div className="bg-surface border border-line rounded-[10px] p-4">
              <p className="text-[12px] text-ink-subtle">Total payment ({calc.totalMonths} mo)</p>
              <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">{fmt(calc.totalPayment)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-line rounded-[12px] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center justify-between gap-3">
          <h2 className="text-[14px] font-bold text-ink">Yearly Amortization Schedule</h2>
          <button
            type="button"
            onClick={exportCsv}
            className="min-h-[34px] px-3 rounded-[7px] border border-line bg-canvas hover:bg-surface-raised text-[12.5px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
        <div className="overflow-x-auto max-h-[320px]">
          <table className="w-full text-[13px] tabular-nums">
            <thead className="bg-surface-raised text-ink-subtle text-left sticky top-0">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Year</th>
                <th className="py-2.5 px-4 font-semibold">Principal Paid</th>
                <th className="py-2.5 px-4 font-semibold">Interest Paid</th>
                <th className="py-2.5 px-4 font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {calc.yearlyRows.map((row) => (
                <tr key={row.year}>
                  <td className="py-2 px-4 font-semibold text-ink">Year {row.year}</td>
                  <td className="py-2 px-4 text-ink">{fmt(row.principalPaid)}</td>
                  <td className="py-2 px-4 text-accent-text">{fmt(row.interestPaid)}</td>
                  <td className="py-2 px-4 text-ink-muted">{fmt(row.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BmiCalculator() {
  const [unit, setUnit] = useState<'metric' | 'imperial'>('metric');
  const [cm, setCm] = useState(172);
  const [kg, setKg] = useState(68);
  const [feet, setFeet] = useState(5);
  const [inches, setInches] = useState(8);
  const [lbs, setLbs] = useState(150);

  const info = useMemo(() => {
    const heightM =
      unit === 'metric' ? Math.max(0.5, (Number(cm) || 0) / 100) : Math.max(0.5, ((Number(feet) || 0) * 12 + (Number(inches) || 0)) * 0.0254);
    const weightKg = unit === 'metric' ? Math.max(1, Number(kg) || 0) : Math.max(1, (Number(lbs) || 0) * 0.45359237);
    const bmi = weightKg / (heightM * heightM);

    const safeBmi = Number.isFinite(bmi) ? bmi : 0;
    const barPct = Math.max(3, Math.min(97, (safeBmi / 40) * 100));
    const category =
      safeBmi < 18.5
        ? { label: 'Underweight', tone: 'text-[var(--icon-blue)]', barPct }
        : safeBmi < 25
        ? { label: 'Healthy Weight', tone: 'text-ok-text', barPct }
        : safeBmi < 30
        ? { label: 'Overweight', tone: 'text-warn-text', barPct }
        : { label: 'Obese', tone: 'text-bad-text', barPct };

    const minHealthyKg = 18.5 * heightM * heightM;
    const maxHealthyKg = 24.9 * heightM * heightM;
    const rangeLabel =
      unit === 'metric'
        ? `${minHealthyKg.toFixed(1)} kg – ${maxHealthyKg.toFixed(1)} kg`
        : `${(minHealthyKg / 0.45359237).toFixed(0)} lbs – ${(maxHealthyKg / 0.45359237).toFixed(0)} lbs`;

    return { bmi, category, rangeLabel };
  }, [unit, cm, kg, feet, inches, lbs]);

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-line rounded-[12px] p-5 space-y-4">
        <div className="inline-flex rounded-[8px] border border-line bg-canvas p-1">
          {(['metric', 'imperial'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              className={`min-h-[34px] px-4 rounded-[6px] text-[13px] font-semibold cursor-pointer ${
                unit === u ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {u === 'metric' ? 'Metric (cm / kg)' : 'Imperial (ft / lbs)'}
            </button>
          ))}
        </div>

        {unit === 'metric' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[13px] font-semibold text-ink">Height (cm)</span>
              <input type="number" min={50} max={260} value={cm} onChange={(e) => setCm(Number(e.target.value))} className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums" />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold text-ink">Weight (kg)</span>
              <input type="number" min={10} max={400} value={kg} onChange={(e) => setKg(Number(e.target.value))} className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums" />
            </label>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-[13px] font-semibold text-ink">Height (ft)</span>
              <input type="number" min={2} max={8} value={feet} onChange={(e) => setFeet(Number(e.target.value))} className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums" />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold text-ink">Height (in)</span>
              <input type="number" min={0} max={11} value={inches} onChange={(e) => setInches(Number(e.target.value))} className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums" />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold text-ink">Weight (lbs)</span>
              <input type="number" min={20} max={900} value={lbs} onChange={(e) => setLbs(Number(e.target.value))} className="mt-1.5 w-full min-h-[42px] px-3 rounded-[8px] border border-line-strong bg-canvas text-[14px] text-ink tabular-nums" />
            </label>
          </div>
        )}
      </div>

      <div className="bg-surface border border-line rounded-[12px] p-6">
        <div className="text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-subtle">Your BMI</p>
          <p className="font-display text-4xl sm:text-5xl font-bold text-ink mt-1 tabular-nums">
            {info.bmi.toFixed(1)}
          </p>
          <p className={`text-[15px] font-bold mt-1 ${info.category.tone}`}>{info.category.label}</p>
          <p className="text-[13px] text-ink-muted mt-2">
            Healthy weight range for your height: <strong className="text-ink tabular-nums">{info.rangeLabel}</strong>
          </p>
        </div>

        <div className="mt-6 relative pt-3">
          <div className="h-3.5 w-full rounded-full overflow-hidden flex">
            <div className="w-[46.25%] bg-[var(--icon-blue)]" title="Underweight (<18.5)" />
            <div className="w-[16.25%] bg-ok" title="Healthy (18.5–24.9)" />
            <div className="w-[12.5%] bg-warn" title="Overweight (25–29.9)" />
            <div className="w-[25%] bg-bad" title="Obese (30+)" />
          </div>
          <div
            className="absolute top-1.5 -translate-x-1/2 w-3.5 h-6 rounded-sm bg-ink border-2 border-surface shadow-sm"
            style={{ left: `${info.category.barPct}%` }}
          />
          <div className="mt-2 flex justify-between text-[11px] text-ink-subtle tabular-nums">
            <span>Underweight (&lt;18.5)</span>
            <span>Normal (18.5–25)</span>
            <span>Overweight (25–30)</span>
            <span>Obese (30+)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PercentageCalculator() {
  const [p1, setP1] = useState(15);
  const [v1, setV1] = useState(200);
  const [x2, setX2] = useState(45);
  const [y2, setY2] = useState(180);
  const [fromVal, setFromVal] = useState(120);
  const [toVal, setToVal] = useState(150);
  const [price, setPrice] = useState(1000);
  const [rate, setRate] = useState(18);
  const [mode, setMode] = useState<'discount' | 'tax'>('discount');

  const safeNum = (v: number) => (Number.isFinite(v) ? v : 0);
  const r1 = safeNum((safeNum(p1) / 100) * safeNum(v1));
  const r2 = safeNum(y2) !== 0 ? safeNum((safeNum(x2) / safeNum(y2)) * 100) : null;
  const r3 = safeNum(fromVal) !== 0 ? safeNum(((safeNum(toVal) - safeNum(fromVal)) / safeNum(fromVal)) * 100) : null;
  const delta4 = safeNum((safeNum(price) * safeNum(rate)) / 100);
  const final4 = mode === 'discount' ? safeNum(price) - delta4 : safeNum(price) + delta4;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-surface border border-line rounded-[12px] p-5 space-y-3">
        <h2 className="text-[14px] font-bold text-ink">What is X% of Y?</h2>
        <div className="flex items-center gap-2 text-[14px]">
          <input type="number" value={p1} onChange={(e) => setP1(Number(e.target.value))} className="w-24 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
          <span className="text-ink-muted">% of</span>
          <input type="number" value={v1} onChange={(e) => setV1(Number(e.target.value))} className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
        </div>
        <p className="font-display text-2xl font-bold text-ink tabular-nums">= {r1.toLocaleString(undefined, { maximumFractionDigits: 4 })}</p>
      </div>

      <div className="bg-surface border border-line rounded-[12px] p-5 space-y-3">
        <h2 className="text-[14px] font-bold text-ink">X is what % of Y?</h2>
        <div className="flex items-center gap-2 text-[14px]">
          <input type="number" value={x2} onChange={(e) => setX2(Number(e.target.value))} className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
          <span className="text-ink-muted">of</span>
          <input type="number" value={y2} onChange={(e) => setY2(Number(e.target.value))} className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
        </div>
        <p className="font-display text-2xl font-bold text-ink tabular-nums">
          = {r2 === null ? '— (base cannot be 0)' : `${r2.toFixed(2)}%`}
        </p>
      </div>

      <div className="bg-surface border border-line rounded-[12px] p-5 space-y-3">
        <h2 className="text-[14px] font-bold text-ink">Percentage Increase / Decrease</h2>
        <div className="flex items-center gap-2 text-[14px]">
          <input type="number" value={fromVal} onChange={(e) => setFromVal(Number(e.target.value))} className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
          <span className="text-ink-muted">to</span>
          <input type="number" value={toVal} onChange={(e) => setToVal(Number(e.target.value))} className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
        </div>
        <p className={`font-display text-2xl font-bold tabular-nums ${r3 === null ? 'text-ink-muted' : r3 >= 0 ? 'text-ok-text' : 'text-bad-text'}`}>
          {r3 === null ? '— (starting value cannot be 0)' : `${r3 >= 0 ? '+' : ''}${r3.toFixed(2)}%`}
        </p>
      </div>

      <div className="bg-surface border border-line rounded-[12px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-ink">Discount / GST &amp; Tax</h2>
          <div className="inline-flex rounded-[6px] border border-line bg-canvas p-0.5 text-[12px]">
            {(['discount', 'tax'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                  mode === m ? 'bg-ink text-canvas' : 'text-ink-muted'
                }`}
              >
                {m === 'discount' ? 'Discount' : 'Add Tax'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[14px]">
          <input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
          <input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-20 min-h-[40px] px-2.5 rounded-[8px] border border-line-strong bg-canvas tabular-nums" />
          <span className="text-ink-muted">%</span>
        </div>
        <p className="font-display text-2xl font-bold text-ink tabular-nums">
          Final: {final4.toFixed(2)}{' '}
          <span className="text-[13px] font-medium text-ink-muted">
            ({mode === 'discount' ? 'Saved' : 'Tax'}: {delta4.toFixed(2)})
          </span>
        </p>
      </div>
    </div>
  );
}

function toWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function CaseConverter() {
  const [text, setText] = useState('');
  const { copiedKey, copy } = useCopyState();

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split(/\r?\n/).length : 0;

  const transform = (kind: string) => {
    if (!text) return;
    switch (kind) {
      case 'upper':
        setText(text.toUpperCase());
        break;
      case 'lower':
        setText(text.toLowerCase());
        break;
      case 'title':
        setText(
          text
            .toLowerCase()
            .replace(/(^|[\s\-_/(\["])([a-z\u00C0-\u024F])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase())
        );
        break;
      case 'sentence':
        setText(
          text
            .toLowerCase()
            .replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (c) => c.toUpperCase())
        );
        break;
      case 'camel': {
        const w = toWords(text).map((x) => x.toLowerCase());
        setText(w.map((x, i) => (i === 0 ? x : x.charAt(0).toUpperCase() + x.slice(1))).join(''));
        break;
      }
      case 'pascal': {
        setText(
          toWords(text)
            .map((x) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase())
            .join('')
        );
        break;
      }
      case 'snake':
        setText(toWords(text).map((x) => x.toLowerCase()).join('_'));
        break;
      case 'kebab':
        setText(toWords(text).map((x) => x.toLowerCase()).join('-'));
        break;
      case 'constant':
        setText(toWords(text).map((x) => x.toUpperCase()).join('_'));
        break;
      case 'trim':
        setText(
          text
            .split(/\r?\n/)
            .map((l) => l.trim().replace(/\s+/g, ' '))
            .join('\n')
            .trim()
        );
        break;
      case 'dedupe': {
        const seen = new Set<string>();
        setText(
          text
            .split(/\r?\n/)
            .filter((l) => {
              if (seen.has(l)) return false;
              seen.add(l);
              return true;
            })
            .join('\n')
        );
        break;
      }
    }
  };

  const buttons: Array<[string, string]> = [
    ['upper', 'UPPERCASE'],
    ['lower', 'lowercase'],
    ['title', 'Title Case'],
    ['sentence', 'Sentence case'],
    ['camel', 'camelCase'],
    ['pascal', 'PascalCase'],
    ['snake', 'snake_case'],
    ['kebab', 'kebab-case'],
    ['constant', 'CONSTANT_CASE'],
    ['trim', 'Trim Spaces'],
    ['dedupe', 'Remove Duplicates'],
  ];

  return (
    <div className="bg-surface border border-line rounded-[12px] p-5 space-y-4">
      <textarea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste or type any text, code identifier, or list here..."
        className="w-full p-3.5 rounded-[10px] border border-line-strong bg-canvas text-[14.5px] text-ink leading-relaxed"
      />
      <div className="flex flex-wrap gap-2">
        {buttons.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => transform(k)}
            className="min-h-[36px] px-3.5 rounded-[8px] border border-line bg-canvas hover:bg-surface-raised hover:border-line-strong text-[13px] font-semibold text-ink cursor-pointer"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-[13px] text-ink-muted tabular-nums">
        <span>
          {text.length.toLocaleString()} characters · {words.toLocaleString()} words · {lines.toLocaleString()} lines
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copy(text, 'case')}
            disabled={!text}
            className="min-h-[36px] px-3.5 rounded-[8px] bg-accent hover:bg-accent-hover disabled:opacity-45 text-on-accent font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'case' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedKey === 'case' ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), 'converted-text.txt')}
            disabled={!text}
            className="min-h-[36px] px-3.5 rounded-[8px] border border-line bg-canvas hover:bg-surface-raised disabled:opacity-45 text-ink font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={() => setText('')}
            disabled={!text}
            className="min-h-[36px] px-3 rounded-[8px] border border-line text-ink-muted hover:text-ink disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface DiffLine {
  kind: 'same' | 'add' | 'remove';
  text: string;
}

function computeLineDiff(left: string[], right: string[], ignoreCase: boolean, trimLines: boolean): DiffLine[] {
  const norm = (s: string) => {
    let out = trimLines ? s.trim() : s;
    if (ignoreCase) out = out.toLowerCase();
    return out;
  };
  const m = left.length;
  const n = right.length;
  // Guard memory for extremely large inputs
  if (m * n > 250_000) {
    const out: DiffLine[] = [];
    const maxLen = Math.max(m, n);
    for (let i = 0; i < maxLen; i++) {
      if (i < m && i < n && norm(left[i]) === norm(right[i])) out.push({ kind: 'same', text: left[i] });
      else {
        if (i < m) out.push({ kind: 'remove', text: left[i] });
        if (i < n) out.push({ kind: 'add', text: right[i] });
      }
    }
    return out;
  }

  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (norm(left[i]) === norm(right[j])) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (norm(left[i]) === norm(right[j])) {
      out.push({ kind: 'same', text: left[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: 'remove', text: left[i] });
      i++;
    } else {
      out.push({ kind: 'add', text: right[j] });
      j++;
    }
  }
  while (i < m) out.push({ kind: 'remove', text: left[i++] });
  while (j < n) out.push({ kind: 'add', text: right[j++] });
  return out;
}

function TextDiffChecker() {
  const [original, setOriginal] = useState('AmchiPDF is free.\nIt runs in your browser.\nZero watermarks.');
  const [modified, setModified] = useState('AmchiPDF is 100% free.\nIt runs in your browser.\nZero watermarks.\n70 online tools.');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [trimLines, setTrimLines] = useState(false);

  const diff = useMemo(
    () => computeLineDiff(original.split(/\r?\n/), modified.split(/\r?\n/), ignoreCase, trimLines),
    [original, modified, ignoreCase, trimLines]
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let same = 0;
    for (const d of diff) {
      if (d.kind === 'add') added++;
      else if (d.kind === 'remove') removed++;
      else same++;
    }
    return { added, removed, same };
  }, [diff]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-[13px] font-semibold text-ink">Original text</span>
          <textarea
            rows={7}
            value={original}
            onChange={(e) => setOriginal(e.target.value)}
            className="mt-1.5 w-full p-3 rounded-[10px] border border-line-strong bg-surface font-mono text-[13px] text-ink"
          />
        </label>
        <label className="block">
          <span className="text-[13px] font-semibold text-ink">Modified text</span>
          <textarea
            rows={7}
            value={modified}
            onChange={(e) => setModified(e.target.value)}
            className="mt-1.5 w-full p-3 rounded-[10px] border border-line-strong bg-surface font-mono text-[13px] text-ink"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-4 text-ink-muted">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />
            Ignore case
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={trimLines} onChange={(e) => setTrimLines(e.target.checked)} />
            Ignore leading/trailing spaces
          </label>
        </div>
        <div className="flex gap-3 font-mono text-[12.5px] font-semibold tabular-nums">
          <span className="text-ok-text">+{stats.added} added</span>
          <span className="text-bad-text">-{stats.removed} removed</span>
          <span className="text-ink-subtle">{stats.same} unchanged</span>
        </div>
      </div>

      <div className="bg-surface border border-line rounded-[12px] overflow-hidden font-mono text-[13px]">
        {diff.map((line, idx) => (
          <div
            key={idx}
            className={`px-4 py-1.5 whitespace-pre-wrap break-words border-b border-line/60 last:border-b-0 ${
              line.kind === 'add'
                ? 'bg-ok/15 text-ok-text'
                : line.kind === 'remove'
                ? 'bg-bad/15 text-bad-text line-through'
                : 'text-ink-muted'
            }`}
          >
            <span className="inline-block w-5 select-none opacity-75">
              {line.kind === 'add' ? '+' : line.kind === 'remove' ? '-' : ' '}
            </span>
            {line.text || ' '}
          </div>
        ))}
      </div>
    </div>
  );
}

const TOOL_HEADERS: Record<HighReachToolId, { title: string; subtitle: string }> = {
  'age-calculator': {
    title: 'Age Calculator',
    subtitle: 'Find your exact age in years, months, days, weeks, and hours, plus your next birthday countdown and zodiac sign.',
  },
  'emi-calculator': {
    title: 'EMI & Loan Calculator',
    subtitle: 'Calculate monthly home, car, or personal loan EMI, total interest, payment breakdown, and downloadable yearly schedule.',
  },
  'bmi-calculator': {
    title: 'BMI Calculator',
    subtitle: 'Check your Body Mass Index in Metric or Imperial units with WHO health categories and ideal weight range.',
  },
  'percentage-calculator': {
    title: 'Percentage, Discount & Tax Calculator',
    subtitle: 'Instantly solve percentages, percentage increase/decrease, discounts, and GST/VAT tax amounts.',
  },
  'case-converter': {
    title: 'Case Converter & Text Cleaner',
    subtitle: 'Switch text between UPPERCASE, lowercase, Title Case, camelCase, snake_case, kebab-case, and clean duplicates.',
  },
  'text-diff-checker': {
    title: 'Text Diff Checker',
    subtitle: 'Compare two drafts, contracts, or code snippets line-by-line to highlight additions, deletions, and changes.',
  },
};

export function HighReachTools({ toolId }: { toolId: HighReachToolId }) {
  const header = TOOL_HEADERS[toolId];
  return (
    <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8">
      <header className="mb-6">
        <p className="text-[12.5px] font-semibold text-accent-text uppercase tracking-[0.06em]">
          Runs privately on your device
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-ink tracking-[-0.02em] mt-1">
          {header.title}
        </h1>
        <p className="text-[15px] text-ink-muted mt-2 max-w-[66ch] leading-relaxed">
          {header.subtitle}
        </p>
      </header>

      {toolId === 'age-calculator' && <AgeCalculator />}
      {toolId === 'emi-calculator' && <EmiCalculator />}
      {toolId === 'bmi-calculator' && <BmiCalculator />}
      {toolId === 'percentage-calculator' && <PercentageCalculator />}
      {toolId === 'case-converter' && <CaseConverter />}
      {toolId === 'text-diff-checker' && <TextDiffChecker />}
    </section>
  );
}
