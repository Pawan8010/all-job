import { useState } from 'react';
import {
  CGPA_FORMULAS,
  UNIT_GROUPS,
  addDays,
  calculateDiscount,
  calculateFd,
  calculateGst,
  calculateSip,
  cgpaToPercent,
  convertUnit,
  daysBetween,
  decodeText,
  encodeText,
  numberToWords,
  type CgpaFormula,
  type NumberSystem,
  type UnitGroup,
} from '../../lib/everyday';
import { CopyButton, Field, Results, SelectField, ToolPage, buttonClass, inputClass, panelClass, quietButtonClass, readNumber, rupees } from './toolKit';
import { TypingTest } from './TypingTest';
import { useVariant } from './VariantContext';

const grid = `${panelClass} grid grid-cols-1 sm:grid-cols-2 gap-4`;
const percent = (v: number) => `${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%`;

function Gst() {
  const [amount, setAmount] = useState('1000');
  const [rate, setRate] = useState('18');
  const [mode, setMode] = useState('add');
  const a = readNumber(amount);
  const r = readNumber(rate, 0, 100);
  const out = a !== null && r !== null ? calculateGst(a, r, mode as 'add' | 'remove') : null;
  return (
    <>
      <div className={grid}>
        <Field label="Amount (₹)" value={amount} onChange={setAmount} min={0} />
        <SelectField
          label="Calculation"
          value={mode}
          onChange={setMode}
          options={[['add', 'Add GST to this amount'], ['remove', 'Amount already includes GST']]}
        />
        <Field label="GST rate (%)" value={rate} onChange={setRate} min={0} max={100} />
        <div role="group" aria-label="Common GST rates" className="flex items-end gap-2">
          {['5', '18', '40'].map((v) => (
            <button key={v} type="button" aria-pressed={rate === v} onClick={() => setRate(v)} className={`${rate === v ? buttonClass : quietButtonClass} flex-1`}>
              {v}%
            </button>
          ))}
        </div>
      </div>
      <Results
        empty="Enter an amount and a GST rate from 0 to 100."
        items={
          out && [
            [mode === 'add' ? 'Total with GST' : 'Amount before GST', rupees(mode === 'add' ? out.total : out.base)],
            [mode === 'add' ? 'Amount before GST' : 'Total with GST', rupees(mode === 'add' ? out.base : out.total)],
            ['GST (IGST, between states)', rupees(out.tax)],
            ['CGST + SGST (same state)', `${rupees(out.half)} + ${rupees(out.half)}`],
          ]
        }
      />
      <p className="text-[13px] text-ink-muted">
        5%, 18% and 40% are the main rates since 22 September 2025. Some goods have their own rate, so type it if yours is different.
      </p>
    </>
  );
}

function Sip() {
  const [monthly, setMonthly] = useState('5000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('10');
  const [stepUp, setStepUp] = useState('0');
  const [m, r, y, s] = [readNumber(monthly, 1), readNumber(rate, 0, 100), readNumber(years, 0.5, 60), readNumber(stepUp, 0, 100)];
  const out = m !== null && r !== null && y !== null && s !== null ? calculateSip(m, r, y, s) : null;
  return (
    <>
      <div className={grid}>
        <Field label="Monthly investment (₹)" value={monthly} onChange={setMonthly} />
        <Field label="Expected return (% a year)" value={rate} onChange={setRate} />
        <Field label="Years" value={years} onChange={setYears} />
        <Field label="Increase each year (%)" value={stepUp} onChange={setStepUp} />
      </div>
      <Results
        empty="Enter an investment, a return up to 100% and 0.5 to 60 years."
        items={out && [['Estimated value', rupees(out.value)], ['You invest', rupees(out.invested)], ['Estimated gain', rupees(out.gain)]]}
      />
      <p className="text-[13px] text-ink-muted">This is an estimate. Market returns go up and down and are not guaranteed.</p>
    </>
  );
}

function Fd() {
  const [amount, setAmount] = useState('100000');
  const [rate, setRate] = useState('7');
  const [years, setYears] = useState('5');
  const [times, setTimes] = useState('4');
  const [a, r, y] = [readNumber(amount, 1), readNumber(rate, 0, 100), readNumber(years, 0.01, 60)];
  const out = a !== null && r !== null && y !== null ? calculateFd(a, r, y, Number(times)) : null;
  return (
    <>
      <div className={grid}>
        <Field label="Deposit (₹)" value={amount} onChange={setAmount} />
        <Field label="Interest rate (% a year)" value={rate} onChange={setRate} />
        <Field label="Years" value={years} onChange={setYears} />
        <SelectField
          label="Interest added"
          value={times}
          onChange={setTimes}
          options={[['4', 'Every 3 months (most banks)'], ['12', 'Every month'], ['2', 'Every 6 months'], ['1', 'Every year']]}
        />
      </div>
      <Results
        empty="Enter a deposit, an interest rate and up to 60 years."
        items={out && [['Maturity amount', rupees(out.value)], ['Interest earned', rupees(out.interest)]]}
      />
      <p className="text-[13px] text-ink-muted">Before tax. Your bank may round or count days differently.</p>
    </>
  );
}

function Discount() {
  const [price, setPrice] = useState('1999');
  const [off, setOff] = useState('20');
  const [extra, setExtra] = useState('0');
  const [p, o, e] = [readNumber(price), readNumber(off, 0, 100), readNumber(extra, 0, 100)];
  const out = p !== null && o !== null && e !== null ? calculateDiscount(p, o, e) : null;
  return (
    <>
      <div className={`${panelClass} grid grid-cols-1 sm:grid-cols-3 gap-4`}>
        <Field label="Original price (₹)" value={price} onChange={setPrice} />
        <Field label="Discount (%)" value={off} onChange={setOff} />
        <Field label="Extra discount (%)" value={extra} onChange={setExtra} />
      </div>
      <Results
        empty="Enter a price and discounts from 0 to 100%."
        items={out && [['You pay', rupees(out.final)], ['You save', rupees(out.saved)], ['Total discount', percent(out.effectivePercent)]]}
      />
      <p className="text-[13px] text-ink-muted">The extra discount is taken from the already reduced price, as most shops do.</p>
    </>
  );
}

function Cgpa() {
  const [cgpa, setCgpa] = useState('8.5');
  const [formula, setFormula] = useState<string>('cbse');
  const c = readNumber(cgpa, 0, 10);
  return (
    <>
      <div className={grid}>
        <Field label="CGPA (out of 10)" value={cgpa} onChange={setCgpa} min={0} max={10} />
        <SelectField
          label="Formula"
          value={formula}
          onChange={setFormula}
          options={Object.entries(CGPA_FORMULAS).map(([id, f]) => [id, f.label] as const)}
        />
      </div>
      <Results
        empty="Enter a CGPA from 0 to 10."
        items={c === null ? null : [['Percentage', percent(cgpaToPercent(c, formula as CgpaFormula))]]}
      />
      <p className="text-[13px] text-ink-muted">Universities use different formulas. Check your marksheet or university website before using this on a form.</p>
    </>
  );
}

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function Days() {
  const [from, setFrom] = useState(localToday);
  const [to, setTo] = useState(() => `${new Date().getFullYear()}-12-31`);
  const [inclusive, setInclusive] = useState(false);
  const [add, setAdd] = useState('90');
  const out = daysBetween(from, to, inclusive);
  const later = add.trim() === '' ? null : addDays(from, Number(add));
  return (
    <>
      <div className={grid}>
        <Field label="From" type="date" value={from} onChange={setFrom} />
        <Field label="To" type="date" value={to} onChange={setTo} />
        <label className="flex items-center gap-2 text-[14px] text-ink cursor-pointer min-h-[44px]">
          <input type="checkbox" checked={inclusive} onChange={(e) => setInclusive(e.target.checked)} className="w-5 h-5" />
          Count the last day too
        </label>
      </div>
      <Results
        empty="Choose two dates."
        items={
          out && [
            ['Days between', out.days.toLocaleString('en-IN')],
            ['Weeks and days', `${out.weeks} weeks, ${out.extraDays} days`],
            ['Monday to Friday', out.weekdays.toLocaleString('en-IN')],
            ['Saturday and Sunday', out.weekendDays.toLocaleString('en-IN')],
          ]
        }
      />
      <div className={grid}>
        <Field label="Add days to the first date (use − to go back)" value={add} onChange={setAdd} />
        <div aria-live="polite">
          <p className="text-[13px] font-semibold text-ink">Date</p>
          <p className="mt-3 text-[17px] font-semibold text-ink">{later ?? 'Enter a whole number of days.'}</p>
        </div>
      </div>
    </>
  );
}

function UnitConverter() {
  const unit = useVariant()?.preset.unit;
  const [group, setGroup] = useState<UnitGroup>((unit?.group as UnitGroup) ?? 'Length');
  const [from, setFrom] = useState(unit?.from ?? 'Foot');
  const [value, setValue] = useState('1');
  const units = Object.keys(UNIT_GROUPS[group]);
  const v = readNumber(value, group === 'Temperature' ? -1e9 : 0);
  return (
    <>
      <div className={`${panelClass} grid grid-cols-1 sm:grid-cols-3 gap-4`}>
        <SelectField
          label="Type"
          value={group}
          onChange={(next) => {
            setGroup(next as UnitGroup);
            setFrom(Object.keys(UNIT_GROUPS[next as UnitGroup])[0]);
          }}
          options={Object.keys(UNIT_GROUPS).map((g) => [g, g] as const)}
        />
        <Field label="Value" value={value} onChange={setValue} />
        <SelectField label="Unit" value={from} onChange={setFrom} options={units.map((u) => [u, u] as const)} />
      </div>
      {v === null ? (
        <Results items={null} empty="Enter a number." />
      ) : (
        <dl aria-live="polite" className={`${panelClass} divide-y divide-line !py-1`}>
          {units.filter((u) => u !== from).map((u) => (
            <div key={u} className="flex justify-between gap-4 py-3">
              <dt className="text-[14px] text-ink-muted">{u}</dt>
              <dd className="text-[16px] font-semibold text-ink tabular-nums text-right break-all">
                {convertUnit(group, v, from, u).toLocaleString('en-IN', { maximumSignificantDigits: 8 })}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function Words() {
  const [value, setValue] = useState(useVariant()?.preset.words ?? '125000.50');
  const [system, setSystem] = useState('indian');
  const [style, setStyle] = useState('currency');
  const words = numberToWords(value, system as NumberSystem, style === 'currency');
  return (
    <>
      <div className={`${panelClass} grid grid-cols-1 sm:grid-cols-3 gap-4`}>
        <Field label="Number" type="text" value={value} onChange={setValue} placeholder="1,25,000.50" />
        <SelectField
          label="System"
          value={system}
          onChange={setSystem}
          options={[['indian', 'Indian (lakh, crore)'], ['international', 'International (million)']]}
        />
        <SelectField label="Style" value={style} onChange={setStyle} options={[['currency', 'Rupees, for cheques'], ['number', 'Plain number']]} />
      </div>
      <Results items={words ? [['In words', words]] : null} empty="Enter a number with up to 15 digits and 2 decimal places." />
      <CopyButton text={words ?? ''} label="Copy words" />
    </>
  );
}

function Encoder() {
  const [kind, setKind] = useState('base64');
  const [direction, setDirection] = useState('encode');
  const [text, setText] = useState('');
  let output = '';
  let error = '';
  try {
    if (text) output = (direction === 'encode' ? encodeText : decodeText)(text, kind as 'base64' | 'url');
  } catch (err) {
    error = err instanceof URIError ? 'This text contains a broken character.' : (err as Error).message;
  }
  return (
    <>
      <div className={grid}>
        <SelectField label="Format" value={kind} onChange={setKind} options={[['base64', 'Base64'], ['url', 'URL encoding']]} />
        <SelectField label="Direction" value={direction} onChange={setDirection} options={[['encode', 'Encode'], ['decode', 'Decode']]} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <label className="block text-[13px] font-semibold text-ink">
          Your text
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} className={`${inputClass} py-2 font-mono`} />
        </label>
        <label className="block text-[13px] font-semibold text-ink">
          Result
          <textarea value={output} readOnly rows={8} className={`${inputClass} py-2 font-mono`} />
        </label>
      </div>
      {error && <p role="alert" className="text-[14px] text-bad-text">{error}</p>}
      <CopyButton text={output} label="Copy result" />
      <p className="text-[13px] text-ink-muted">Encoding is not encryption: anyone can decode it, so don&apos;t use it to hide passwords.</p>
    </>
  );
}

const TOOLS = {
  'gst-calculator': Gst,
  'sip-calculator': Sip,
  'fd-calculator': Fd,
  'discount-calculator': Discount,
  'cgpa-to-percentage': Cgpa,
  'days-calculator': Days,
  'unit-converter': UnitConverter,
  'number-to-words': Words,
  'encoder-decoder': Encoder,
  'typing-test': TypingTest,
};

export function EverydayTools({ toolId }: { toolId: string }) {
  const Tool = TOOLS[toolId as keyof typeof TOOLS];
  return (
    <ToolPage toolId={toolId}>
      <Tool />
    </ToolPage>
  );
}
