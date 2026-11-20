import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useCartBarInset } from '@/hooks/useCartBarInset';
import { useToast } from '@/hooks/useToast';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import { useCartStore } from '@/store/cart-store';
import { useListingsStore } from '@/store/listings-store';
import OrderListCard from '@/components/orders/OrderListCard';
import { NewCartSheet } from '@/components/cart/NewCartSheet';
import { ReorderSummarySheet, ReorderSummary } from '@/components/cart/ReorderSummarySheet';
import EmptyState from '@/components/EmptyState';
import { SkeletonGrid } from '@/components/SkeletonLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';
import { Order } from '@/types';
import { getGroupStatus, isClosedStatus } from '@/utils/orderGroup';

type ListRow = { kind: 'group'; key: string; orders: Order[] };

function buildRows(orders: Order[]): ListRow[] {
  const rows: ListRow[] = [];
  const byGroup = new Map<string, ListRow>();
  orders.forEach((order) => {
    const key = order.orderGroupId ?? `single-${order.id}`;
    const existing = byGroup.get(key);
    if (existing) {
      existing.orders.push(order);
      return;
    }
    const row: ListRow = { kind: 'group', key, orders: [order] };
    byGroup.set(key, row);
    rows.push(row);
  });
  return rows;
}

function isLiveDish(listing: { remainingQuantity: number; availableUntil: string } | undefined): boolean {
  return !!listing && listing.remainingQuantity > 0 && new Date(listing.availableUntil).getTime() > Date.now();
}

export default function OrdersScreen() {
  const { user } = useAuthStore();
  const cartInset = useCartBarInset();
  const toast = useToast();
  const router = useRouter();
  const { orders, getBuyerOrders, getSellerOrders, isLoading, fetchOrders, subscribeToOrders } = useOrdersStore();
  const { listings, fetchListings } = useListingsStore();
  const cartItems = useCartStore((state) => state.items);
  const cartSellerId = useCartStore((state) => state.sellerId);
  const addToCart = useCartStore((state) => state.addItem);
  const clearCart = useCartStore((state) => state.clear);

  const [section, setSection] = useState<'active' | 'past'>('active');
  const [role, setRole] = useState<'buying' | 'selling'>('buying');
  const [refreshing, setRefreshing] = useState(false);
  const [reorderConflict, setReorderConflict] = useState<Order[] | null>(null);
  const [reorderSummary, setReorderSummary] = useState<ReorderSummary | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchOrders();
    const unsubscribe = subscribeToOrders();
    return () => unsubscribe();
  }, [user]);

  const visibleRole = user?.isChef ? role : 'buying';
  const roleOrders = useMemo(() => {
    if (!user) return [];
    return visibleRole === 'buying' ? getBuyerOrders(user.id) : getSellerOrders(user.id);
  }, [user, visibleRole, orders]);

  const rows = useMemo(() => {
    const all = buildRows(roleOrders);
    return all.filter((row) => {
      const closed = isClosedStatus(getGroupStatus(row.orders));
      return section === 'past' ? closed : !closed;
    });
  }, [roleOrders, section]);

  const applyReorder = (groupOrders: Order[], replace: boolean) => {
    if (replace) clearCart();
    const summary: ReorderSummary = { added: 0, skipped: [], priceChanges: [] };
    groupOrders.forEach((order) => {
      const listing = listings.find((item) => item.id === order.listingId);
      if (!listing) {
        summary.skipped.push(`${order.dishName} · no longer listed`);
        return;
      }
      if (!isLiveDish(listing)) {
        const reason = listing.remainingQuantity <= 0 ? 'sold out' : 'expired';
        summary.skipped.push(`${order.dishName} · ${reason}`);
        return;
      }
      const wasPrice = order.listingSnapshot?.price;
      if (wasPrice !== undefined && listing.price !== wasPrice) {
        summary.priceChanges.push(`${listing.dishName} now ₹${listing.price}, was ₹${wasPrice}`);
      }
      if (addToCart(listing, order.quantity) === 'added') summary.added += 1;
      else summary.skipped.push(`${order.dishName} · sold out`);
    });

    if (summary.skipped.length === 0 && summary.priceChanges.length === 0) {
      toast.show(`Added ${summary.added} ${summary.added === 1 ? 'dish' : 'dishes'} to your cart`, 'success');
      router.push('/cart' as never);
      return;
    }
    setReorderSummary(summary);
  };

  const handleReorder = async (groupOrders: Order[]) => {
    if (listings.length === 0) await fetchListings();
    const sellerId = groupOrders[0].sellerId;
    if (cartItems.length > 0 && cartSellerId && cartSellerId !== sellerId) {
      setReorderConflict(groupOrders);
      return;
    }
    applyReorder(groupOrders, false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchOrders();
    } finally {
      setRefreshing(false);
    }
  };

  const openOrder = (order: Order) => router.push(`/order/${order.id}` as never);

  if (!user) {
    return (
      <EmptyState
        title="Not Logged In"
        message="Please log in to view your orders"
        image="https://images.unsplash.com/photo-1594708053019-5c77bf8a8ee5"
        buttonTitle="Log In"
        onButtonPress={() => router.push('/(auth)' as never)}
      />
    );
  }

  const conflictChef = cartItems[0]?.snapshot.sellerName ?? '';
  const conflictNewChef = reorderConflict?.[0]?.sellerName ?? '';

  return (
    <View style={styles.container}>
      <View style={styles.sectionToggle}>
        {(['active', 'past'] as const).map((value) => {
          const selected = section === value;
          return (
            <PressableScale
              key={value}
              style={[styles.sectionTab, selected && styles.sectionTabActive]}
              onPress={() => setSection(value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <AppText style={[styles.sectionText, selected && styles.sectionTextActive]}>
                {value === 'active' ? 'Active' : 'Past'}
              </AppText>
            </PressableScale>
          );
        })}
      </View>

      {user.isChef && (
        <View style={styles.roleToggle}>
          {(['buying', 'selling'] as const).map((value) => {
            const selected = role === value;
            return (
              <PressableScale
                key={value}
                style={[styles.roleChip, selected && styles.roleChipActive]}
                onPress={() => setRole(value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <AppText style={[styles.roleText, selected && styles.roleTextActive]}>
                  {value === 'buying' ? 'Buying' : 'Selling'}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
      )}

      {isLoading && roleOrders.length === 0 ? (
        <View style={styles.listContent}>
          <SkeletonGrid count={3} />
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          title={section === 'active' ? 'No active orders' : 'No past orders yet'}
          message={
            section === 'active'
              ? 'Orders in progress will appear here.'
              : 'Completed and cancelled orders will show up here.'
          }
          image="https://images.unsplash.com/photo-1594708053019-5c77bf8a8ee5"
          buttonTitle={visibleRole === 'buying' ? 'Browse Food' : 'Create Listing'}
          onButtonPress={() =>
            visibleRole === 'buying' ? router.push('/(tabs)/home' as never) : router.push('/create-listing' as never)
          }
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item }) => (
            <OrderListCard
              orders={item.orders}
              role={visibleRole === 'buying' ? 'buyer' : 'seller'}
              section={section}
              onOpen={openOrder}
              onReorder={visibleRole === 'buying' && section === 'past' ? handleReorder : undefined}
              onRate={visibleRole === 'buying' ? openOrder : undefined}
            />
          )}
          contentContainerStyle={[styles.listContent, { paddingBottom: 32 + cartInset }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}

      <NewCartSheet
        visible={reorderConflict !== null}
        currentChefName={conflictChef}
        newChefName={conflictNewChef}
        onReplace={() => {
          if (reorderConflict) applyReorder(reorderConflict, true);
          setReorderConflict(null);
        }}
        onKeep={() => setReorderConflict(null)}
      />

      <ReorderSummarySheet
        visible={reorderSummary !== null}
        summary={reorderSummary}
        onViewCart={() => {
          setReorderSummary(null);
          router.push('/cart' as never);
        }}
        onClose={() => setReorderSummary(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  sectionToggle: {
    flexDirection: 'row',
    margin: designTokens.spacing.lg,
    padding: 4,
    borderRadius: designTokens.radius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: designTokens.spacing.sm,
    borderRadius: designTokens.radius.full,
  },
  sectionTabActive: {
    backgroundColor: colors.primary,
  },
  sectionText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textLight,
  },
  sectionTextActive: {
    color: colors.white,
  },
  roleToggle: {
    flexDirection: 'row',
    gap: designTokens.spacing.sm,
    paddingHorizontal: designTokens.spacing.lg,
    marginBottom: designTokens.spacing.md,
  },
  roleChip: {
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: designTokens.spacing.xs,
    borderRadius: designTokens.radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  roleChipActive: {
    borderColor: colors.text,
    backgroundColor: colors.text,
  },
  roleText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textLight,
  },
  roleTextActive: {
    color: colors.white,
  },
  listContent: {
    paddingHorizontal: designTokens.spacing.lg,
    paddingBottom: designTokens.spacing.lg,
  },
});
