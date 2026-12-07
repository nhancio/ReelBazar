import { db } from '../utils/firebase';
import { normalizeRole } from '../middleware/auth';
import { runAgent } from '../conductor/agent';

/**
 * Dev-only LinkedIn simulator: links a member id to the signed-in user and runs
 * the same Conductor path the real webhook uses, without LinkedIn partner access.
 */
export async function simulateLinkedIn(uid: string, memberId: string, text: string): Promise<{ reply: string }> {
  await db().collection('linkedinLinks').doc(memberId).set({ uid, verifiedAt: new Date().toISOString() });
  const user = await db().collection('users').doc(uid).get();
  const role = normalizeRole(user.data());
  const { reply } = await runAgent({ uid, role, channel: 'linkedin', threadId: `li_${memberId}`, text });
  return { reply };
}
