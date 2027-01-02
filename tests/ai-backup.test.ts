import { afterEach, describe, expect, it, vi } from 'vitest';
import { runTextInteraction } from '../server/aiRoutes.ts';

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const openAiAnswer = { status: 'completed', output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'Backup answer' }] }] };

function mockFetch(gemini: () => Response, openai: () => Response) {
  const calls: Array<{ host: string; init?: RequestInit }> = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const host = new URL(input instanceof Request ? input.url : String(input)).host;
    calls.push({ host, init });
    return host === 'api.openai.com' ? openai() : gemini();
  });
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('AI backup', () => {
  it('uses OpenAI when only its key is set', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    const calls = mockFetch(() => reply({}), () => reply(openAiAnswer));
    expect(await runTextInteraction('Be short.', 'Hello')).toBe('Backup answer');
    expect(calls.map((c) => c.host)).toEqual(['api.openai.com']);
    expect(JSON.parse(String(calls[0].init?.body))).toMatchObject({ instructions: 'Be short.', input: 'Hello', store: false });
  });

  it('falls back to OpenAI when Gemini refuses', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    const calls = mockFetch(() => reply({ error: { code: 403, message: 'PERMISSION_DENIED', status: 'PERMISSION_DENIED' } }, 403), () => reply(openAiAnswer));
    expect(await runTextInteraction('s', 'u')).toBe('Backup answer');
    expect(calls[0].host).toContain('googleapis.com');
  });

  it('does not wait long for a slow Gemini, and asks it for a quick answer', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    let geminiCalls = 0;
    let sent = '';
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const host = new URL(input instanceof Request ? input.url : String(input)).host;
      if (host === 'api.openai.com') return reply(openAiAnswer);
      geminiCalls += 1;
      const signal = init?.signal ?? (input as Request).signal;
      sent = input instanceof Request ? await input.clone().text() : String(init?.body);
      return new Promise<Response>((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    });
    const start = Date.now();
    expect(await runTextInteraction('s', 'u')).toBe('Backup answer');
    expect(Date.now() - start).toBeLessThan(18_000);
    expect(geminiCalls).toBe(1);
    expect(sent).toContain('"thinking_level":"minimal"');
  }, 25_000);

  it('says when an answer was cut short', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    mockFetch(() => reply({}), () => reply({ ...openAiAnswer, status: 'incomplete' }));
    expect(await runTextInteraction('s', 'u')).toContain('stops here');
  });

  it('stops at the daily limit and without any key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    vi.stubEnv('OPENAI_DAILY_LIMIT', '0');
    const calls = mockFetch(() => reply({}), () => reply(openAiAnswer));
    await expect(runTextInteraction('s', 'u')).rejects.toMatchObject({ status: 429 });
    vi.stubEnv('OPENAI_API_KEY', '');
    await expect(runTextInteraction('s', 'u')).rejects.toMatchObject({ missingKey: true });
    expect(calls).toHaveLength(0);
  });
});
