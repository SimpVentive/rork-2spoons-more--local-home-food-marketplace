import { Platform } from 'react-native';

export const fontFamilies = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

// One map for order status: label, colours, and position along the journey (0 = placed, 4 = done).
// Shared by OrderStatusBadge and the order detail hero.
const orderStatusColors = {
  pending: { label: 'Pending', headline: 'Waiting for the kitchen', color: '#D68910', soft: '#FDF3E1', progress: 0 },
  accepted: { label: 'Accepted', headline: 'Accepted by the kitchen', color: '#2E86C1', soft: '#E8F3FB', progress: 1 },
  confirmed: { label: 'Confirmed', headline: 'Confirmed by the kitchen', color: '#2E86C1', soft: '#E8F3FB', progress: 1 },
  preparing: { label: 'Preparing', headline: 'Being prepared', color: '#7D3C98', soft: '#F4ECF7', progress: 2 },
  ready: { label: 'Ready', headline: 'Ready to collect', color: '#17A589', soft: '#E8F8F5', progress: 3 },
  in_delivery: { label: 'In delivery', headline: 'On the way to you', color: '#17A589', soft: '#E8F8F5', progress: 3 },
  delivered: { label: 'Delivered', headline: 'Delivered', color: '#27AE60', soft: '#E8F7EE', progress: 4 },
  completed: { label: 'Completed', headline: 'Completed', color: '#27AE60', soft: '#E8F7EE', progress: 4 },
  canceled: { label: 'Cancelled', headline: 'Order cancelled', color: '#E74C3C', soft: '#FDECEA', progress: 0 },
  cancelled: { label: 'Cancelled', headline: 'Order cancelled', color: '#E74C3C', soft: '#FDECEA', progress: 0 },
  refund_requested: { label: 'Refund requested', headline: 'Refund requested', color: '#CA6F1E', soft: '#FDF2E9', progress: 0 },
  refunded: { label: 'Refunded', headline: 'Refunded', color: '#5D6D7E', soft: '#EEF1F4', progress: 0 },
} as const;

// Design Tokens - single source for colours, type, spacing, radius and elevation
export const designTokens = {
  // ========== COLORS ==========
  colors: {
    // Primary Brand
    primary: '#FF6B35',
    primaryLight: '#FF8C5A',
    primaryDark: '#E55A24',
    primarySoft: '#FFF1EB',

    // Secondary Brand
    secondary: '#4ECDC4',
    secondaryLight: '#7FE1DD',
    secondaryDark: '#2AA89D',

    // Admin palette (admin screens only)
    adminPrimary: '#6C5CE7',
    adminAccent: '#A29BFE',
    adminSuccess: '#00B894',
    adminWarning: '#FDCB6E',
    adminError: '#E17055',
    adminInfo: '#74B9FF',

    // Semantic Colors
    success: '#27AE60',
    successLight: '#52C96D',
    successSoft: '#E8F7EE',
    danger: '#E74C3C',
    error: '#E74C3C',
    errorLight: '#EC7063',
    dangerSoft: '#FDECEA',
    warning: '#F39C12',
    warningLight: '#F8B739',
    warningSoft: '#FEF4E4',
    info: '#3498DB',
    infoLight: '#5DADE2',
    infoSoft: '#E8F3FB',

    // Dietary Indicators
    vegetarian: '#27AE60',
    nonVegetarian: '#E74C3C',

    // Neutral Palette
    white: '#FFFFFF',
    black: '#000000',

    // Text Colors
    text: '#2C3E50',
    textLight: '#7F8C8D',
    textMuted: '#95A5A6',
    textLighter: '#95A5A6',
    textInverse: '#FFFFFF',

    // Surfaces
    background: '#F8F9FA',
    surface: '#FFFFFF',
    surfaceMuted: '#F3F5F7',
    card: '#FFFFFF',

    // Borders & Dividers
    border: '#E9ECEF',
    borderLight: '#F2F3F5',

    // Shadow & overlays
    shadow: '#000000',
    overlayLight: 'rgba(0, 0, 0, 0.3)',
    overlayMedium: 'rgba(0, 0, 0, 0.45)',
    overlayStrong: 'rgba(0, 0, 0, 0.55)',
    overlayModal: 'rgba(0, 0, 0, 0.5)',
    overlayDark: 'rgba(0, 0, 0, 0.6)',
    overlayHeavy: 'rgba(0, 0, 0, 0.7)',
    overlayGrey: 'rgba(127, 140, 141, 0.72)',
    textOnImage: 'rgba(255, 255, 255, 0.9)',
    textOnImageMuted: 'rgba(255, 255, 255, 0.85)',
    glass: 'rgba(255, 255, 255, 0.2)',

    // Ratings
    rating: '#FFD700',
    ratingAmber: '#FFB800',
  },

  // Status colours for every OrderStatus: `color` for text/icons, `soft` for badge backgrounds
  orderStatus: orderStatusColors,

  // ========== TYPOGRAPHY ==========
  typography: {
    // Font Families (Plus Jakarta Sans, loaded in app/_layout.tsx)
    family: {
      default: fontFamilies.regular,
      medium: fontFamilies.medium,
      semibold: fontFamilies.semibold,
      bold: fontFamilies.bold,
      extrabold: fontFamilies.extrabold,
      mono: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },

    // Font Sizes (consistent scale)
    size: {
      xs: 11,      // Small labels
      sm: 12,      // Captions
      base: 14,    // Body text
      md: 16,      // Regular body
      lg: 18,      // Large body
      xl: 20,      // Card titles
      '2xl': 24,   // Section headers
      '3xl': 28,   // Large headers
      '4xl': 32,   // Page titles
    },

    // Font Weights
    weight: {
      light: '300',
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      extrabold: '800',
    } as const,

    // Line Heights
    lineHeight: {
      tight: 1.2,
      normal: 1.5,
      relaxed: 1.75,
      loose: 2,
    },

    // Predefined Text Styles
    styles: {
      h1: { fontSize: 32, fontWeight: '800', lineHeight: 1.2 },
      h2: { fontSize: 28, fontWeight: '700', lineHeight: 1.2 },
      h3: { fontSize: 24, fontWeight: '700', lineHeight: 1.3 },
      h4: { fontSize: 20, fontWeight: '600', lineHeight: 1.3 },
      h5: { fontSize: 18, fontWeight: '600', lineHeight: 1.4 },
      body: { fontSize: 16, fontWeight: '400', lineHeight: 1.5 },
      bodySmall: { fontSize: 14, fontWeight: '400', lineHeight: 1.5 },
      caption: { fontSize: 12, fontWeight: '500', lineHeight: 1.4 },
      label: { fontSize: 11, fontWeight: '600', lineHeight: 1.3 },
    },
  },

  // ========== SPACING ==========
  spacing: {
    // 8px base unit grid
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    '2xl': 24,
    '3xl': 32,
    '4xl': 40,
    '5xl': 48,
  },

  // ========== BORDER RADIUS ==========
  radius: {
    none: 0,
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    '2xl': 20,
    full: 9999,
  },

  // ========== SHADOWS & ELEVATION ==========
  // Flat scale: no shadow opacity above 0.08
  shadows: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 2,
      elevation: 1,
    },
    base: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 2,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 3,
    },
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 16,
      elevation: 4,
    },
    xl: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.08,
      shadowRadius: 20,
      elevation: 5,
    },
    '2xl': {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.08,
      shadowRadius: 24,
      elevation: 6,
    },
  },

  // ========== SIZES ==========
  size: {
    icon: {
      xs: 12,
      sm: 16,
      base: 20,
      md: 24,
      lg: 32,
      xl: 48,
    },
    touch: {
      sm: 40,
      base: 48,
      lg: 56,
    },
    image: {
      avatar: 32,
      avatarLarge: 48,
      thumbnail: 80,
      card: 160,
      hero: 240,
    },
  },

  // ========== ANIMATION/TRANSITIONS ==========
  animation: {
    duration: {
      fast: 150,
      base: 250,
      slow: 350,
      slower: 500,
    },
    easing: {
      linear: 'linear',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
    },
  },

  // ========== Z-INDEX SCALE ==========
  zIndex: {
    base: 0,
    dropdown: 100,
    sticky: 200,
    fixed: 300,
    modal: 1000,
    toast: 1100,
    tooltip: 1200,
  },

  // ========== COMMON PATTERNS ==========
  common: {
    buttonHeight: {
      small: 40,
      medium: 48,
      large: 56,
    },
    searchBarHeight: 44,
    tabBarHeight: Platform.OS === 'ios' ? 85 : 60,
    headerHeight: 56,
    safeAreaPadding: Platform.OS === 'ios' ? 40 : 20,
  },
};

export default designTokens;
