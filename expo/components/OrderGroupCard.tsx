import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ShoppingBag } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import OrderStatusBadge from '@/components/OrderStatusBadge';
import { Order } from '@/types';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

interface OrderGroupCardProps {
  orders: Order[];
  onPress: (order: Order) => void;
}

export default function OrderGroupCard({ orders, onPress }: OrderGroupCardProps) {
  const first = orders[0];
  const total = orders.reduce((sum, order) => sum + order.totalPrice, 0);
  const uniformStatus = orders.every((order) => order.status === first.status);
  const dishCount = orders.length;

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
        {uniformStatus ? (
          <OrderStatusBadge status={first.status} size="small" />
        ) : (
          <AppText style={styles.mixed}>Partly updated</AppText>
        )}
      </View>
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
  total: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  mixed: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textLight,
  },
});
