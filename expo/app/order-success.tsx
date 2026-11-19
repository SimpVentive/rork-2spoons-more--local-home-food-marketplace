import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle, Clock } from 'lucide-react-native';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

export default function OrderSuccessScreen() {
  const router = useRouter();
  const { orderId, readyAt, count } = useLocalSearchParams<{ orderId: string; readyAt?: string; count?: string }>();
  const scale = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: designTokens.animation.duration.base, useNativeDriver: true }),
    ]).start();
  }, []);

  const readyDate = readyAt ? new Date(Number(readyAt)) : null;
  const orderCount = Number(count ?? '1');
  const shortId = orderId ? orderId.slice(0, 8).toUpperCase() : '';

  return (
    <View style={styles.screen}>
      <View style={styles.center}>
        <Animated.View style={[styles.checkWrap, { transform: [{ scale }] }]}>
          <CheckCircle size={72} color={colors.success} />
        </Animated.View>

        <Animated.View style={[styles.textBlock, { opacity: fade }]}>
          <AppText style={styles.title}>Order placed</AppText>
          <AppText style={styles.subtitle}>
            {orderCount > 1 ? `${orderCount} orders sent to the kitchen.` : 'Your order was sent to the kitchen.'}
          </AppText>

          {!!shortId && (
            <View style={styles.idPill}>
              <AppText style={styles.idText}>Order #{shortId}</AppText>
            </View>
          )}

          {readyDate && (
            <View style={styles.etaRow}>
              <Clock size={18} color={colors.primary} />
              <AppText style={styles.etaText}>
                Ready around {readyDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </AppText>
            </View>
          )}
        </Animated.View>
      </View>

      <Animated.View style={[styles.actions, { opacity: fade }]}>
        <PressableScale
          style={styles.primary}
          onPress={() => router.replace(`/order/${orderId}` as never)}
          accessibilityRole="button"
        >
          <AppText style={styles.primaryText}>Track order</AppText>
        </PressableScale>
        <PressableScale
          style={styles.secondary}
          onPress={() => router.replace('/(tabs)/home' as never)}
          accessibilityRole="button"
        >
          <AppText style={styles.secondaryText}>Back to home</AppText>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    padding: designTokens.spacing['2xl'],
    justifyContent: 'space-between',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: designTokens.spacing['2xl'],
  },
  checkWrap: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: designTokens.colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
    gap: designTokens.spacing.md,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textLight,
    textAlign: 'center',
  },
  idPill: {
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.sm,
    borderRadius: designTokens.radius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  idText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: 1,
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
  },
  etaText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  actions: {
    gap: designTokens.spacing.md,
  },
  primary: {
    height: 52,
    borderRadius: designTokens.radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  secondary: {
    height: 52,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
});
