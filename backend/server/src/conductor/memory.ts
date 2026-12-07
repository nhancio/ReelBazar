import { db } from '../utils/firebase';

export type MemorySource = 'chat' | 'inferred' | 'action';

export interface MemoryFact {
  key: string;
  value: string;
  source: MemorySource;
  confidence: number;
  updatedAt: string;
}

/** Pure merge used by the memory layer (and unit-tested without Firestore). */
export function mergeFact(
  existing: MemoryFact | null,
  incoming: { key: string; value: string; source: MemorySource; confidence?: number },
  now: string = new Date().toISOString(),
): MemoryFact {
  const key = incoming.key.trim().toLowerCase();
  if (existing && existing.value === incoming.value) {
    return { ...existing, confidence: Math.min(1, existing.confidence + 0.1), updatedAt: now };
  }
  const base = incoming.confidence ?? (existing ? 0.7 : 0.6);
  return {
    key,
    value: incoming.value,
    source: incoming.source,
    confidence: Math.min(1, base + (existing ? 0.2 : 0)),
    updatedAt: now,
  };
}

export async function rememberFact(uid: string, key: string, value: string, source: MemorySource): Promise<MemoryFact> {
  const id = key.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  if (!id) throw new Error('Memory key is empty');
  const ref = db().collection('conductorMemory').doc(uid).collection('facts').doc(id);
  const doc = await ref.get();
  const merged = mergeFact((doc.exists ? (doc.data() as MemoryFact) : null), { key, value, source });
  await ref.set(merged);
  return merged;
}

export async function getMemoryContext(uid: string, limit = 20): Promise<string> {
  const snap = await db().collection('conductorMemory').doc(uid).collection('facts').orderBy('updatedAt', 'desc').limit(limit).get();
  if (snap.empty) return '';
  return snap.docs.map((d) => `- ${d.data().key}: ${d.data().value}`).join('\n');
}

export async function forgetFact(uid: string, key: string): Promise<void> {
  const id = key.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  if (id) await db().collection('conductorMemory').doc(uid).collection('facts').doc(id).delete();
}
