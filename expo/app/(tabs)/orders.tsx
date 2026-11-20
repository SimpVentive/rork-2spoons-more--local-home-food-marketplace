import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useCartBarInset } from '@/hooks/useCartBarInset';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import OrderCard from '@/components/OrderCard';
import OrderGroupCard from '@/components/OrderGroupCard';
import EmptyState from '@/components/EmptyState';
import { SkeletonGrid } from '@/components/SkeletonLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import colors from '@/constants/colors';
import { typography } from '@/constants/typography';
import { spacing } from '@/constants/spacing';
import { Order } from '@/types';

type ListRow =
  | { kind: 'order'; order: Order }
  | { kind: 'group'; groupId: string; orders: Order[] };

function buildListRows(orders: Order[]): ListRow[] {
  const rows: ListRow[] = [];
  const groupRows = new Map<string, Extract<ListRow, { kind: 'group' }>>();
  orders.forEach((order) => {
    if (!order.orderGroupId) {
      rows.push({ kind: 'order', order });
      return;
    }
    const existing = groupRows.get(order.orderGroupId);
    if (existing) {
      existing.orders.push(order);
      return;
    }
    const row: Extract<ListRow, { kind: 'group' }> = {
      kind: 'group',
      groupId: order.orderGroupId,
      orders: [order],
    };
    groupRows.set(order.orderGroupId, row);
    rows.push(row);
  });
  return rows;
}

export default function OrdersScreen() {
  const { user } = useAuthStore();
  const cartInset = useCartBarInset();
  const { 
    orders, 
    getBuyerOrders, 
    getSellerOrders, 
    isLoading, 
    fetchOrders, 
    subscribeToOrders, 
  } = useOrdersStore();
  const [activeTab, setActiveTab] = useState<'buying' | 'selling'>('buying');
  const [refreshing, setRefreshing] = useState(false);
  
  const router = useRouter();
  
  const buyingOrders = user ? getBuyerOrders(user.id) : [];
  const sellingOrders = user ? getSellerOrders(user.id) : [];
  
  const displayOrders = activeTab === 'buying' ? buyingOrders : sellingOrders;
  const listRows = useMemo(() => buildListRows(displayOrders), [displayOrders]);

  // Initial fetch + live updates while this screen is mounted
  useEffect(() => {
    if (!user) return;

    fetchOrders();

    const unsubscribe = subscribeToOrders();
    return () => unsubscribe();
  }, [user]);
  
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchOrders();
    } finally {
      setRefreshing(false);
    }
  };
  
  const handleOrderPress = (order: Order) => {
    router.push(`/order/${order.id}` as any);
  };
  
  if (!user) {
    return (
      <EmptyState
        title="Not Logged In"
        message="Please log in to view your orders"
        image="https://images.unsplash.com/photo-1594708053019-5c77bf8a8ee5"
        buttonTitle="Log In"
        onButtonPress={() => router.push('/(auth)' as any)}
      />
    );
  }
  
  return (
    <View style={styles.container}>
      <View style={styles.tabsContainer}>
        <PressableScale
          style={[
            styles.tab,
            activeTab === 'buying' && styles.activeTab,
          ]}
          onPress={() => setActiveTab('buying')}
        >
          <AppText
            style={[
              styles.tabText,
              activeTab === 'buying' && styles.activeTabText,
            ]}
          >
            Orders Placed
          </AppText>
        </PressableScale>
        
        <PressableScale
          style={[
            styles.tab,
            activeTab === 'selling' && styles.activeTab,
          ]}
          onPress={() => setActiveTab('selling')}
        >
          <AppText
            style={[
              styles.tabText,
              activeTab === 'selling' && styles.activeTabText,
            ]}
          >
            Orders Received
          </AppText>
        </PressableScale>
      </View>
      
      {isLoading && displayOrders.length === 0 ? (
        <View style={styles.listContent}>
          <SkeletonGrid count={3} />
        </View>
      ) : displayOrders.length === 0 ? (
        <EmptyState
          title={`No ${activeTab === 'buying' ? 'orders placed' : 'orders received'} yet`}
          message={
            activeTab === 'buying'
              ? "You haven't placed any orders yet"
              : "You haven't received any orders yet"
          }
          image="https://images.unsplash.com/photo-1594708053019-5c77bf8a8ee5"
          buttonTitle={activeTab === 'buying' ? 'Browse Food' : 'Create Listing'}
          onButtonPress={() => 
            activeTab === 'buying' 
              ? router.push('/(tabs)/home' as any) 
              : router.push('/create-listing' as any)
          }
        />
      ) : (
        <FlatList
          data={listRows}
          renderItem={({ item }) =>
            item.kind === 'group' ? (
              <OrderGroupCard
                orders={item.orders}
                onPress={handleOrderPress}
                onRate={activeTab === 'buying' ? handleOrderPress : undefined}
              />
            ) : (
              <OrderCard order={item.order} onPress={handleOrderPress} />
            )
          }
          keyExtractor={(item) => (item.kind === 'group' ? `group-${item.groupId}` : item.order.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: 32 + cartInset }]}
          extraData={displayOrders}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textLight,
  },
  activeTabText: {
    color: colors.primary,
  },
  listContent: {
    padding: 16,
  },
});