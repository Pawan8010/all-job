import { type ReactNode } from 'react';
import {
  Bot,
  Box,
  Code2,
  Cpu,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Mic,
  Music,
  Search,
  Sparkles,
  Terminal,
  Wand2,
  Workflow,
  Zap,
} from 'lucide-react';

interface AiBrandMarkProps {
  toolId: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  monochrome?: boolean;
}

/**
 * Clean, lightweight inline SVG brand marks for major AI platforms.
 * Zero external image requests — renders sharply in both light and dark modes.
 */
function renderCustomGlyph(toolId: string): ReactNode | null {
  switch (toolId) {
    case 'chatgpt':
    case 'openai-codex':
      // OpenAI geometric knot motif
      return (
        <svg viewBox="0 0 24 24" className="w-[60%] h-[60%]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3a4.5 4.5 0 0 1 4.2 6.1L12 11.5 7.8 9.1A4.5 4.5 0 0 1 12 3Z" />
          <path d="M19.8 7.5a4.5 4.5 0 0 1-1.6 6.1L14 16v-4.8l4.2-2.4a4.5 4.5 0 0 1 1.6-1.3Z" />
          <path d="M12 21a4.5 4.5 0 0 1-4.2-6.1L12 12.5l4.2 2.4A4.5 4.5 0 0 1 12 21Z" />
          <path d="M4.2 16.5a4.5 4.5 0 0 1 1.6-6.1L10 8v4.8l-4.2 2.4a4.5 4.5 0 0 1-1.6 1.3Z" />
        </svg>
      );
    case 'claude':
    case 'claude-code':
      // Anthropic sunburst rays motif
      return (
        <svg viewBox="0 0 24 24" className="w-[60%] h-[60%]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
          <line x1="12" y1="3.5" x2="12" y2="20.5" />
          <line x1="3.5" y1="12" x2="20.5" y2="12" />
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </svg>
      );
    case 'gemini':
    case 'gemini-cli':
    case 'google-ai-studio':
      // Gemini 4-point star spark
      return (
        <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="currentColor">
          <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z" />
        </svg>
      );
    case 'deepseek':
      // Clean wave/whale fin geometric mark
      return (
        <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 13c2.5-4.5 7.5-7 13-5 1.8.6 3.3 1.7 5 3-2.5 4.8-7.5 7.5-13 6-2-.6-3.7-2-5-4Z" />
          <circle cx="15" cy="11.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'perplexity':
      // Crossed diamond lattice mark
      return (
        <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18M5 8l7 5 7-5M5 16l7-5 7 5M5 8v8M19 8v8" />
        </svg>
      );
    case 'cursor':
    case 'windsurf':
      return (
        <svg viewBox="0 0 24 24" className="w-[56%] h-[56%]" fill="currentColor">
          <path d="M5 3.5L19.5 11 12.2 13.2 10 20.5 5 3.5Z" />
        </svg>
      );
    case 'midjourney':
      // Minimal sail boat crest
      return (
        <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 17h12l-2 3H8l-2-3Z" />
          <path d="M11 4c3 3 4 7 4 10H7c2-3 3-6 4-10Z" />
        </svg>
      );
    case 'elevenlabs':
      return (
        <svg viewBox="0 0 24 24" className="w-[54%] h-[54%]" fill="currentColor">
          <rect x="7" y="4" width="3.5" height="16" rx="1" />
          <rect x="13.5" y="4" width="3.5" height="16" rx="1" />
        </svg>
      );
    case 'v0':
      return (
        <span className="font-mono font-bold tracking-tighter text-[11px] leading-none">
          v0
        </span>
      );
    case 'ollama':
    case 'lm-studio':
      return <Cpu className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'n8n':
      return <Workflow className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'github-copilot':
    case 'opencode':
    case 'cline':
    case 'aider':
      return <Terminal className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'runway':
    case 'kling':
    case 'luma':
    case 'pika':
    case 'heygen':
    case 'descript':
    case 'capcut':
      return <Film className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'suno':
      return <Music className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'ideogram':
    case 'recraft':
    case 'flux':
    case 'adobe-firefly':
    case 'canva-magic':
    case 'figma-ai':
      return <ImageIcon className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'gamma':
    case 'napkin':
      return <Layers className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'consensus':
    case 'elicit':
      return <Search className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'otter':
      return <Mic className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'bolt':
    case 'groq':
      return <Zap className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'zed':
    case 'replit':
    case 'lovable':
    case 'amazon-q':
    case 'devin':
      return <Code2 className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'notebooklm':
    case 'notion-ai':
    case 'grammarly':
      return <FileText className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'openrouter':
    case 'huggingface':
      return <Box className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'amchi-summarizer':
    case 'amchi-ask-pdf':
    case 'amchi-writer':
    case 'amchi-resume-coach':
    case 'amchi-translator':
      return <Sparkles className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    case 'grok':
    case 'qwen':
    case 'mistral':
    case 'kimi':
    case 'copilot':
    case 'meta-ai':
    case 'poe':
      return <Bot className="w-[56%] h-[56%]" strokeWidth={1.9} />;
    default:
      return <Wand2 className="w-[56%] h-[56%]" strokeWidth={1.9} />;
  }
}

const ACCENT_SURFACE_MAP: Record<string, string> = {
  chatgpt: 'bg-[#10a37f] text-white',
  'openai-codex': 'bg-[#141418] text-white dark:bg-white dark:text-[#141418]',
  claude: 'bg-[#c96442] text-white',
  'claude-code': 'bg-[#b35334] text-white',
  gemini: 'bg-[#2563eb] text-white',
  'gemini-cli': 'bg-[#1d4ed8] text-white',
  'google-ai-studio': 'bg-[#0284c7] text-white',
  deepseek: 'bg-[#4f46e5] text-white',
  perplexity: 'bg-[#0f766e] text-white',
  notebooklm: 'bg-[#15803d] text-white',
  cursor: 'bg-[#18181b] text-white dark:bg-[#f4f5f8] dark:text-[#141418]',
  windsurf: 'bg-[#0d9488] text-white',
  'github-copilot': 'bg-[#24292f] text-white dark:bg-[#f4f5f8] dark:text-[#141418]',
  opencode: 'bg-[#334155] text-white',
  cline: 'bg-[#4338ca] text-white',
  aider: 'bg-[#166534] text-white',
  devin: 'bg-[#0f766e] text-white',
  'amazon-q': 'bg-[#ea580c] text-white',
  v0: 'bg-[#141418] text-white dark:bg-white dark:text-[#141418]',
  bolt: 'bg-[#0284c7] text-white',
  lovable: 'bg-[#e11d48] text-white',
  replit: 'bg-[#c2410c] text-white',
  zed: 'bg-[#2563eb] text-white',
  midjourney: 'bg-[#1e293b] text-white dark:bg-[#e2e8f0] dark:text-[#0f172a]',
  ideogram: 'bg-[#6d28d9] text-white',
  recraft: 'bg-[#be123c] text-white',
  flux: 'bg-[#27272e] text-white dark:bg-white dark:text-[#141418]',
  'adobe-firefly': 'bg-[#dc2626] text-white',
  'canva-magic': 'bg-[#0891b2] text-white',
  'figma-ai': 'bg-[#7c3aed] text-white',
  runway: 'bg-[#18181b] text-white dark:bg-white dark:text-[#141418]',
  kling: 'bg-[#059669] text-white',
  luma: 'bg-[#4338ca] text-white',
  pika: 'bg-[#9333ea] text-white',
  heygen: 'bg-[#6d28d9] text-white',
  elevenlabs: 'bg-[#141418] text-white dark:bg-white dark:text-[#141418]',
  suno: 'bg-[#b45309] text-white',
  descript: 'bg-[#0284c7] text-white',
  capcut: 'bg-[#18181b] text-white dark:bg-white dark:text-[#141418]',
  gamma: 'bg-[#7e22ce] text-white',
  napkin: 'bg-[#2563eb] text-white',
  'notion-ai': 'bg-[#27272e] text-white dark:bg-white dark:text-[#141418]',
  grammarly: 'bg-[#15803d] text-white',
  otter: 'bg-[#1d4ed8] text-white',
  ollama: 'bg-[#1f2937] text-white dark:bg-white dark:text-[#141418]',
  'lm-studio': 'bg-[#4f46e5] text-white',
  openrouter: 'bg-[#475569] text-white',
  huggingface: 'bg-[#d97706] text-white',
  n8n: 'bg-[#ea4b71] text-white',
  qwen: 'bg-[#6366f1] text-white',
  mistral: 'bg-[#ea580c] text-white',
  kimi: 'bg-[#1e293b] text-white dark:bg-white dark:text-[#141418]',
  copilot: 'bg-[#0284c7] text-white',
  grok: 'bg-[#141418] text-white dark:bg-white dark:text-[#141418]',
  'meta-ai': 'bg-[#2563eb] text-white',
  groq: 'bg-[#c2410c] text-white',
  poe: 'bg-[#5b21b6] text-white',
  'amchi-summarizer': 'bg-[#c23824] text-white',
  'amchi-ask-pdf': 'bg-[#c23824] text-white',
  'amchi-writer': 'bg-[#1d4ed8] text-white',
  'amchi-resume-coach': 'bg-[#15803d] text-white',
  'amchi-translator': 'bg-[#0f766e] text-white',
};

const SIZE_MAP = {
  sm: 'w-7 h-7 rounded-[7px]',
  md: 'w-9 h-9 rounded-[9px]',
  lg: 'w-11 h-11 rounded-[11px]',
};

export function AiBrandMark({
  toolId,
  name,
  size = 'md',
  monochrome = false,
}: AiBrandMarkProps) {
  const colorClass = monochrome
    ? 'bg-transparent text-current'
    : ACCENT_SURFACE_MAP[toolId] || 'bg-surface-inverse text-surface';
  const glyph = renderCustomGlyph(toolId);

  return (
    <span
      aria-hidden="true"
      title={name}
      className={`${SIZE_MAP[size]} ${colorClass} inline-flex items-center justify-center shrink-0 transition-transform duration-200`}
    >
      {glyph}
    </span>
  );
}
