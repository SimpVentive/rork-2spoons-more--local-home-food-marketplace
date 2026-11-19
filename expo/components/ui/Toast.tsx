import React, { createContext, useCallback, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react-native';
import designTokens from '@/constants/design-tokens';

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  variant: ToastVariant;
}

export interface ToastContextValue {
  show: (message: string, variant?: ToastVariant) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

const DURATION_MS = 2500;

const VARIANT_STYLES: Record<ToastVariant, { bg: string; fg: string }> = {
  success: { bg: designTokens.colors.success, fg: designTokens.colors.white },
  error: { bg: designTokens.colors.danger, fg: designTokens.colors.white },
  info: { bg: designTokens.colors.text, fg: designTokens.colors.white },
};

const VARIANT_ICON: Record<ToastVariant, React.ComponentType<{ size: number; color: string }>> = {
  success: CheckCircle,
  error: AlertTriangle,
  info: Info,
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const idRef = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    Animated.timing(opacity, {
      toValue: 0,
      duration: designTokens.animation.duration.fast,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [opacity]);

  const show = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      idRef.current += 1;
      setToast({ id: idRef.current, message, variant });
      Animated.timing(opacity, {
        toValue: 1,
        duration: designTokens.animation.duration.base,
        useNativeDriver: true,
      }).start();
      hideTimer.current = setTimeout(hide, DURATION_MS);
    },
    [hide, opacity]
  );

  const value = useMemo(() => ({ show }), [show]);

  const Icon = toast ? VARIANT_ICON[toast.variant] : null;
  const palette = toast ? VARIANT_STYLES[toast.variant] : null;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && Icon && palette && (
        <View
          pointerEvents="none"
          style={[styles.host, { top: insets.top + designTokens.spacing.md }]}
        >
          <Animated.View
            accessibilityLiveRegion="polite"
            style={[styles.toast, { backgroundColor: palette.bg, opacity }]}
          >
            <Icon size={18} color={palette.fg} />
            <AppText style={[styles.message, { color: palette.fg }]}>{toast.message}</AppText>
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
};

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: designTokens.spacing.lg,
    right: designTokens.spacing.lg,
    alignItems: 'center',
    zIndex: designTokens.zIndex.toast,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
    paddingVertical: designTokens.spacing.md,
    paddingHorizontal: designTokens.spacing.lg,
    borderRadius: designTokens.radius.lg,
    maxWidth: '100%',
    ...designTokens.shadows.md,
  },
  message: {
    flexShrink: 1,
    fontFamily: designTokens.typography.family.semibold,
    fontSize: designTokens.typography.size.base,
  },
});

export default ToastProvider;
