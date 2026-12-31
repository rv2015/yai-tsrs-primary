import { SYSTEM } from '../shared/coach-prompt.js';

export const coachReady = () => Boolean(process.env.AI_API_KEY);

export async function askCoach(summary, messages) {
  const res = await fetch((process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1') + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.AI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'openai/gpt-oss-120b',
      temperature: 0.4,
      max_tokens: 900,
      messages: [{ role: 'system', content: `${SYSTEM}\n\nLearner's rounded monthly data (US dollars): ${JSON.stringify(summary)}` }, ...messages],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`AI service returned HTTP ${res.status}`);
  const text = (await res.json()).choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('The AI service sent an empty answer');
  return text.replace(/\s*—\s*/g, ', ');
}
