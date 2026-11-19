import { designTokens } from './design-tokens';

const s = designTokens.spacing;
const r = designTokens.radius;
const sh = designTokens.shadows;

export const spacing = {
  // Base spacing unit (4px)
  xs: s.xs,
  sm: s.sm,
  md: s.md,
  lg: s.lg,
  xl: s.xl,
  '2xl': s['2xl'],
  '3xl': s['3xl'],
  '4xl': s['4xl'],
  '5xl': s['5xl'],

  // Common combinations
  padding: {
    xs: s.xs,
    sm: s.sm,
    md: s.md,
    lg: s.lg,
    xl: s.xl,
    '2xl': s['2xl'],
  },
  margin: {
    xs: s.xs,
    sm: s.sm,
    md: s.md,
    lg: s.lg,
    xl: s.xl,
    '2xl': s['2xl'],
  },
  gap: {
    xs: s.xs,
    sm: s.sm,
    md: s.md,
    lg: s.lg,
    xl: s.xl,
  },

  // Border radius (values from tokens)
  radius: {
    sm: r.md,
    md: r.lg,
    lg: r.xl,
    xl: r['2xl'],
    full: 24,
    circle: r.full,
  },

  // Shadows (opacity, radius) — flat scale from tokens
  shadow: {
    sm: { shadowOpacity: sh.sm.shadowOpacity, shadowRadius: sh.sm.shadowRadius },
    md: { shadowOpacity: sh.md.shadowOpacity, shadowRadius: sh.md.shadowRadius },
    lg: { shadowOpacity: sh.lg.shadowOpacity, shadowRadius: sh.lg.shadowRadius },
    xl: { shadowOpacity: sh.xl.shadowOpacity, shadowRadius: sh.xl.shadowRadius },
  },
};
