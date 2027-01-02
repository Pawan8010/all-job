import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Shuffle, Target } from 'lucide-react';
import { makeTypingText, repeatShuffled, scoreTyping, splitLetters, toWords, type TypingLanguage, type TypingLevel } from '../../lib/typing';
import { CopyButton, Results, SelectField, buttonClass, inputClass, panelClass, quietButtonClass } from './toolKit';

const LANGUAGES: Array<readonly [TypingLanguage, string]> = [['en', 'English'], ['hi', 'हिन्दी'], ['mr', 'मराठी']];
const TIMES: Array<readonly [string, string]> = [['30', '30 seconds'], ['60', '1 minute'], ['120', '2 minutes'], ['300', '5 minutes'], ['600', '10 minutes']];
const LEVELS: Array<readonly [TypingLevel | 'own', string]> = [
  ['easy', 'Easy: common words'],
  ['normal', 'Normal: sentences'],
  ['hard', 'Hard: numbers and symbols'],
  ['own', 'My own text'],
];
const STORAGE_KEY = 'amchipdf_typing_v1';
/** Words shown at once: the line being typed, plus what comes next. */
const PAGE = 20;
const AHEAD = 14;

interface Attempt {
  test: string;
  label: string;
  wpm: number;
  accuracy: number;
  at: number;
}

function readAttempts(): Attempt[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((a): a is Attempt => typeof a?.wpm === 'number' && typeof a?.accuracy === 'number' && typeof a?.test === 'string') : [];
  } catch {
    return [];
  }
}

/** A mistake is red and underlined, so it does not depend on seeing colour. */
const WRONG = 'text-bad-text underline decoration-wavy underline-offset-4';

const Word = memo(function Word({ word, typed, current }: { word: string; typed: string | null; current: boolean }) {
  if (!current) {
    return <span className={typed === null ? '' : typed === word ? 'text-ok-text' : WRONG}>{word} </span>;
  }
  const actual = splitLetters(typed ?? '');
  const letters = splitLetters(word);
  return (
    <>
      <span data-current-word="" className="rounded-[4px] bg-surface-raised ring-1 ring-line-strong px-0.5 -mx-0.5">
        {letters.map((letter, i) => (
          <span
            key={i}
            className={
              i >= actual.length
                ? ''
                : actual[i] === letter || (i === actual.length - 1 && letter.startsWith(actual[i]))
                ? 'text-ok-text'
                : WRONG
            }
          >
            {letter}
          </span>
        ))}
        {actual.length > letters.length && <span className={WRONG}>{actual.slice(letters.length).join('')}</span>}
      </span>{' '}
    </>
  );
});

export function TypingTest() {
  const [lang, setLang] = useState<TypingLanguage>('en');
  const [level, setLevel] = useState<TypingLevel | 'own'>('normal');
  const [time, setTime] = useState('60');
  const [ownText, setOwnText] = useState('');
  const [practice, setPractice] = useState(false);
  const [words, setWords] = useState(() => makeTypingText('en', 'normal', 60));
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const [attempts, setAttempts] = useState(readAttempts);
  const [record, setRecord] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const limit = Number(time);
  const test = `${lang}:${level}:${time}`;
  const score = useMemo(() => scoreTyping(words, typed, elapsed), [words, typed, elapsed]);
  const best = attempts.filter((a) => a.test === test).reduce((top, a) => Math.max(top, a.wpm), 0);

  const begin = (next: string[], focus = true) => {
    setWords(next);
    setTyped('');
    setStartedAt(null);
    setElapsed(0);
    setFinished(false);
    setRecord(false);
    if (focus) inputRef.current?.focus();
  };
  const newText = (l = lang, v = level, t = time, own = ownText, focus = false) => {
    setPractice(false);
    begin(v === 'own' ? toWords(own) : makeTypingText(l, v, Number(t)), focus);
  };

  const finish = (text: string, seconds: number) => {
    setElapsed(seconds);
    setFinished(true);
    const result = scoreTyping(words, text, seconds);
    if (practice || result.wpm === 0) return;
    setRecord(best > 0 && result.wpm > best);
    const label = [LANGUAGES.find(([id]) => id === lang)![1], LEVELS.find(([id]) => id === level)![1].split(':')[0], TIMES.find(([id]) => id === time)![1]].join(', ');
    // Keep the best result of every kind of test as well as the newest ones.
    const all = [{ test, label, wpm: result.wpm, accuracy: result.accuracy, at: Date.now() }, ...attempts];
    const next = all.filter((a, i) => i < 20 || !all.some((b, j) => j !== i && b.test === a.test && (b.wpm > a.wpm || (b.wpm === a.wpm && j < i))));
    setAttempts(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage is blocked: results last until the page is closed.
    }
  };

  // The timer always calls the newest version of this, with the text typed so far.
  const tick = useRef(() => {});
  tick.current = () => {
    if (startedAt === null || finished) return;
    const seconds = (Date.now() - startedAt) / 1000;
    if (seconds >= limit) finish(typed, limit);
    else setElapsed(seconds);
  };
  useEffect(() => {
    if (startedAt === null || finished) return;
    const timer = window.setInterval(() => tick.current(), 200);
    return () => window.clearInterval(timer);
  }, [startedAt, finished]);

  const typedWords = toWords(typed);
  const current = Math.max(0, typedWords.length - (/\s$/.test(typed) || typed === '' ? 0 : 1));
  const from = Math.floor(current / PAGE) * PAGE;
  const ready = words.length >= 3;
  // Speed jumps about wildly in the first moments.
  const speed = elapsed < 2 && !finished ? '–' : `${score.wpm} WPM`;
  const left = Math.ceil(limit - elapsed);

  return (
    <>
      <div className={`${panelClass} grid grid-cols-1 sm:grid-cols-3 gap-4`}>
        <SelectField label="Language" value={lang} onChange={(v) => { setLang(v as TypingLanguage); newText(v as TypingLanguage); }} options={LANGUAGES} />
        <SelectField label="Text" value={level} onChange={(v) => { setLevel(v as TypingLevel | 'own'); newText(lang, v as TypingLevel | 'own'); }} options={LEVELS} />
        <SelectField label="Time" value={time} onChange={(v) => { setTime(v); newText(lang, level, v); }} options={TIMES} />
        {level === 'own' && (
          <label className="sm:col-span-3 block text-[13px] font-semibold text-ink">
            Paste the text you want to practise
            <textarea
              value={ownText}
              maxLength={20000}
              rows={4}
              lang={lang}
              onChange={(e) => { setOwnText(e.target.value); newText(lang, 'own', time, e.target.value); }}
              className={`${inputClass} py-2`}
            />
          </label>
        )}
      </div>

      <dl className="grid grid-cols-4 gap-2 text-center">
        {[
          ['Time left', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`],
          ['Speed', speed],
          ['Accuracy', `${score.accuracy}%`],
          ['Best', best ? `${best} WPM` : '–'],
        ].map(([name, value]) => (
          <div key={name} className="rounded-[10px] border border-line bg-surface px-1 py-2.5">
            <dt className="text-[11.5px] text-ink-muted">{name}</dt>
            <dd className="font-display text-[16px] sm:text-[20px] font-bold text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="h-1.5 rounded-full bg-surface-raised overflow-hidden" aria-hidden="true">
        <div className="h-full bg-accent transition-[width] duration-200 ease-linear motion-reduce:transition-none" style={{ width: `${(elapsed / limit) * 100}%` }} />
      </div>

      {practice && !finished && <p className="text-[14px] text-ink-muted">Practice: only the words you missed. This is not saved.</p>}
      {ready ? (
        <p lang={lang} data-typing-text="" className={`${panelClass} min-h-[132px] text-[19px] leading-[1.9] text-ink select-none break-words`}>
          {words.slice(from, from + PAGE + AHEAD).map((word, i) => {
            const n = from + i;
            return <Word key={n} word={word} typed={typedWords[n] ?? null} current={!finished && n === current} />;
          })}
        </p>
      ) : (
        <p className={`${panelClass} text-[15px] text-ink-muted`}>Paste at least three words above to begin.</p>
      )}

      <label className="block text-[13px] font-semibold text-ink">
        {finished ? 'Finished' : 'Type here. The clock starts with your first letter.'}
        <textarea
          ref={inputRef}
          lang={lang}
          value={typed}
          readOnly={finished || !ready}
          rows={3}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          onChange={(e) => {
            const text = e.target.value;
            if (text.trim() === '' && startedAt === null) return;
            const now = Date.now();
            const start = startedAt ?? now;
            const seconds = (now - start) / 1000;
            if (seconds >= limit) return finish(typed, limit);
            if (startedAt === null) setStartedAt(now);
            setTyped(text);
            // A short text can be finished before the time is up.
            const done = toWords(text);
            const last = words[words.length - 1];
            if (done.length > words.length || (done.length === words.length && (/\s$/.test(text) || done[done.length - 1] === last))) finish(text, Math.max(seconds, 1));
          }}
          className={`${inputClass} py-2 text-[18px]`}
        />
      </label>

      <div aria-live="polite" className="space-y-4">
        {finished && (
          <>
            {record && <p className="text-[16px] font-semibold text-ok-text">New personal best!</p>}
            <Results
              empty=""
              items={[
                ['Your speed', `${score.wpm} words a minute`],
                ['Accuracy', `${score.accuracy}%`],
                ['Wrong letters', String(score.mistakes)],
                ['Time', `${Math.round(elapsed)} s`],
              ]}
            />
            {score.missed.length > 0 && (
              <div className={panelClass}>
                <h2 className="text-[15px] font-semibold text-ink">Words to practise</h2>
                <p lang={lang} className="mt-1.5 text-[16px] text-ink-muted break-words">{score.missed.slice(0, 20).join(' · ')}</p>
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => newText(lang, level, time, ownText, true)} className={finished ? buttonClass : quietButtonClass}>
          {level === 'own' ? <RotateCcw className="w-4 h-4" /> : <Shuffle className="w-4 h-4" />} {level === 'own' ? 'Start again' : 'New text'}
        </button>
        {level !== 'own' && (
          <button type="button" onClick={() => begin(words)} className={quietButtonClass}>
            <RotateCcw className="w-4 h-4" /> Same text again
          </button>
        )}
        {finished && score.missed.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPractice(true);
              begin(repeatShuffled(score.missed.slice(0, 20), Math.ceil((limit / 60) * 200)));
            }}
            className={quietButtonClass}
          >
            <Target className="w-4 h-4" /> Practise missed words
          </button>
        )}
        {finished && <CopyButton text={`My typing speed: ${score.wpm} WPM with ${score.accuracy}% accuracy. Try it: ${window.location.origin}/typing-test`} label="Copy result" />}
      </div>

      {attempts.length > 0 && (
        <section className={panelClass}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-ink">Your last results</h2>
            <button
              type="button"
              onClick={() => {
                setAttempts([]);
                try {
                  window.localStorage.removeItem(STORAGE_KEY);
                } catch {
                  // Nothing was stored.
                }
              }}
              className="min-h-[36px] text-[13px] text-ink-muted underline underline-offset-4 cursor-pointer"
            >
              Clear
            </button>
          </div>
          <ul className="mt-2 divide-y divide-line text-[14px]">
            {attempts.slice(0, 5).map((a) => (
              <li key={a.at} className="py-2 flex flex-wrap justify-between gap-x-4">
                <span className="text-ink-muted">{a.label}</span>
                <span className="font-semibold text-ink tabular-nums">{a.wpm} WPM · {a.accuracy}%</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-[13px] text-ink-muted">
        Five correct characters count as one word (WPM), the usual standard. Results are saved only in this browser. For Hindi and Marathi, switch on your Unicode keyboard first.
      </p>
    </>
  );
}
