import React, { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as Crypto from 'expo-crypto';
import { Minus, Plus, MapPin, Trash2 } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useListingsStore } from '@/store/listings-store';
import { useOrdersStore } from '@/store/orders-store';
import { cartSubtotal, CartItem, useCartStore } from '@/store/cart-store';
import { useToast } from '@/hooks/useToast';
import { supabase } from '@/lib/supabase';
import { optimizeImageUrl } from '@/utils/imageOptimization';
import EmptyState from '@/components/EmptyState';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';
import type { DeliveryMethod } from '@/types';

const DELIVERY_FEE = 30;
// No platform fee is charged to buyers yet. Set this to show the line on the bill.
const PLATFORM_FEE = 0;
const SLOT_STEP_MS = 30 * 60 * 1000;
const SLOT_LEAD_MS = 30 * 60 * 1000;
const SLOT_CLOSE_BUFFER_MS = 15 * 60 * 1000;
const MAX_SLOTS = 12;
// Only cash is processed end to end today; UPI and online payment have no gateway behind them.
const PAYMENT_METHOD = 'cash' as const;

function buildSlots(closingMs: number, nowMs: number): number[] {
  const start = Math.ceil((nowMs + SLOT_LEAD_MS) / (15 * 60 * 1000)) * 15 * 60 * 1000;
  const slots: number[] = [];
  for (let t = start; t <= closingMs - SLOT_CLOSE_BUFFER_MS && slots.length < MAX_SLOTS; t += SLOT_STEP_MS) {
    slots.push(t);
  }
  return slots;
}

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function CartScreen() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuthStore();
  const { listings } = useListingsStore();
  const { placeOrder, cancelOrder } = useOrdersStore();
  const items = useCartStore((state) => state.items);
  const setQty = useCartStore((state) => state.setQty);
  const removeItems = useCartStore((state) => state.removeItems);
  const clearCart = useCartStore((state) => state.clear);

  const [fulfilment, setFulfilment] = useState<DeliveryMethod>('pickup');
  const [slot, setSlot] = useState<number | null>(null);
  const [placing, setPlacing] = useState(false);
  const placingRef = useRef(false);

  const now = Date.now();
  const first = items[0];
  const chefAddress = first?.snapshot.address ?? '';
  const subtotal = cartSubtotal(items);
  const deliveryFee = fulfilment === 'delivery' ? DELIVERY_FEE : 0;
  const total = subtotal + deliveryFee + PLATFORM_FEE;

  const liveRemaining = (listingId: string) =>
    listings.find((listing) => listing.id === listingId)?.remainingQuantity ?? 0;
  const unavailableItems = items.filter((item) => {
    const listing = listings.find((l) => l.id === item.listingId);
    return !listing || listing.remainingQuantity <= 0 || new Date(listing.availableUntil).getTime() < now;
  });

  const earliestClose = useMemo(
    () => items.reduce((min, item) => Math.min(min, new Date(item.snapshot.availableUntil).getTime()), Infinity),
    [items]
  );
  const slots = useMemo(
    () => (items.length && Number.isFinite(earliestClose) ? buildSlots(earliestClose, now) : []),
    [items.length, earliestClose]
  );

  const deliveryAddress = user?.address ?? '';
  const deliveryCoords =
    fulfilment === 'delivery' && user?.location && (user.location.latitude !== 0 || user.location.longitude !== 0)
      ? user.location
      : undefined;
  const addressForOrder = fulfilment === 'delivery' ? deliveryAddress : chefAddress;

  const placeAll = async () => {
    if (placingRef.current) return;
    if (!user) {
      toast.show('Please log in to place an order', 'error');
      return;
    }
    if (items.length === 0) return;
    if (unavailableItems.length > 0) {
      toast.show('Some dishes are no longer available. Remove them to continue.', 'error');
      return;
    }
    if (fulfilment === 'delivery' && !deliveryAddress) {
      toast.show('Add a delivery address to continue', 'error');
      return;
    }

    placingRef.current = true;
    setPlacing(true);
    const reserved: CartItem[] = [];
    const placedOrderIds: string[] = [];

    const releaseReserved = async (): Promise<number> => {
      const outcomes = await Promise.all(
        reserved.map(async (item) => {
          try {
            const { data, error } = await supabase.rpc('release_stock', {
              p_listing_id: item.listingId,
              p_qty: item.qty,
            });
            if (error || data !== true) {
              console.error('[CHECKOUT_STOCK_RELEASE_FAILED] Stock was not restored; repair by hand.', {
                listingId: item.listingId,
                quantity: item.qty,
                error: error?.message ?? 'release_stock returned false',
              });
              return false;
            }
            return true;
          } catch (error) {
            console.error('[CHECKOUT_STOCK_RELEASE_FAILED] Stock was not restored; repair by hand.', {
              listingId: item.listingId,
              quantity: item.qty,
              error,
            });
            return false;
          }
        })
      );
      return outcomes.filter((ok) => !ok).length;
    };

    const supportError = 'Something went wrong while placing your order. Our support team will fix it.';

    try {
      for (const item of items) {
        const { data: ok, error } = await supabase.rpc('reserve_stock', {
          p_listing_id: item.listingId,
          p_qty: item.qty,
        });
        if (error) throw error;
        if (!ok) {
          const releaseFailures = await releaseReserved();
          await useListingsStore.getState().fetchListings();
          toast.show(
            releaseFailures > 0 ? supportError : `${item.snapshot.dishName} just sold out. Nothing was ordered.`,
            'error'
          );
          return;
        }
        reserved.push(item);
      }

      const groupId = Crypto.randomUUID();
      const pickupTime = slot ? new Date(slot).toISOString() : undefined;

      for (const item of reserved) {
        const order = await placeOrder({
          buyerId: user.id,
          sellerId: item.snapshot.sellerId,
          listingId: item.listingId,
          listingSnapshot: {
            dishName: item.snapshot.dishName,
            price: item.snapshot.price,
            image: item.snapshot.image,
            sellerName: item.snapshot.sellerName,
            location: item.snapshot.location,
          },
          quantity: item.qty,
          totalPrice: item.qty * item.snapshot.price,
          deliveryAddress: addressForOrder,
          deliveryMethod: fulfilment,
          paymentMethod: PAYMENT_METHOD,
          pickupTime,
          orderGroupId: groupId,
          deliveryLat: deliveryCoords?.latitude,
          deliveryLng: deliveryCoords?.longitude,
        });
        placedOrderIds.push(order.id);
      }
    } catch (error) {
      console.error('Checkout failed:', error);
      const cancelFailures = await Promise.all(
        placedOrderIds.map(async (orderId) => {
          try {
            await cancelOrder(orderId, 'Checkout did not finish for every dish');
            return 0;
          } catch (cancelError) {
            console.error('[CHECKOUT_ORDER_CANCEL_FAILED] Order was not cancelled; repair by hand.', {
              orderId,
              error: cancelError,
            });
            return 1;
          }
        })
      ).then((results) => results.reduce<number>((sum, n) => sum + n, 0));
      const releaseFailures = await releaseReserved();
      await useListingsStore.getState().fetchListings();
      toast.show(
        cancelFailures + releaseFailures > 0
          ? supportError
          : 'We could not place your order, so nothing was charged. Please try again.',
        'error'
      );
      return;
    } finally {
      placingRef.current = false;
      setPlacing(false);
    }

    clearCart();
    await useListingsStore.getState().fetchListings();
    const longestPrepMinutes = Math.max(...items.map((item) => item.snapshot.preparationTime || 30));
    const readyAt = slot ?? Date.now() + longestPrepMinutes * 60 * 1000;
    router.replace({
      pathname: '/order-success',
      params: { orderId: placedOrderIds[0], readyAt: String(readyAt), count: String(placedOrderIds.length) },
    } as never);
  };
  if (items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        message="Add dishes from a kitchen to start an order."
        buttonTitle="Browse dishes"
        onButtonPress={() => router.replace('/(tabs)/home' as never)}
      />
    );
  }

  const ctaLabel = placing ? 'Placing order…' : `Place order · ₹${total}`;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PressableScale
          style={styles.chefHeader}
          onPress={() => router.push(`/profile/${first.snapshot.sellerId}` as never)}
          accessibilityRole="button"
          accessibilityLabel={`Open kitchen ${first.snapshot.sellerName}`}
        >
          <Image source={{ uri: first.snapshot.sellerImage }} style={styles.chefAvatar} contentFit="cover" />
          <View style={styles.chefInfo}>
            <AppText style={styles.chefLabel}>Ordering from</AppText>
            <AppText style={styles.chefName}>{first.snapshot.sellerName}</AppText>
          </View>
        </PressableScale>

        <View style={styles.card}>
          {items.map((item) => (
            <CartRow
              key={item.listingId}
              item={item}
              max={liveRemaining(item.listingId)}
              onChange={(qty) => setQty(item.listingId, qty, liveRemaining(item.listingId))}
            />
          ))}
          {unavailableItems.length > 0 && (
            <AppText style={styles.warning}>Some dishes are no longer available.</AppText>
          )}
        </View>

        <Section title="Fulfilment">
          <View style={styles.segmented}>
            {(['pickup', 'delivery'] as DeliveryMethod[]).map((method) => {
              const active = fulfilment === method;
              return (
                <PressableScale
                  key={method}
                  style={[styles.segment, active && styles.segmentActive]}
                  onPress={() => setFulfilment(method)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <AppText style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {method === 'pickup' ? 'Pickup' : 'Delivery'}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>
          <View style={styles.addressCard}>
            <MapPin size={18} color={colors.primary} />
            <View style={styles.addressText}>
              <AppText style={styles.addressTitle}>
                {fulfilment === 'pickup' ? 'Pick up from' : 'Deliver to'}
              </AppText>
              <AppText style={styles.addressBody}>
                {addressForOrder || (fulfilment === 'delivery' ? 'Add a delivery address' : 'Address not available')}
              </AppText>
            </View>
            {fulfilment === 'delivery' && (
              <PressableScale onPress={() => router.push('/setup-location' as never)} accessibilityRole="button">
                <AppText style={styles.changeText}>{deliveryAddress ? 'Change' : 'Add'}</AppText>
              </PressableScale>
            )}
          </View>
        </Section>

        <Section title="When">
          <View style={styles.chips}>
            <Chip label="As soon as possible" active={slot === null} onPress={() => setSlot(null)} />
            {slots.map((time) => (
              <Chip key={time} label={formatTime(time)} active={slot === time} onPress={() => setSlot(time)} />
            ))}
          </View>
          {slots.length === 0 && (
            <AppText style={styles.hint}>Scheduling is available while the kitchen is still open.</AppText>
          )}
        </Section>

        <Section title="Payment">
          <View style={styles.payOption}>
            <View style={[styles.radio, styles.radioActive]} />
            <View style={styles.payText}>
              <AppText style={styles.payLabel}>Cash on delivery / pickup</AppText>
              <AppText style={styles.payHint}>Pay the chef in cash when you collect or receive</AppText>
            </View>
          </View>
        </Section>

        <Section title="Bill">
          <BillRow label="Item total" value={subtotal} />
          <BillRow label="Delivery fee" value={deliveryFee} />
          {PLATFORM_FEE > 0 && <BillRow label="Platform fee" value={PLATFORM_FEE} />}
          <View style={styles.billDivider} />
          <BillRow label="Total" value={total} strong />
        </Section>
      </ScrollView>

      <View style={styles.footer}>
        <PressableScale
          style={[styles.placeButton, (placing || unavailableItems.length > 0) && styles.placeButtonDisabled]}
          onPress={placeAll}
          disabled={placing || unavailableItems.length > 0}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
        >
          {placing && <ActivityIndicator color={colors.white} />}
          <AppText style={styles.placeText}>{ctaLabel}</AppText>
        </PressableScale>
      </View>
    </View>
  );
}

function CartRow({ item, max, onChange }: { item: CartItem; max: number; onChange: (qty: number) => void }) {
  const unavailable = max <= 0;
  return (
    <View style={styles.row}>
      <Image
        source={{ uri: optimizeImageUrl({ uri: item.snapshot.image, width: 120, height: 120, quality: 80, format: 'webp' }) }}
        style={styles.thumb}
        contentFit="cover"
      />
      <View style={styles.rowInfo}>
        <AppText style={[styles.rowName, unavailable && styles.rowNameMuted]} numberOfLines={1}>
          {item.snapshot.dishName}
        </AppText>
        <AppText style={styles.rowPrice}>₹{item.snapshot.price * item.qty}</AppText>
        {unavailable && <AppText style={styles.unavailable}>No longer available</AppText>}
      </View>
      <View style={styles.stepper}>
        <PressableScale
          style={styles.stepperButton}
          onPress={() => onChange(item.qty - 1)}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${item.snapshot.dishName}`}
        >
          {item.qty <= 1 ? <Trash2 size={14} color={colors.error} /> : <Minus size={14} color={colors.text} />}
        </PressableScale>
        <AppText style={styles.stepperValue}>{item.qty}</AppText>
        <PressableScale
          style={styles.stepperButton}
          onPress={() => onChange(item.qty + 1)}
          disabled={item.qty >= max}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${item.snapshot.dishName}`}
        >
          <Plus size={14} color={item.qty >= max ? colors.textLight : colors.text} />
        </PressableScale>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText style={styles.sectionTitle}>{title}</AppText>
      {children}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressableScale
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <AppText style={[styles.chipText, active && styles.chipTextActive]}>{label}</AppText>
    </PressableScale>
  );
}

function BillRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <View style={styles.billRow}>
      <AppText style={[styles.billLabel, strong && styles.billStrong]}>{label}</AppText>
      <AppText style={[styles.billValue, strong && styles.billStrong]}>₹{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: designTokens.spacing.lg,
    paddingBottom: 120,
    gap: designTokens.spacing.lg,
  },
  chefHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    padding: designTokens.spacing.md,
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chefAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.border,
  },
  chefInfo: {
    flex: 1,
  },
  chefLabel: {
    fontSize: 12,
    color: colors.textLight,
  },
  chefName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: designTokens.spacing.md,
    gap: designTokens.spacing.md,
  },
  row: {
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
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  rowNameMuted: {
    color: colors.textLight,
  },
  rowPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  unavailable: {
    fontSize: 12,
    color: colors.error,
  },
  warning: {
    fontSize: 13,
    color: colors.error,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: designTokens.radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepperButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  section: {
    gap: designTokens.spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
  },
  segment: {
    flex: 1,
    paddingVertical: designTokens.spacing.sm,
    alignItems: 'center',
    borderRadius: designTokens.radius.md,
  },
  segmentActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textLight,
  },
  segmentTextActive: {
    color: colors.white,
  },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    padding: designTokens.spacing.md,
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addressText: {
    flex: 1,
  },
  addressTitle: {
    fontSize: 12,
    color: colors.textLight,
  },
  addressBody: {
    fontSize: 14,
    color: colors.text,
  },
  changeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: designTokens.spacing.sm,
  },
  chip: {
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: designTokens.spacing.sm,
    borderRadius: designTokens.radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: designTokens.colors.primarySoft,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  chipTextActive: {
    color: colors.primary,
  },
  hint: {
    fontSize: 13,
    color: colors.textLight,
  },
  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    padding: designTokens.spacing.md,
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  payOptionActive: {
    borderColor: colors.primary,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.border,
  },
  radioActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  payText: {
    flex: 1,
  },
  payLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  payHint: {
    fontSize: 12,
    color: colors.textLight,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  billLabel: {
    fontSize: 14,
    color: colors.textLight,
  },
  billValue: {
    fontSize: 14,
    color: colors.text,
  },
  billStrong: {
    fontWeight: '800',
    color: colors.text,
    fontSize: 16,
  },
  billDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  footer: {
    padding: designTokens.spacing.lg,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  placeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: designTokens.spacing.sm,
    height: 52,
    borderRadius: designTokens.radius.lg,
    backgroundColor: colors.primary,
  },
  placeButtonDisabled: {
    backgroundColor: designTokens.colors.textMuted,
  },
  placeText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
