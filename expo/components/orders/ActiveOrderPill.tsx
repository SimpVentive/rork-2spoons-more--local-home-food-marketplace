import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import { findActiveBuyerGroup, readyByLabel, getGroupStatus } from '@/utils/orderGroup';
import designTokens from '@/constants/design-tokens';
import colors from '@/constants/colors';

export const ACTIVE_ORDER_PILL_HEIGHT = 52;
export const ACTIVE_ORDER_PILL_GAP = 8;

interface ActiveOrderPillProps {
  bottomOffset: number;
}

export function ActiveOrderPill({ bottomOffset }: ActiveOrderPillProps) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const orders = useOrdersStore((state) => state.orders);

  if (!user || user.isChef) return null;
  const group = findActiveBuyerGroup(orders, user.id);
  if (!group) return null;

  const status = getGroupStatus(group);
  const meta = designTokens.orderStatus[status];
  const pickup = group
    .filter((order) => order.status !== 'cancelled' && order.status !== 'canceled')
    .map((order) => order.pickupTime)
    .sort()[0];
  const eta = pickup ? readyByLabel(pickup) : '';
  const text = eta ? `${meta.label} · ${eta}` : meta.label;

  return (
    <View style={[styles.host, { bottom: bottomOffset }]} pointerEvents="box-none">
      <PressableScale
        style={[styles.pill, { backgroundColor: meta.color }]}
        onPress={() => router.push(`/order/${group[0].id}` as never)}
        accessibilityRole="button"
        accessibilityLabel={`Active order: ${text}. Open order`}
      >
        <AppText style={styles.text} numberOfLines={1}>
          {text}
        </AppText>
        <ChevronRight size={18} color={colors.white} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: designTokens.spacing.lg,
    right: designTokens.spacing.lg,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: ACTIVE_ORDER_PILL_HEIGHT,
    borderRadius: designTokens.radius.full,
    paddingHorizontal: designTokens.spacing.lg,
    ...designTokens.shadows.md,
  },
  text: {
    flex: 1,
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
});

export default ActiveOrderPill;
