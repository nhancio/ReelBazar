import type { Request, Response } from 'express';
import { db } from '../utils/firebase';
import { normalizeRole } from '../middleware/auth';
import { runAgent } from '../conductor/agent';

export interface LinkedInMessage {
  from: string;
  text: string;
}

interface LinkedInItem {
  from?: unknown;
  memberId?: unknown;
  actor?: unknown;
  sender?: unknown;
  message?: unknown;
  text?: unknown;
  body?: unknown;
}

/**
 * Best-effort parser for LinkedIn messaging webhooks.
 * Supports {@link LinkedInItem} shapes from `events` or `elements` arrays; the
 * exact partner schema is only available with LinkedIn Messaging API access.
 */
export function parseLinkedInMessages(payload: unknown): LinkedInMessage[] {
  const p = (payload ?? {}) as { events?: unknown; elements?: unknown };
  const items = [
    ...(Array.isArray(p.events) ? (p.events as LinkedInItem[]) : []),
    ...(Array.isArray(p.elements) ? (p.elements as LinkedInItem[]) : []),
  ];
  const out: LinkedInMessage[] = [];
  for (const item of items) {
    const from = item.from ?? item.memberId ?? item.actor ?? item.sender;
    const rawMessage = item.message;
    const text =
      (rawMessage && typeof rawMessage === 'object' ? (rawMessage as { text?: unknown }).text : rawMessage) ??
      item.text ??
      item.body;
    if (typeof from === 'string' && typeof text === 'string' && text.trim()) {
      out.push({ from, text: text.trim() });
    }
  }
  return out;
}

async function sendLinkedInMessage(to: string, text: string): Promise<void> {
  const accessToken = process.env.LINKEDIN_ACCESS_TOKEN;
  const authorUrn = process.env.LINKEDIN_ORG_URN;
  if (!accessToken || !authorUrn) {
    console.log(`[linkedin:simulated] -> ${to}: ${text}`);
    return;
  }
  try {
    await fetch('https://api.linkedin.com/v2/messages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'LinkedIn-Version': '202411',
      },
      body: JSON.stringify({
        recipients: [{ memberUrn: `urn:li:person:${to}` }],
        author: authorUrn,
        message: { subject: 'Rava', body: { text: text.slice(0, 3000) } },
      }),
    });
  } catch (error) {
    console.error('[linkedin] send failed', error);
  }
}

/** Shared-secret check; LinkedIn's signed requests should be verified when partner access exists. */
export function linkedinWebhookAuthorized(req: Request): boolean {
  const secret = process.env.LINKEDIN_WEBHOOK_TOKEN;
  if (!secret) return true; // dev mode
  return req.headers['x-linkedin-token'] === secret || req.query.token === secret;
}

export async function linkedinWebhook(req: Request, res: Response): Promise<void> {
  if (!linkedinWebhookAuthorized(req)) {
    res.sendStatus(401);
    return;
  }
  res.sendStatus(200);

  for (const message of parseLinkedInMessages(req.body)) {
    try {
      const link = await db().collection('linkedinLinks').doc(message.from).get();
      if (!link.exists) {
        await sendLinkedInMessage(message.from, 'Link your Rava account in the app so I can help you here.');
        continue;
      }
      const uid = link.data()?.uid as string;
      const user = await db().collection('users').doc(uid).get();
      const role = normalizeRole(user.data());
      const { reply } = await runAgent({
        uid,
        role,
        channel: 'linkedin',
        threadId: `li_${message.from}`,
        text: message.text,
      });
      await sendLinkedInMessage(message.from, reply);
    } catch (error) {
      console.error('[linkedin] handler failed', error);
    }
  }
}
