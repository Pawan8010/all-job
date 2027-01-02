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

  it('moves on from a slow model, and asks Gemini for quick answers', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    const sent: Array<{ model: string; generation_config: unknown }> = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      if (new URL(request.url).host === 'api.openai.com') return reply(openAiAnswer);
      sent.push(JSON.parse(await request.text()));
      return sent.length === 1 ? new Promise<Response>(() => {}) : reply({ error: { code: 429, message: 'quota' } }, 429);
    });
    const start = Date.now();
    expect(await runTextInteraction('s', 'u')).toBe('Backup answer');
    expect(Date.now() - start).toBeLessThan(18_000);
    expect(sent.map((body) => body.model)).toEqual(['gemini-3.5-flash-lite', 'gemini-helium']);
    for (const body of sent) expect(body.generation_config).toEqual({ thinking_level: 'minimal' });
  }, 25_000);

  it('tells visitors that Gemini is busy, not that the backup key is wrong', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-gemini');
    vi.stubEnv('OPENAI_API_KEY', 'wrong');
    mockFetch(() => reply({ error: { code: 429, message: 'quota' } }, 429), () => reply({}, 401));
    await expect(runTextInteraction('s', 'u')).rejects.toMatchObject({ status: 429 });
  });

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
