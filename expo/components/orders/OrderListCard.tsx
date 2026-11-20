import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { ChevronRight, Clock, RotateCcw, Star } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import OrderStatusBadge from '@/components/OrderStatusBadge';
import { Order } from '@/types';
import { readyByLabel, getGroupStatus, isCancelledStatus } from '@/utils/orderGroup';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

interface OrderListCardProps {
  orders: Order[];
  role: 'buyer' | 'seller';
  section: 'active' | 'past';
  onOpen: (order: Order) => void;
  onReorder?: (orders: Order[]) => void;
  onRate?: (order: Order) => void;
}

export default function OrderListCard({ orders, role, section, onOpen, onReorder, onRate }: OrderListCardProps) {
  const first = orders[0];
  const status = getGroupStatus(orders);
  const total = orders.reduce((sum, order) => sum + order.totalPrice, 0);
  const groupRated = orders.some((order) => order.isRated);
  const live = orders.filter((order) => !isCancelledStatus(order.status));
  const canRate =
    role === 'buyer' &&
    section === 'past' &&
    !!onRate &&
    !groupRated &&
    live.length > 0 &&
    live.every((order) => ['delivered', 'completed'].includes(order.status));

  const pickup = live.map((order) => order.pickupTime).sort()[0];
  const eta = section === 'active' && pickup ? readyByLabel(pickup) : '';
  const counterparty = role === 'buyer' ? first.sellerName : first.buyerName;
  const image = first.listingSnapshot?.image ?? '';
  const title = orders.length === 1 ? first.dishName : `${orders.length} dishes`;

  return (
    <PressableScale
      style={styles.card}
      onPress={() => onOpen(first)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${status}${eta ? `, ${eta}` : ''}`}
    >
      <View style={styles.top}>
        {!!image && <Image source={{ uri: image }} style={styles.thumb} contentFit="cover" />}
        <View style={styles.info}>
          <AppText style={styles.title} numberOfLines={1}>
            {title}
          </AppText>
          <AppText style={styles.meta} numberOfLines={1}>
            {counterparty} · ₹{total}
          </AppText>
          <OrderStatusBadge status={status} size="small" />
        </View>
        <ChevronRight size={18} color={colors.textLight} />
      </View>

      {orders.length > 1 && (
        <AppText style={styles.lines} numberOfLines={2}>
          {orders.map((order) => `${order.quantity}× ${order.dishName}`).join(' · ')}
        </AppText>
      )}

      {section === 'active' && (
        <View style={styles.footer}>
          {!!eta && (
            <View style={styles.eta}>
              <Clock size={14} color={colors.primary} />
              <AppText style={styles.etaText}>{eta}</AppText>
            </View>
          )}
          <PressableScale
            style={styles.trackButton}
            onPress={() => onOpen(first)}
            accessibilityRole="button"
            accessibilityLabel="Track order"
          >
            <AppText style={styles.trackText}>Track</AppText>
          </PressableScale>
        </View>
      )}

      {section === 'past' && role === 'buyer' && (onReorder || canRate) && (
        <View style={styles.footer}>
          {canRate ? (
            <PressableScale
              style={styles.ratePrompt}
              onPress={() => onRate?.(first)}
              accessibilityRole="button"
              accessibilityLabel="Rate your order"
            >
              <Star size={14} color={designTokens.colors.rating} fill={designTokens.colors.rating} />
              <AppText style={styles.ratePromptText}>Rate</AppText>
            </PressableScale>
          ) : (
            <View />
          )}
          {onReorder && (
            <PressableScale
              style={styles.reorderButton}
              onPress={() => onReorder(orders)}
              accessibilityRole="button"
              accessibilityLabel="Reorder these dishes"
            >
              <RotateCcw size={14} color={colors.primary} />
              <AppText style={styles.reorderText}>Reorder</AppText>
            </PressableScale>
          )}
        </View>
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
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: designTokens.radius.md,
    backgroundColor: colors.border,
  },
  info: {
    flex: 1,
    gap: 4,
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  meta: {
    fontSize: 13,
    color: colors.textLight,
  },
  lines: {
    fontSize: 13,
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
  eta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.xs,
  },
  etaText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  trackButton: {
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.sm,
    borderRadius: designTokens.radius.full,
    backgroundColor: colors.primary,
  },
  trackText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  ratePrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.xs,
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
  reorderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.xs,
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.sm,
    borderRadius: designTokens.radius.full,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  reorderText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
});
