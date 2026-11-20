import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ShoppingBag, Star } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import OrderStatusBadge from '@/components/OrderStatusBadge';
import { Order } from '@/types';
import { getGroupStatus, isCancelledStatus } from '@/utils/orderGroup';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

interface OrderGroupCardProps {
  orders: Order[];
  onPress: (order: Order) => void;
  onRate?: (order: Order) => void;
}

export default function OrderGroupCard({ orders, onPress, onRate }: OrderGroupCardProps) {
  const first = orders[0];
  const total = orders.reduce((sum, order) => sum + order.totalPrice, 0);
  const dishCount = orders.length;
  const groupRated = orders.some((order) => order.isRated);
  const live = orders.filter((order) => !isCancelledStatus(order.status));
  const canRate =
    !!onRate && !groupRated && live.length > 0 && live.every((order) => ['delivered', 'completed'].includes(order.status));

  return (
    <PressableScale
      style={styles.card}
      onPress={() => onPress(first)}
      accessibilityRole="button"
      accessibilityLabel={`Order with ${dishCount} dishes, total ₹${total}`}
    >
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <ShoppingBag size={16} color={colors.primary} />
        </View>
        <AppText style={styles.title}>
          {dishCount} {dishCount === 1 ? 'dish' : 'dishes'} · one order
        </AppText>
      </View>

      <View style={styles.lines}>
        {orders.map((order) => (
          <View key={order.id} style={styles.line}>
            <AppText style={styles.lineName} numberOfLines={1}>
              {order.quantity}× {order.dishName}
            </AppText>
            <AppText style={styles.lineAmount}>₹{order.totalPrice}</AppText>
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <AppText style={styles.total}>Total ₹{total}</AppText>
        <OrderStatusBadge status={getGroupStatus(orders)} size="small" />
      </View>

      {canRate && (
        <PressableScale
          style={styles.ratePrompt}
          onPress={() => onRate?.(first)}
          accessibilityRole="button"
          accessibilityLabel={`Rate your order with ${first.dishName}`}
        >
          <Star size={14} color={designTokens.colors.rating} fill={designTokens.colors.rating} />
          <AppText style={styles.ratePromptText}>Rate your order</AppText>
        </PressableScale>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: designTokens.spacing.lg,
    marginBottom: designTokens.spacing.md,
    gap: designTokens.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
  },
  headerIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: designTokens.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  lines: {
    gap: designTokens.spacing.xs,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: designTokens.spacing.md,
  },
  lineName: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  lineAmount: {
    fontSize: 14,
    color: colors.textLight,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: designTokens.spacing.md,
  },
  ratePrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: designTokens.spacing.xs,
    paddingHorizontal: designTokens.spacing.md,
    borderRadius: designTokens.radius.full,
    backgroundColor: designTokens.colors.primarySoft,
  },
  ratePromptText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  total: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
});
