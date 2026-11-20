import React, { useEffect, useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  User,
  RefreshCw,
  Heart,
  UtensilsCrossed,
  MapPin,
  ChefHat,
  CreditCard,
  Search,
} from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import { OrderStatus } from '@/types';
import colors from '@/constants/colors';
import { typography } from '@/constants/typography';
import { spacing } from '@/constants/spacing';
import { Platform, StyleSheet, View, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { CartBar } from '@/components/cart/CartBar';
import { ActiveOrderPill, ACTIVE_ORDER_PILL_GAP, ACTIVE_ORDER_PILL_HEIGHT } from '@/components/orders/ActiveOrderPill';
import { findActiveBuyerGroup } from '@/utils/orderGroup';

const HiddenTab = () => null;

const CLOSED_ORDER_STATUSES: OrderStatus[] = ['delivered', 'completed', 'canceled', 'cancelled', 'refunded'];

export default function TabLayout(): React.ReactElement {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isLoading, setIsLoading] = useState(true);
  const { user: authUser, isLoading: authLoading } = useAuth();
  const { user, isAuthenticated, userPreference, isAdmin, syncProfile, switchRole, initialize } = useAuthStore();
  const { orders, fetchOrders, subscribeToOrders } = useOrdersStore();

  useEffect(() => {
    if (!user?.id) return;
    fetchOrders();
    const unsubscribe = subscribeToOrders();
    return () => unsubscribe();
  }, [user?.id]);

  const hasActiveOrder = !!user && !user.isChef && !!findActiveBuyerGroup(orders, user.id);
  const ordersBadgeCount = !user
    ? 0
    : user.isChef
      ? orders.filter((order) => order.sellerId === user.id && order.status === 'pending').length
      : orders.filter((order) => order.buyerId === user.id && !CLOSED_ORDER_STATUSES.includes(order.status)).length;

  useEffect(() => {
    const initAuth = async () => {
      try {
        // Wait for Rork Auth to finish loading
        if (authLoading) return;
        
        // If not signed in via Rork Auth, redirect to auth screen
        if (!authUser) {
          router.replace('/(auth)/welcome' as never);
          return;
        }

        if (!isAuthenticated) {
          router.replace('/(auth)/welcome' as never);
          return;
        }

        const isLocalPhoneBypassUser =
          authUser.id.startsWith('phone_') || authUser.email.endsWith('@phone.2spoons.app');
        
        if (!isLocalPhoneBypassUser) {
          // Sync the Supabase profile only for real authenticated backend users.
          await syncProfile(authUser.id, authUser.email, authUser.name, authUser.picture, authUser.phone);
        }
        
        // Re-check store state after sync
        const state = useAuthStore.getState();
        
        if (!state.isAuthenticated) {
          router.replace('/(auth)/welcome' as never);
          return;
        }

        if (state.user?.isAdmin === true || state.isAdmin) {
          router.replace('/(admin)' as never);
          return;
        }
        
        if (!state.userPreference) {
          router.replace('/user-preference' as never);
          return;
        }

        // Initialize the store to allow home screen to load
        await initialize();
        setIsLoading(false);
      } catch (error) {
        console.error('Tab layout init error:', error);
        setIsLoading(false);
      }
    };
    
    initAuth();
  }, [authUser, authLoading]);

  if (authLoading || isLoading || !authUser || !isAuthenticated || !userPreference || isAdmin) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText style={{ marginTop: 16, color: colors.textLight }}>Loading...</AppText>
      </View>
    );
  }

  const handleSwitchRole = async () => {
    try {
      await switchRole();
    } catch (error) {
      Alert.alert('Error', 'Failed to switch role. Please try again.');
    }
  };

  const TabIcon = ({ icon, badgeCount }: { 
    icon: React.ReactNode; 
    badgeCount?: number;
  }) => {
    return (
      <View style={styles.tabIconContainer}>
        <View style={styles.iconWrapper}>
          {icon}
        </View>
        {badgeCount && badgeCount > 0 && (
          <View style={styles.badge}>
            <AppText style={styles.badgeText}>
              {badgeCount > 99 ? '99+' : badgeCount.toString()}
            </AppText>
          </View>
        )}
      </View>
    );
  };

  const isChef = user?.isChef === true;

  const isWeb = Platform.OS === 'web';
  const tabBarHeight = isWeb ? 65 : (Platform.OS === 'android' ? 60 + insets.bottom : 80 + insets.bottom);

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textLight,
          tabBarShowLabel: isWeb,
          tabBarStyle: [
            styles.tabBar,
            {
              paddingBottom: isWeb ? 12 : (Platform.OS === 'android' ? 8 + insets.bottom : 12 + insets.bottom),
              height: tabBarHeight,
            },
          ],
          tabBarLabelStyle: styles.tabBarLabel,
          headerStyle: {
            backgroundColor: colors.white,
            borderBottomColor: colors.border,
            borderBottomWidth: 1,
          },
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 18,
          },
          headerRight: () => (
            <TouchableOpacity
              style={styles.switchButton}
              onPress={() => {
                try {
                  handleSwitchRole();
                } catch (error) {
                  console.error('Switch role error:', error);
                }
              }}
            >
              <RefreshCw size={16} color={colors.primary} />
              <AppText style={styles.switchButtonText}>
                {isChef ? 'Buyer' : 'Seller'}
              </AppText>
            </TouchableOpacity>
          ),
          tabBarHideOnKeyboard: Platform.OS === 'android',
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: isChef ? 'Home' : 'Explore',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={isChef ? <ChefHat size={24} color={color} /> : <Home size={24} color={color} />} />
            ),
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            title: 'Search',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={<Search size={24} color={color} />} />
            ),
            tabBarButton: isChef ? HiddenTab : undefined,
          }}
        />
        <Tabs.Screen
          name="orders"
          options={{
            title: 'Orders',
            tabBarIcon: ({ color }) => (
              <TabIcon
                icon={<UtensilsCrossed size={24} color={color} />}
                badgeCount={ordersBadgeCount}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="finances"
          options={{
            title: 'Wallet',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={<CreditCard size={24} color={color} />} />
            ),
            tabBarButton: isChef ? undefined : HiddenTab,
          }}
        />
        <Tabs.Screen
          name="route-settings"
          options={{
            title: 'Routes',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={<MapPin size={24} color={color} />} />
            ),
            tabBarButton: !isChef ? undefined : HiddenTab,
          }}
        />
        <Tabs.Screen
          name="following"
          options={{
            title: 'Favourites',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={<Heart size={24} color={color} />} />
            ),
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={<User size={24} color={color} />} />
            ),
            tabBarButton: isChef ? undefined : HiddenTab,
          }}
        />
        <Tabs.Screen
          name="account"
          options={{
            title: 'Account',
            tabBarIcon: ({ color }) => (
              <TabIcon icon={<User size={24} color={color} />} />
            ),
            tabBarButton: isChef ? HiddenTab : undefined,
          }}
        />
        <Tabs.Screen
          name="analytics"
          options={{
            title: 'Analytics',
            tabBarButton: HiddenTab,
          }}
        />
        <Tabs.Screen
          name="create"
          options={{
            title: 'Create',
            tabBarButton: HiddenTab,
          }}
        />
        <Tabs.Screen
          name="notifications"
          options={{
            title: 'Notifications',
            tabBarButton: HiddenTab,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarButton: HiddenTab,
          }}
        />
      </Tabs>
      <ActiveOrderPill bottomOffset={tabBarHeight + 8} />
      <CartBar bottomOffset={tabBarHeight + 8 + (hasActiveOrder ? ACTIVE_ORDER_PILL_HEIGHT + ACTIVE_ORDER_PILL_GAP : 0)} />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  tabBar: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 6,
    marginBottom: 2,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  iconWrapper: {
    padding: 2,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -6,
    backgroundColor: colors.error,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 16,
    borderRadius: 16,
    backgroundColor: `${colors.primary}10`,
  },
  switchButtonText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 4,
  },
});
