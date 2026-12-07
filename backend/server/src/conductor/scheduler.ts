import { runTriggersOnce } from './triggers';

/** Starts the proactive Conductor loop. Idempotency keys make restarts safe. */
export function startConductorScheduler(): void {
  if (process.env.CONDUCTOR_TRIGGERS_ENABLED === 'false') return;
  const intervalMs = Number(process.env.TRIGGER_INTERVAL_MS) || 10 * 60 * 1000;

  const tick = async () => {
    try {
      const created = await runTriggersOnce();
      if (created) console.log(`[conductor] proactive actions created: ${created}`);
    } catch (error) {
      console.error('[conductor] trigger run failed', error);
    }
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  console.log(`[conductor] proactive triggers every ${Math.round(intervalMs / 1000)}s`);
}
