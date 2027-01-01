import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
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
  scoreTyping,
  type CgpaFormula,
  type NumberSystem,
  type UnitGroup,
} from '../../lib/everyday';
import { CopyButton, Field, Results, SelectField, ToolPage, buttonClass, inputClass, panelClass, quietButtonClass, readNumber, rupees } from './toolKit';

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
  const [group, setGroup] = useState<UnitGroup>('Length');
  const [from, setFrom] = useState('Foot');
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
  const [value, setValue] = useState('125000.50');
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

const PASSAGES: Record<string, { label: string; lang: string; text: string }> = {
  en: {
    label: 'English',
    lang: 'en',
    text: 'Good typing is a habit built a little each day. Keep your eyes on the screen, rest your fingers on the home row, and let accuracy come before speed. When you make fewer mistakes you stop less often, and your pace rises on its own. Ten calm minutes of practice every morning will help more than one long and tiring session at the end of the week. Sit up straight, relax your shoulders, and take a short break whenever your hands feel tired.',
  },
  hi: {
    label: 'हिन्दी',
    lang: 'hi',
    text: 'अच्छी टाइपिंग रोज के थोड़े अभ्यास से आती है। अपनी नजर स्क्रीन पर रखें और उंगलियों को सही जगह पर टिकाएं। पहले शुद्धता पर ध्यान दें, गति अपने आप बढ़ जाएगी। कम गलतियां करने से आपको बार बार रुकना नहीं पड़ता। हर सुबह दस मिनट का शांत अभ्यास सप्ताह में एक लंबे अभ्यास से अधिक लाभ देता है।',
  },
  mr: {
    label: 'मराठी',
    lang: 'mr',
    text: 'चांगले टायपिंग रोजच्या थोड्या सरावाने येते. आपली नजर पडद्यावर ठेवा आणि बोटे योग्य जागी ठेवा. आधी अचूकतेकडे लक्ष द्या, वेग आपोआप वाढेल. चुका कमी झाल्या की पुन्हा पुन्हा थांबावे लागत नाही. दररोज सकाळी दहा मिनिटांचा शांत सराव आठवड्यातून एकदा केलेल्या लांब सरावापेक्षा जास्त उपयोगी ठरतो.',
  },
};

function TypingTest() {
  const [lang, setLang] = useState('en');
  const [minutes, setMinutes] = useState('1');
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const passage = PASSAGES[lang];
  const limit = Number(minutes) * 60;

  // Repeat the passage so nobody runs out of text before the time is up.
  const target = Array.from({ length: Number(minutes) * 3 }, () => passage.text).join(' ');

  useEffect(() => {
    if (startedAt === null || finished) return;
    const timer = window.setInterval(() => {
      const seconds = (Date.now() - startedAt) / 1000;
      setElapsed(Math.min(seconds, limit));
      if (seconds >= limit) setFinished(true);
    }, 200);
    return () => window.clearInterval(timer);
  }, [startedAt, finished, limit]);

  const reset = () => {
    setTyped('');
    setStartedAt(null);
    setElapsed(0);
    setFinished(false);
    inputRef.current?.focus();
  };

  const score = scoreTyping(target, typed, elapsed);
  const expected = Array.from(target);
  const position = Array.from(typed).length;
  // Move the visible text forward by whole words as the typist advances.
  const from = position < 60 ? 0 : target.indexOf(' ', expected.slice(0, position - 60).join('').length) + 1;
  const done = expected.slice(0, position).join('').slice(from);
  const next = expected.slice(position).join('').slice(0, 320).replace(/\s\S*$/, '');

  return (
    <>
      <div className={grid}>
        <SelectField label="Language" value={lang} onChange={(v) => { setLang(v); reset(); }} options={Object.entries(PASSAGES).map(([id, p]) => [id, p.label] as const)} />
        <SelectField label="Time" value={minutes} onChange={(v) => { setMinutes(v); reset(); }} options={[['1', '1 minute'], ['2', '2 minutes'], ['5', '5 minutes']]} />
      </div>
      <p lang={passage.lang} className={`${panelClass} text-[18px] leading-relaxed text-ink select-none`}>
        <span className="text-ink-subtle">{done}</span>
        <span className="underline decoration-2 decoration-accent underline-offset-4">{next.split(' ')[0]}</span>
        {next.slice(next.split(' ')[0].length)}
      </p>
      <label className="block text-[13px] font-semibold text-ink">
        {finished ? 'Time is up' : 'Type the text here. The clock starts with your first letter.'}
        <textarea
          ref={inputRef}
          lang={passage.lang}
          value={typed}
          readOnly={finished}
          rows={4}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onPaste={(e) => e.preventDefault()}
          onChange={(e) => {
            if (startedAt === null) setStartedAt(Date.now());
            setTyped(e.target.value);
          }}
          className={`${inputClass} py-2 text-[18px]`}
        />
      </label>
      <Results
        empty=""
        items={[
          [finished ? 'Your speed' : 'Speed so far', `${score.wpm} words a minute`],
          ['Accuracy', `${score.accuracy}%`],
          ['Mistakes', String(score.mistakes)],
          ['Time left', `${Math.ceil(limit - elapsed)} s`],
        ]}
      />
      <button type="button" onClick={reset} className={quietButtonClass}>
        <RotateCcw className="w-4 h-4" /> Start again
      </button>
      <p className="text-[13px] text-ink-muted">One word counts as 5 correct characters, the usual standard. For Hindi and Marathi, switch on your Unicode keyboard first.</p>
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
