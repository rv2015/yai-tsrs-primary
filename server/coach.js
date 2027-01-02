import { runAgent } from '../shared/agent.js';
import { aiSummary } from '../shared/analysis.js';
import { brief } from '../shared/coach-prompt.js';

async function complete(env, messages, signal) {
  const res = await fetch((env.AI_BASE_URL || 'https://api.groq.com/openai/v1') + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AI_API_KEY}` },
    body: JSON.stringify({
      model: env.AI_MODEL || 'openai/gpt-oss-120b',
      temperature: 0.4,
      max_tokens: 1400,
      messages,
    }),
    signal,
  });
  if (!res.ok) throw new Error(`AI service returned HTTP ${res.status}`);
  const text = (await res.json()).choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('The AI service sent an empty answer');
  return text;
}

// One question from the learner can take a few short rounds with the AI, and 45 seconds at most.
export function askCoach(env, a, progress, messages, at) {
  const system = { role: 'system', content: brief(aiSummary(a, progress), at) }; const signal = AbortSignal.timeout(45000);
  return runAgent((talk) => complete(env, [system, ...talk], signal), a, progress, messages);
}
