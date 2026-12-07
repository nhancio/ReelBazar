import { Router, Request, Response } from 'express';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { whatsappVerify, whatsappWebhook } from '../whatsapp/webhook';
import { simulateWhatsApp } from '../whatsapp/simulator';
import { isProductionRuntime } from '../orderLogic';

export const whatsappRouter = Router();

whatsappRouter.get('/webhook', whatsappVerify);
whatsappRouter.post('/webhook', whatsappWebhook);

// Dev-only simulator so the WhatsApp channel is testable without Meta credentials.
whatsappRouter.post('/simulate', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  if (isProductionRuntime(process.env)) return res.status(404).json({ message: 'Not found' });
  try {
    const phone = String(req.body?.phone ?? '').replace(/[^0-9]/g, '').slice(0, 20);
    const text = String(req.body?.text ?? '').trim().slice(0, 4000);
    if (!phone || !text) return res.status(400).json({ message: 'phone and text are required' });
    const result = await simulateWhatsApp(req.user!.id, phone, text);
    res.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    res.status(message.includes('GEMINI_API_KEY') ? 503 : 500).json({
      message: message.includes('GEMINI_API_KEY') ? 'Conductor is not configured yet: set GEMINI_API_KEY' : 'Internal server error',
    });
  }
});
