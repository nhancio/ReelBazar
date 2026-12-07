import type { ComplianceKind } from '@reelbazaar/config';

export interface ComplianceInput {
  kind: ComplianceKind;
  title: string;
  fileUrl: string | null;
  expiresAt: string | null;
}

const KINDS: ComplianceKind[] = ['tax_id', 'contract', 'disclosure', 'other'];

export function validateComplianceInput(
  body: unknown,
): { ok: true; value: ComplianceInput } | { ok: false; errors: string[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const errors: string[] = [];

  const kind = b.kind as ComplianceKind;
  if (!KINDS.includes(kind)) errors.push('kind must be tax_id, contract, disclosure or other');

  const title = typeof b.title === 'string' ? b.title.trim() : '';
  if (!title || title.length > 200) errors.push('title must be 1-200 characters');

  let expiresAt: string | null = null;
  if (b.expiresAt !== undefined && b.expiresAt !== null && b.expiresAt !== '') {
    const d = new Date(String(b.expiresAt));
    if (Number.isNaN(d.getTime())) errors.push('expiresAt must be a valid date');
    else expiresAt = d.toISOString();
  }

  const fileUrl = typeof b.fileUrl === 'string' && b.fileUrl.trim() ? b.fileUrl.trim().slice(0, 500) : null;

  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { kind, title, fileUrl, expiresAt } };
}
