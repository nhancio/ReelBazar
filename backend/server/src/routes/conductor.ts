import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, normalizeRole, requireRegistered } from '../middleware/auth';
import { runAgent } from '../conductor/agent';
import { getTool } from '../conductor/tools';
import { resolveAdvisoryAction } from '../conductor/triggers';
import { normalizeString } from '../utils/validation';
import type { ConductorAction } from '@reelbazaar/config';

export const conductorRouter = Router();

async function roleOf(uid: string): Promise<'influencer' | 'brand'> {
  const doc = await db().collection('users').doc(uid).get();
  return normalizeRole(doc.data());
}

conductorRouter.post('/chat', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const text = normalizeString(req.body?.text, { minLength: 1, maxLength: 4000 })!;
    const threadId = typeof req.body?.threadId === 'string' && req.body.threadId ? req.body.threadId.slice(0, 100) : crypto.randomUUID();

    const threadRef = db().collection('conductorThreads').doc(threadId);
    const thread = await threadRef.get();
    if (thread.exists && thread.data()?.uid !== uid) return res.status(403).json({ message: 'Not your thread' });
    if (!thread.exists) {
      await threadRef.set({ uid, channel: 'web', createdAt: new Date().toISOString(), lastMessageAt: new Date().toISOString() });
    }

    const result = await runAgent({ uid, role: await roleOf(uid), channel: 'web', threadId, text });
    await threadRef.update({ lastMessageAt: new Date().toISOString() });
    res.json({ threadId, ...result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(message.includes('GEMINI_API_KEY') ? 503 : 500).json({
      message: message.includes('GEMINI_API_KEY') ? 'Conductor is not configured yet: set GEMINI_API_KEY' : 'Internal server error',
    });
  }
});

conductorRouter.get('/threads', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const snap = await db()
      .collection('conductorThreads')
      .where('uid', '==', req.user!.id)
      .orderBy('lastMessageAt', 'desc')
      .limit(20)
      .get();
    res.json({ threads: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

conductorRouter.get('/threads/:id/messages', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const thread = await db().collection('conductorThreads').doc(req.params.id).get();
    if (!thread.exists) return res.status(404).json({ message: 'Thread not found' });
    if (thread.data()?.uid !== req.user!.id) return res.status(403).json({ message: 'Not your thread' });

    const snap = await thread.ref.collection('messages').orderBy('at', 'asc').limit(100).get();
    res.json({ messages: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

conductorRouter.get('/actions', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'proposed';
    const snap = await db()
      .collection('conductorActions')
      .where('uid', '==', req.user!.id)
      .where('status', '==', status)
      .limit(50)
      .get();
    res.json({ actions: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

conductorRouter.get('/preferences', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const doc = await db().collection('conductorPreferences').doc(req.user!.id).get();
    res.json({ preferences: { proactiveEnabled: true, ...(doc.data() ?? {}) } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

conductorRouter.patch('/preferences', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    if (typeof req.body?.proactiveEnabled === 'boolean') updates.proactiveEnabled = req.body.proactiveEnabled;
    if (Object.keys(updates).length === 1) return res.status(400).json({ message: 'Nothing to update' });

    const ref = db().collection('conductorPreferences').doc(req.user!.id);
    await ref.set(updates, { merge: true });
    const doc = await ref.get();
    res.json({ preferences: { proactiveEnabled: true, ...doc.data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

conductorRouter.post('/actions/:id/approve', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const ref = db().collection('conductorActions').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Action not found' });
    const action = doc.data() as ConductorAction;
    if (action.uid !== uid) return res.status(403).json({ message: 'Not your action' });
    if (action.status !== 'proposed') return res.status(409).json({ message: `Action is ${action.status}` });

    const advisory = resolveAdvisoryAction(action);
    if (advisory) {
      await ref.update({ status: 'executed', result: advisory, executedAt: new Date().toISOString() });
      return res.json({ action: { id: ref.id, ...(await ref.get()).data() } });
    }

    const tool = getTool(action.kind);
    if (!tool) {
      await ref.update({ status: 'failed', result: 'Unknown tool' });
      return res.status(400).json({ message: 'Unknown action kind' });
    }

    try {
      const result = await tool.run({ uid, role: await roleOf(uid), channel: 'web' }, action.payload);
      await ref.update({ status: 'executed', result, executedAt: new Date().toISOString() });
      res.json({ action: { id: ref.id, ...(await ref.get()).data() } });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Action failed';
      await ref.update({ status: 'failed', result: message });
      res.status(400).json({ message });
    }
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

conductorRouter.post('/actions/:id/reject', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const ref = db().collection('conductorActions').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Action not found' });
    if (doc.data()?.uid !== req.user!.id) return res.status(403).json({ message: 'Not your action' });
    if (doc.data()?.status !== 'proposed') return res.status(409).json({ message: `Action is ${doc.data()?.status}` });

    await ref.update({ status: 'rejected', rejectedAt: new Date().toISOString() });
    res.json({ action: { id: ref.id, ...(await ref.get()).data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});
