import { db } from '../utils/firebase';
import { normalizeRole } from '../middleware/auth';
import { runAgent } from '../conductor/agent';

/**
 * Dev-only WhatsApp simulator: links a phone number to the signed-in user and
 * runs the same Conductor path the real webhook uses, without Meta credentials.
 */
export async function simulateWhatsApp(uid: string, phone: string, text: string): Promise<{ reply: string }> {
  await db().collection('whatsappLinks').doc(phone).set({ uid, verifiedAt: new Date().toISOString() });
  const user = await db().collection('users').doc(uid).get();
  const role = normalizeRole(user.data());
  const { reply } = await runAgent({ uid, role, channel: 'whatsapp', threadId: `wa_${phone}`, text });
  return { reply };
}
