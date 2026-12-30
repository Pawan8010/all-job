/**
 * Real deterministic on-device document analysis utilities used automatically
 * whenever server-side GEMINI_API_KEY is not configured. Always surfaced
 * transparently as local on-device analysis (never pretending to be Gemini).
 */

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with',
  'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'once',
  'here', 'there', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other',
  'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will',
  'just', 'should', 'now', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do',
  'does', 'did', 'this', 'that', 'these', 'those', 'of', 'as', 'it', 'its', 'they', 'them', 'their',
  'we', 'our', 'you', 'your', 'i', 'me', 'my', 'he', 'him', 'his', 'she', 'her', 'what', 'which', 'who',
  'would', 'could', 'shall', 'may', 'might', 'must', 'also', 'using', 'used', 'per',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9%$€£₹.+-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function splitIntoChunks(text: string): Array<{ page?: number; text: string }> {
  const chunks: Array<{ page?: number; text: string }> = [];
  let currentPage: number | undefined;

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const pageMatch = line.match(/^(?:\[Page\s+(\d+)\]|---\s*Page\s+(\d+)\s*---)$/i);
    if (pageMatch) {
      currentPage = Number(pageMatch[1] || pageMatch[2]);
      continue;
    }
    // Split long paragraphs into crisp sentences while keeping bullets intact
    if (/^[-*•]\s+/.test(line)) {
      chunks.push({ page: currentPage, text: line.replace(/^[-*•]\s+/, '').trim() });
    } else {
      const parts = line
        .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 16);
      if (parts.length > 0) {
        for (const p of parts) chunks.push({ page: currentPage, text: p });
      } else if (line.length >= 12) {
        chunks.push({ page: currentPage, text: line });
      }
    }
  }
  return chunks;
}

function extractHighlights(text: string): string[] {
  const hits = new Set<string>();
  const patterns = [
    /(?:\$|€|£|₹)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|m|b|million|billion|usd|inr|eur))?/gi,
    /\b\d+(?:\.\d+)?%\b/g,
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,\s*\d{4})?\b/gi,
    /\b20\d{2}\b/g,
    /\b\d[\d,]*\+?\s+(?:users|teams|customers|participants|problems|countries|months|days|years|hours|percent)\b/gi,
  ];
  for (const re of patterns) {
    const matches = text.match(re) || [];
    for (const m of matches) {
      const clean = m.trim();
      if (clean && hits.size < 10) hits.add(clean);
    }
  }
  return Array.from(hits);
}

function buildTermFreq(text: string): Map<string, number> {
  const tf = new Map<string, number>();
  for (const tok of tokenize(text)) {
    tf.set(tok, (tf.get(tok) || 0) + 1);
  }
  return tf;
}

export function localSummarize(
  text: string,
  mode: 'concise' | 'detailed' | 'bullets' | 'eli5',
  _language?: string
): string {
  const clean = text.trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const chunks = splitIntoChunks(clean);
  if (chunks.length === 0) {
    return 'Please paste more document text to generate a summary.';
  }

  const tf = buildTermFreq(clean);
  const scored = chunks.map((chunk, idx) => {
    const toks = tokenize(chunk.text);
    const unique = new Set(toks);
    let score = 0;
    for (const t of unique) {
      score += tf.get(t) || 0;
    }
    if (toks.length > 0) score = score / Math.sqrt(toks.length);
    // Boost opening lines and lines containing figures/dates/metrics
    if (idx < 2) score *= 1.35;
    if (/\d|%|\$|€|£|₹|cgpa|rank|winner|certified|deadline|due|effective/i.test(chunk.text)) {
      score *= 1.25;
    }
    if (chunk.text.length > 260) score *= 0.85;
    return { ...chunk, idx, score };
  });

  const targetCount = mode === 'detailed' ? Math.min(8, chunks.length) : mode === 'bullets' ? Math.min(7, chunks.length) : Math.min(5, chunks.length);
  const top = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx);

  const highlights = extractHighlights(clean);
  const readingMin = Math.max(1, Math.round(words / 220));

  if (mode === 'bullets') {
    const lines = [
      '### Key Bullet Points',
      ...top.map((c) => `- ${c.text}${c.page ? ` *(Page ${c.page})*` : ''}`),
    ];
    if (highlights.length > 0) {
      lines.push('', '### Notable Numbers & Dates', `- ${highlights.join(' · ')}`);
    }
    return lines.join('\n');
  }

  if (mode === 'eli5') {
    const simpleLead = top
      .slice(0, 3)
      .map((c) => c.text.replace(/\s+/g, ' '))
      .join(' ');
    const lines = [
      '### Plain-Language Overview',
      `This document is about **${words.toLocaleString()} words** (~${readingMin} min read). Here are the main points without extra clutter:`,
      '',
      simpleLead,
      '',
      '### What Stands Out Most',
      ...top.slice(0, 4).map((c) => `- ${c.text}`),
    ];
    return lines.join('\n');
  }

  if (mode === 'detailed') {
    const lines = [
      '### Executive Overview',
      top
        .slice(0, 2)
        .map((c) => c.text)
        .join(' '),
      '',
      '### Detailed Takeaways',
      ...top.map((c) => `- ${c.text}${c.page ? ` *(Page ${c.page})*` : ''}`),
    ];
    if (highlights.length > 0) {
      lines.push('', '### Key Figures, Metrics & Dates', ...highlights.map((h) => `- ${h}`));
    }
    lines.push('', `---\n*On-device analysis: ${words.toLocaleString()} words · ~${readingMin} min read · ${chunks.length} segments scanned*`);
    return lines.join('\n');
  }

  // concise (default)
  const lines = [
    '### Executive Summary',
    top
      .slice(0, 2)
      .map((c) => c.text)
      .join(' '),
    '',
    '### Key Takeaways',
    ...top.map((c) => `- ${c.text}${c.page ? ` *(Page ${c.page})*` : ''}`),
  ];
  if (highlights.length > 0) {
    lines.push('', '### Key Numbers & Dates', `- ${highlights.join(' · ')}`);
  }
  lines.push('', `---\n*Summarized on-device (${words.toLocaleString()} words → ~${readingMin} min read)*`);
  return lines.join('\n');
}

export function localAskDocument(text: string, question: string): string {
  const chunks = splitIntoChunks(text);
  const qTokens = tokenize(question);
  if (chunks.length === 0 || qTokens.length === 0) {
    return 'Please load a document and ask a specific question with a few keywords.';
  }

  const scored = chunks
    .map((chunk) => {
      const lower = chunk.text.toLowerCase();
      let score = 0;
      let matched = 0;
      for (const tok of qTokens) {
        const hit =
          tok.length <= 4 && /^[a-z0-9]+$/.test(tok)
            ? new RegExp(`\\b${tok}\\b`, 'i').test(lower)
            : lower.includes(tok);
        if (hit) {
          matched += 1;
          score += tok.length >= 5 ? 2 : 1;
        }
      }
      if (lower.includes(question.toLowerCase().trim())) score += 4;
      return { ...chunk, score, matched };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  if (scored.length === 0) {
    return 'That information is not mentioned in the provided document.';
  }

  const lines = [
    '### Most Relevant Passages',
    ...scored.map(
      (c) => `- "${c.text}"${c.page ? ` *(Page ${c.page})*` : ''}`
    ),
    '',
    '---\n*Matched locally using keyword retrieval on your document text.*',
  ];
  return lines.join('\n');
}

export function localRewriteText(
  text: string,
  tone: 'proofread' | 'professional' | 'concise' | 'friendly' | 'formal' | 'academic' | 'simplify',
  _instructions?: string
): string {
  let out = text.replace(/\r\n/g, '\n');
  const changes: string[] = [];

  const beforeWs = out;
  out = out.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (out !== beforeWs.trim()) changes.push('Normalized extra spaces and blank lines');

  const beforeDup = out;
  out = out.replace(/\b(\w+)\s+\1\b/gi, '$1');
  if (out !== beforeDup) changes.push('Removed duplicate consecutive words');

  const beforePunct = out;
  out = out
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:!?])([A-Za-z])/g, '$1 $2')
    .replace(/([a-z]{2,})\.([A-Z][a-z])/g, '$1. $2');
  if (out !== beforePunct) changes.push('Fixed spacing around punctuation');

  const beforeCap = out;
  out = out.replace(/(^|[.!?]\s+|\n)([a-z])/g, (_, pre: string, ch: string) => `${pre}${ch.toUpperCase()}`);
  if (out !== beforeCap) changes.push('Capitalized sentence openings');

  if (tone === 'concise') {
    const fillers: Array<[RegExp, string]> = [
      [/\bin order to\b/gi, 'to'],
      [/\bdue to the fact that\b/gi, 'because'],
      [/\bat this point in time\b/gi, 'now'],
      [/\bin the event that\b/gi, 'if'],
      [/\bvery\s+/gi, ''],
      [/\breally\s+/gi, ''],
      [/\bbasically,?\s*/gi, ''],
      [/\bactually,?\s*/gi, ''],
      [/\bjust\s+/gi, ''],
    ];
    let hit = false;
    for (const [re, rep] of fillers) {
      if (re.test(out)) {
        out = out.replace(re, rep);
        hit = true;
      }
    }
    if (hit) changes.push('Tightened wordy filler phrases for brevity');
  } else if (tone === 'professional' || tone === 'formal') {
    const upgrades: Array<[RegExp, string]> = [
      [/\bgonna\b/gi, 'going to'],
      [/\bwanna\b/gi, 'want to'],
      [/\bkinda\b/gi, 'somewhat'],
      [/\bASAP\b/g, 'as soon as possible'],
      [/\bcan't\b/gi, 'cannot'],
      [/\bdon't\b/gi, 'do not'],
      [/\bwon't\b/gi, 'will not'],
      [/\bi'm\b/gi, 'I am'],
      [/\bget back to you\b/gi, 'follow up with you'],
      [/\bthanks a lot\b/gi, 'thank you very much'],
    ];
    let hit = false;
    for (const [re, rep] of upgrades) {
      if (re.test(out)) {
        out = out.replace(re, rep);
        hit = true;
      }
    }
    if (hit) changes.push(`Upgraded informal phrasing to ${tone} style`);
  } else if (tone === 'simplify') {
    const swaps: Array<[RegExp, string]> = [
      [/\butilize\b/gi, 'use'],
      [/\bcommence\b/gi, 'start'],
      [/\bterminate\b/gi, 'end'],
      [/\bsubsequently\b/gi, 'then'],
      [/\bapproximately\b/gi, 'about'],
      [/\bdemonstrate\b/gi, 'show'],
      [/\bimplement\b/gi, 'build'],
      [/\bfacilitate\b/gi, 'help'],
    ];
    let hit = false;
    for (const [re, rep] of swaps) {
      if (re.test(out)) {
        out = out.replace(re, rep);
        hit = true;
      }
    }
    if (hit) changes.push('Replaced complex terms with clearer everyday words');
  }

  out = out.replace(/\bi\b/g, 'I').replace(/[ \t]{2,}/g, ' ').trim();

  if (changes.length === 0) {
    changes.push('Text already looked clean; preserved original meaning and structure');
  }

  return `${out}\n\n---\n### Key changes\n${changes.map((c) => `- ${c}`).join('\n')}`;
}

const ACTION_VERBS = [
  'led', 'built', 'created', 'designed', 'developed', 'launched', 'improved', 'reduced',
  'increased', 'achieved', 'solved', 'engineered', 'automated', 'managed', 'delivered',
  'mentored', 'contributed', 'optimized', 'scaled', 'architected', 'implemented', 'published',
  'won', 'ranked', 'earned', 'certified', 'drove', 'spearheaded', 'migrated', 'streamlined',
];

export function localResumeCoach(
  action: 'review' | 'bullets' | 'cover-letter' | 'summary',
  resumeText: string,
  targetRole?: string,
  jobDescription?: string
): string {
  const clean = resumeText.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const lower = clean.toLowerCase();

  const sections = [
    { name: 'Contact info (email/phone/LinkedIn)', ok: /@|\+?\d{10}|linkedin|github/i.test(clean) },
    { name: 'Education', ok: /education|b\.?tech|bachelor|master|degree|university|college|cgpa|gpa/i.test(clean) },
    { name: 'Experience / Projects', ok: /experience|intern|engineer|developer|manager|project|built|led/i.test(clean) },
    { name: 'Skills', ok: /skills|python|java|sql|react|typescript|aws|docker|figma|c\+\+/i.test(clean) },
    { name: 'Achievements / Certifications', ok: /award|winner|rank|certif|gsoc|hackathon|honors|publication/i.test(clean) },
  ];

  const metrics = clean.match(/(?:\d+(?:\.\d+)?%|\$[\d,]+|\b\d{1,3}(?:,\d{3})+\+?|\b\d+\+\s*[a-z]+|\brank\s*[\d,]+)/gi) || [];
  const usedVerbs = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, 'i').test(lower));

  const missingJdKeywords: string[] = [];
  let jdScoreText = '';
  if (jobDescription && jobDescription.trim().length >= 15) {
    const jdTokens = Array.from(new Set(tokenize(jobDescription))).filter((t) => t.length >= 4);
    const matched = jdTokens.filter((t) => lower.includes(t));
    for (const t of jdTokens) {
      if (!lower.includes(t) && missingJdKeywords.length < 10) missingJdKeywords.push(t);
    }
    const pct = jdTokens.length > 0 ? Math.round((matched.length / jdTokens.length) * 100) : 0;
    jdScoreText = `- **Job Description Keyword Match:** ${pct}% (${matched.length}/${jdTokens.length} core terms found)`;
  }

  const rawLines = clean
    .split(/\n+/)
    .flatMap((l) => l.split(/[•·]/))
    .map((l) => l.replace(/^[-*\s]+/, '').trim())
    .filter((l) => l.length >= 18);

  if (action === 'bullets') {
    const upgraded = rawLines.slice(0, 7).map((line) => {
      const startsStrong = ACTION_VERBS.some((v) => line.toLowerCase().startsWith(v));
      const cleaned = line.replace(/\.$/, '');
      const hasMetric = /\d|%|\$/.test(cleaned);
      return `- ${startsStrong ? '' : 'Delivered: '}${cleaned.charAt(0).toUpperCase()}${cleaned.slice(1)}${hasMetric ? '.' : ', resulting in [X]% improvement.'}`;
    });
    return [
      `### Action-Driven Bullet Upgrades${targetRole ? ` (${targetRole})` : ''}`,
      ...(upgraded.length > 0 ? upgraded : ['- Paste individual experience lines to generate upgraded bullet points.']),
      '',
      '*Replace `[X]` placeholders only with your real measured numbers.*',
    ].join('\n');
  }

  if (action === 'summary') {
    const roleLabel = targetRole?.trim() || 'your target role';
    const topMetric = metrics[0] ? ` with verified highlights such as ${metrics[0]}` : '';
    const verbHighlight = usedVerbs.slice(0, 3).join(', ') || 'building and delivering';
    return [
      '### 3 ATS-Friendly Summary Options',
      `- **Option A (Concise & Direct):** Results-focused candidate targeting **${roleLabel}**${topMetric}. Experienced in ${verbHighlight} impactful work across real-world projects.`,
      `- **Option B (Impact-Focused):** Driven professional bringing ${metrics.length > 0 ? `${metrics.length} quantified achievements` : 'hands-on project execution'} and practical technical foundations to ${roleLabel}.`,
      `- **Option C (Growth & Versatility):** Collaborative problem-solver combining strong fundamentals, continuous learning, and measurable execution for **${roleLabel}** roles.`,
      '',
      '*Edit details above to match your exact years of experience and core tools.*',
    ].join('\n');
  }

  if (action === 'cover-letter') {
    const roleLabel = targetRole?.trim() || 'the open role';
    const evidence = rawLines.slice(0, 2).join(' ');
    return [
      '### Draft Cover Letter',
      'Dear Hiring Manager,',
      '',
      `I am excited to apply for **${roleLabel}** at [Company Name]. My background aligns closely with this opportunity, backed by hands-on execution and measurable outcomes.`,
      '',
      evidence || 'In my recent work, I have focused on solving practical problems cleanly and collaborating across teams to ship reliable results.',
      '',
      'I would welcome the chance to discuss how my skills and track record can contribute to [Company Name]. Thank you for your time and consideration.',
      '',
      'Best regards,\n[Your Name]',
    ].join('\n');
  }

  // review (default)
  const presentCount = sections.filter((s) => s.ok).length;
  const atsScore = Math.min(
    98,
    Math.round(
      (presentCount / sections.length) * 45 +
        Math.min(metrics.length, 6) * 5 +
        Math.min(usedVerbs.length, 6) * 3.5 +
        (words.length >= 180 && words.length <= 750 ? 10 : 4)
    )
  );

  const lines = [
    `### ATS & Recruiter Readiness Score: **${atsScore}/100**`,
    `- **Word count:** ${words.length} words ${words.length < 180 ? '(consider expanding project impact)' : words.length > 850 ? '(consider tightening to 1–2 crisp pages)' : '(solid range)'}`,
    `- **Quantified metrics detected:** ${metrics.length}${metrics.length > 0 ? ` (${metrics.slice(0, 5).join(', ')})` : ' — add real numbers, %, or scale!'}`,
    `- **Action verbs detected:** ${usedVerbs.length}${usedVerbs.length > 0 ? ` (${usedVerbs.slice(0, 6).join(', ')})` : ''}`,
    ...(jdScoreText ? [jdScoreText] : []),
    '',
    '### Section Checklist',
    ...sections.map((s) => `- ${s.ok ? '✅' : '⚠️'} ${s.name}`),
  ];

  if (missingJdKeywords.length > 0) {
    lines.push('', '### Missing Keywords from Job Description', `- ${missingJdKeywords.join(', ')}`);
  }

  lines.push(
    '',
    '### Quick Upgrades',
    '- Lead each bullet with a strong action verb followed by the tool/method and measured result.',
    '- Keep formatting single-column with clear headings for clean ATS parsing.',
    '',
    '---\n*Analyzed instantly on-device — zero data uploaded.*'
  );
  return lines.join('\n');
}
