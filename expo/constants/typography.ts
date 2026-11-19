import { designTokens } from './design-tokens';

const family = designTokens.typography.family;

export const typography = {
  // Font families (Plus Jakarta Sans, loaded in app/_layout.tsx)
  fontFamily: {
    regular: family.default,
    medium: family.medium,
    semibold: family.semibold,
    bold: family.bold,
    extrabold: family.extrabold,
  },

  // Font sizes
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 28,
    '4xl': 32,
  },

  // Font weights
  weights: {
    light: '300' as const,
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },

  // Line heights
  lineHeights: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
    loose: 2,
  },

  // Common text styles
  styles: {
    h1: {
      fontFamily: family.extrabold,
      fontSize: 32,
      fontWeight: '800' as const,
      lineHeight: 38,
      letterSpacing: -0.5,
    },
    h2: {
      fontFamily: family.bold,
      fontSize: 24,
      fontWeight: '700' as const,
      lineHeight: 29,
      letterSpacing: -0.3,
    },
    h3: {
      fontFamily: family.semibold,
      fontSize: 20,
      fontWeight: '600' as const,
      lineHeight: 26,
      letterSpacing: -0.2,
    },
    h4: {
      fontFamily: family.semibold,
      fontSize: 18,
      fontWeight: '600' as const,
      lineHeight: 23,
    },
    body: {
      fontFamily: family.default,
      fontSize: 16,
      fontWeight: '400' as const,
      lineHeight: 24,
    },
    bodySmall: {
      fontFamily: family.default,
      fontSize: 14,
      fontWeight: '400' as const,
      lineHeight: 21,
    },
    label: {
      fontFamily: family.medium,
      fontSize: 12,
      fontWeight: '500' as const,
      lineHeight: 18,
    },
    caption: {
      fontFamily: family.default,
      fontSize: 11,
      fontWeight: '400' as const,
      lineHeight: 15,
    },
  },
};
