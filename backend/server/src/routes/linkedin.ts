import { Router, Request, Response } from 'express';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { linkedinWebhook } from '../linkedin/webhook';
import { simulateLinkedIn } from '../linkedin/simulator';
import { isProductionRuntime } from '../orderLogic';

export const linkedinRouter = Router();

linkedinRouter.post('/webhook', linkedinWebhook);

// Dev-only simulator so the LinkedIn channel is testable without partner access.
linkedinRouter.post('/simulate', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  if (isProductionRuntime(process.env)) return res.status(404).json({ message: 'Not found' });
  try {
    const memberId = String(req.body?.memberId ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
    const text = String(req.body?.text ?? '').trim().slice(0, 4000);
    if (!memberId || !text) return res.status(400).json({ message: 'memberId and text are required' });
    const result = await simulateLinkedIn(req.user!.id, memberId, text);
    res.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(message.includes('GEMINI_API_KEY') ? 503 : 500).json({
      message: message.includes('GEMINI_API_KEY') ? 'Conductor is not configured yet: set GEMINI_API_KEY' : 'Internal server error',
    });
  }
});
