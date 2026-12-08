/**
 * Rava unified design tokens — shared across rava.one and app.rava.one.
 * Palette: #FAFAFA canvas, #FFFFFF surface, #111111 obsidian, #171717 ink, #17BA85 emerald.
 * Typography: Inter.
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
    bg: '#FAFAFA',
    surface: '#FFFFFF',
    ink: '#171717',
    muted: '#666666',
    accent: '#17BA85',
    accentInk: '#FFFFFF',
    border: '#EEEEEE',
    glow: 'rgba(23, 186, 133, 0.14)',
  },
  brand: {
    bg: '#FAFAFA',
    surface: '#FFFFFF',
    ink: '#171717',
    muted: '#666666',
    accent: '#17BA85',
    accentInk: '#FFFFFF',
    border: '#EEEEEE',
    glow: 'rgba(23, 186, 133, 0.14)',
  },
} satisfies Record<'influencer' | 'brand', PersonaTheme>;

export const tokens = {
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, '2xl': 48 },
  radius: { input: 8, card: 12, pill: 999 },
  type: {
    display: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    body: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "ui-monospace, 'SF Mono', Menlo, monospace",
  },
  status: {
    positive: '#16B882',
    warning: '#D9932F',
    danger: '#F45C44',
    info: '#2563EB',
    neutral: '#888888',
  },
  motion: {
    fast: '140ms',
    base: '200ms',
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  },
} as const;

export type Persona = keyof typeof personaThemes;
