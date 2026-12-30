/**
 * aiClient.js — thin wrapper for the AI proxy endpoint.
 *
 * The proxy only serves signed-in premium users, so every request carries the
 * Firebase ID token; the server verifies it and checks the Master's Vault.
 */
import { auth } from '@/lib/firebase';

const AI_BASE = import.meta.env.VITE_AI_API_URL ?? '';

const ERROR_MESSAGES = {
  sign_in_required: 'Please sign in to use the AI coach.',
  invalid_token: 'Your sign-in has expired. Please sign out and back in.',
  premium_required: "The AI coach is part of Master's Vault.",
  premium_check_unavailable: "Couldn't verify your purchase right now. Please try again in a moment.",
};

async function postChat(body) {
  const user = auth.currentUser;
  if (!user) throw new Error(ERROR_MESSAGES.sign_in_required);
  const token = await user.getIdToken();

  const res = await fetch(`${AI_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let code = '';
    let text = res.statusText;
    try {
      const data = await res.json();
      code = data?.error ?? '';
      text = code || text;
    } catch { /* non-JSON error body */ }
    throw new Error(ERROR_MESSAGES[code] ?? `AI request failed: ${text}`);
  }

  const data = await res.json();
  // Support both {content: "..."} and {result: "..."} shapes
  return data.content ?? data.result ?? '';
}

/** Flag an AI reply so the developer can review it. */
export async function reportAIReply({ source, reply, prompt, reason, details }) {
  const user = auth.currentUser;
  if (!user) throw new Error(ERROR_MESSAGES.sign_in_required);
  const token = await user.getIdToken();
  const res = await fetch(`${AI_BASE}/api/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ source, reply, prompt, reason, details }),
  });
  if (!res.ok) throw new Error('report_failed');
}

/**
 * Send a prompt to the AI proxy and get a text response back.
 * @param {string} prompt - The user/game prompt
 * @param {string} [systemPrompt] - Optional system prompt override
 * @returns {Promise<string>} - The AI text response
 */
export function invokeAI(prompt, systemPrompt) {
  return postChat({ prompt, system: systemPrompt });
}

/**
 * Send a multi-turn conversation to the AI proxy.
 * @param {Array<{role: string, content: string}>} messages
 * @param {string} [systemPrompt]
 * @returns {Promise<string>}
 */
export function invokeAIChat(messages, systemPrompt) {
  return postChat({ messages, system: systemPrompt });
}
