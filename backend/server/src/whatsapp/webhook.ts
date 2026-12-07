import type { Request, Response } from 'express';
import { db } from '../utils/firebase';
import { normalizeRole } from '../middleware/auth';
import { runAgent } from '../conductor/agent';

export interface WhatsAppMessage {
  from: string;
  text: string;
}

interface WhatsAppPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          from?: string;
          type?: string;
          text?: { body?: string };
        }>;
      };
    }>;
  }>;
}

export function parseWhatsAppMessages(payload: unknown): WhatsAppMessage[] {
  const out: WhatsAppMessage[] = [];
  const entries = (payload as WhatsAppPayload | null)?.entry ?? [];
  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      for (const msg of change.value?.messages ?? []) {
        if (msg.type === 'text' && typeof msg.from === 'string' && msg.text?.body) {
          out.push({ from: msg.from, text: String(msg.text.body) });
        }
      }
    }
  }
  return out;
}

export function whatsappVerify(req: Request, res: Response): void {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    res.status(200).send(String(challenge ?? ''));
    return;
  }
  res.sendStatus(403);
}

async function sendWhatsAppMessage(to: string, text: string): Promise<void> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!accessToken || !phoneNumberId) {
    console.log(`[whatsapp:simulated] -> ${to}: ${text}`);
    return;
  }
  try {
    await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text.slice(0, 4000) } }),
    });
  } catch (error) {
    console.error('[whatsapp] send failed', error);
  }
}

export async function whatsappWebhook(req: Request, res: Response): Promise<void> {
  res.sendStatus(200); // acknowledge fast; Meta retries otherwise

  for (const message of parseWhatsAppMessages(req.body)) {
    try {
      const link = await db().collection('whatsappLinks').doc(message.from).get();
      if (!link.exists) {
        await sendWhatsAppMessage(message.from, 'Link your Rava account first from the Rava app so I can help you here.');
        continue;
      }
      const uid = link.data()?.uid as string;
      const user = await db().collection('users').doc(uid).get();
      const role = normalizeRole(user.data());

      const { reply } = await runAgent({
        uid,
        role,
        channel: 'whatsapp',
        threadId: `wa_${message.from}`,
        text: message.text,
      });
      await sendWhatsAppMessage(message.from, reply);
    } catch (error) {
      console.error('[whatsapp] handler failed', error);
    }
  }
}
