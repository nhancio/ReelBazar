/**
 * Rava design tokens.
 *
 * Two persona themes share one scale:
 * - influencer: warm paper, ink, amber accent
 * - brand: deep navy, off-white, electric lime accent
 *
 * Use these as Tailwind arbitrary values (e.g. `bg-[${theme.bg}]`) or inline styles.
 */

export interface PersonaTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
  glow: string;
}

export const personaThemes = {
  influencer: {
    bg: '#FBF6EE',
    surface: '#FFFDF8',
    ink: '#211B14',
    muted: '#7A6C5D',
    accent: '#E8A33D',
    accentInk: '#2B1D0A',
    border: '#EADDC9',
    glow: 'rgba(232, 163, 61, 0.25)',
  },
  brand: {
    bg: '#0A101C',
    surface: '#111A2B',
    ink: '#F4F1E8',
    muted: '#9AA7BD',
    accent: '#C8F542',
    accentInk: '#101A02',
    border: '#22304A',
    glow: 'rgba(200, 245, 66, 0.18)',
  },
} satisfies Record<'influencer' | 'brand', PersonaTheme>;

export const tokens = {
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, '2xl': 48 },
  radius: { input: 12, card: 20, pill: 999 },
  type: {
    display: 'ui-serif, Georgia, "Times New Roman", serif',
    body: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    mono: 'ui-monospace, "SF Mono", Menlo, monospace',
  },
  status: {
    positive: '#3E9B6B',
    warning: '#D9932F',
    danger: '#C6524A',
    info: '#4F7FD6',
    neutral: '#8B95A5',
  },
  motion: {
    fast: '140ms',
    base: '220ms',
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
} as const;

export type Persona = keyof typeof personaThemes;
