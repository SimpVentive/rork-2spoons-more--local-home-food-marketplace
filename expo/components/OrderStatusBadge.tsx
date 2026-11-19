import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { OrderStatus } from '@/types';
import designTokens from '@/constants/design-tokens';

interface OrderStatusBadgeProps {
  status: OrderStatus;
  size?: 'small' | 'medium' | 'large';
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  in_delivery: 'In Delivery',
  delivered: 'Delivered',
  completed: 'Completed',
  canceled: 'Canceled',
  cancelled: 'Canceled',
  refund_requested: 'Refund Requested',
  refunded: 'Refunded',
};

const SIZE_STYLES = {
  small: { container: { paddingVertical: 2, paddingHorizontal: 6, borderRadius: 4 }, text: { fontSize: 10 } },
  medium: { container: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6 }, text: { fontSize: 12 } },
  large: { container: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 }, text: { fontSize: 14 } },
} as const;

const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status, size = 'medium' }) => {
  const palette = designTokens.orderStatus[status] ?? {
    color: designTokens.colors.textLight,
    soft: designTokens.colors.surfaceMuted,
  };
  const sizeStyle = SIZE_STYLES[size];
  const label = STATUS_LABELS[status] ?? status;

  return (
    <View style={[{ backgroundColor: palette.soft }, sizeStyle.container]}>
      <AppText style={[styles.text, { color: palette.color }, sizeStyle.text]}>{label}</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  text: {
    fontFamily: designTokens.typography.family.semibold,
    textAlign: 'center',
  },
});

export default OrderStatusBadge;
