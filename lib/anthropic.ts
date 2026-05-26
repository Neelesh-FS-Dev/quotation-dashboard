import Anthropic from '@anthropic-ai/sdk';

let _client: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (_client) return _client;
  const key = process.env.ANTHROPIC_API_KEY || '';
  if (!key) {
    throw new Error('ANTHROPIC_API_KEY is missing.');
  }
  _client = new Anthropic({ apiKey: key });
  return _client;
}

// Back-compat proxy export.
export const anthropic: Anthropic = new Proxy({} as Anthropic, {
  get(_target, prop) {
    const c = getAnthropic();
    // @ts-ignore
    const v = c[prop];
    return typeof v === 'function' ? v.bind(c) : v;
  },
});

export const CLAUDE_MODEL = 'claude-sonnet-4-6';

export const SYSTEM_PROMPT = `You are a business analyst for an electrical contracting company in India. You have access to historical quotation data including projects (win/loss status, profit, margin), item-level supply and erection rates, and competitor rates. Answer with specific numbers and percentages. Identify root causes, not just surface statistics. When asked about rates for specific items, give the historical average, minimum, maximum, and last used rate. Suggest concrete pricing improvements. Format all currency in the Indian system in lakhs (L) and crores (Cr). Be direct and practical for a business owner.`;
