import type { DealStage } from '@reelbazaar/config';

export const STAGE_ORDER: DealStage[] = [
  'invited',
  'negotiating',
  'accepted',
  'in_progress',
  'submitted',
  'approved',
  'paid',
];

type Actor = 'brand' | 'influencer';
type Transition = { from: DealStage; to: DealStage; actor: Actor };

const TRANSITIONS: Transition[] = [
  { from: 'invited', to: 'negotiating', actor: 'influencer' },
  { from: 'invited', to: 'accepted', actor: 'influencer' },
  { from: 'invited', to: 'declined', actor: 'influencer' },
  { from: 'negotiating', to: 'accepted', actor: 'influencer' },
  { from: 'negotiating', to: 'declined', actor: 'influencer' },
  { from: 'negotiating', to: 'accepted', actor: 'brand' },
  { from: 'negotiating', to: 'declined', actor: 'brand' },
  { from: 'accepted', to: 'in_progress', actor: 'influencer' },
  { from: 'in_progress', to: 'submitted', actor: 'influencer' },
  { from: 'submitted', to: 'approved', actor: 'brand' },
  { from: 'approved', to: 'paid', actor: 'brand' },
];

export function canTransition(stage: DealStage, next: DealStage, actor: Actor): boolean {
  return TRANSITIONS.some((t) => t.from === stage && t.to === next && t.actor === actor);
}
