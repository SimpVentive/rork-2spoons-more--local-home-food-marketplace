import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  RefreshControl,
  ScrollView,
  ImageBackground,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Bell, ChefHat, ChevronDown, MapPin, Plus, Search, Star } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useListingsStore } from '@/store/listings-store';
import { useNotificationsStore } from '@/store/notifications-store';
import { SkeletonGrid, SkeletonLoader } from '@/components/SkeletonLoader';
import FoodCard from '@/components/FoodCard';
import { useCartBarInset } from '@/hooks/useCartBarInset';
import EmptyState from '@/components/EmptyState';
import { fetchTopChefs } from '@/lib/supabase';
import { calculateDistance } from '@/utils/helpers';
import { FoodListing, RouteLocation, User } from '@/types';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1627662168223-7df99068099a';
const AVATAR_FALLBACK = 'https://images.unsplash.com/photo-1511367461989-f85a21fda167';
const CLOSING_SOON_MS = 3 * 60 * 60 * 1000;
const LOW_STOCK_MAX = 5;
const RAIL_LIMIT = 10;
const DEFAULT_DETOUR_METERS = 500;
const ALL_CATEGORY = 'all';
const VEG_CATEGORY = 'veg';
const FIXED_CUISINE_LABELS = ['North Indian', 'South Indian', 'Biryani', 'Snacks', 'Sweets', 'Healthy'];

interface Category {
  id: string;
  label: string;
  image: string;
}

function isLive(listing: FoodListing, now: number): boolean {
  return new Date(listing.availableUntil).getTime() > now && listing.remainingQuantity > 0;
}

function getRoutePoints(user: User | null): RouteLocation[] {
  if (!user) return [];
  return [...(user.homeToOfficeRoute ?? []), ...(user.officeToHomeRoute ?? [])].filter(
    (point) => point.latitude !== 0 || point.longitude !== 0
  );
}

function isAlongRoute(listing: FoodListing, points: RouteLocation[], detourMeters: number): boolean {
  return points.some(
    (point) =>
      calculateDistance(point.latitude, point.longitude, listing.location.latitude, listing.location.longitude) *
        1000 <=
      detourMeters
  );
}

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <AppText style={styles.sectionTitle}>{title}</AppText>
      {onSeeAll && (
        <PressableScale onPress={onSeeAll} accessibilityRole="button" accessibilityLabel={`See all ${title}`}>
          <AppText style={styles.seeAll}>See all</AppText>
        </PressableScale>
      )}
    </View>
  );
}

export default function HomeScreen() {
  const { user, isInitialized } = useAuthStore();
  const isChef = user?.isChef ?? false;
  const { listings, fetchListings, isLoading: listingsLoading } = useListingsStore();
  const { fetchNotifications, subscribeToNotifications, getUnreadCount } = useNotificationsStore();
  const unreadCount = user?.id ? getUnreadCount(user.id) : 0;
  const userLocation = user?.location ?? null;
  const cartInset = useCartBarInset();

  const [refreshing, setRefreshing] = useState(false);
  const [topChefs, setTopChefs] = useState<User[]>([]);

  const router = useRouter();

  const now = Date.now();
  const liveListings = useMemo(() => listings.filter((l) => isLive(l, now)), [listings, now]);

  const categories = useMemo<Category[]>(() => {
    const imageFor = (match: (l: FoodListing) => boolean) => liveListings.find(match)?.image ?? '';
    const fixedLabelKeys = new Set(FIXED_CUISINE_LABELS.map((label) => label.toLowerCase()));
    const discovered = new Map<string, string>();
    liveListings.forEach((l) => {
      const label = l.cuisineType?.trim();
      if (!label || fixedLabelKeys.has(label.toLowerCase()) || discovered.has(label)) return;
      discovered.set(label, l.image);
    });
    return [
      { id: ALL_CATEGORY, label: 'All', image: liveListings[0]?.image ?? '' },
      { id: VEG_CATEGORY, label: 'Veg', image: imageFor((l) => l.isVegetarian) },
      ...FIXED_CUISINE_LABELS.map((label) => ({
        id: label,
        label,
        image: imageFor((l) => l.cuisineType?.toLowerCase() === label.toLowerCase()),
      })),
      ...Array.from(discovered.entries()).map(([label, image]) => ({ id: label, label, image })),
    ];
  }, [liveListings]);

  const handleCategoryPress = (category: Category) => {
    if (category.id === ALL_CATEGORY) return;
    if (category.id === VEG_CATEGORY) {
      router.push({ pathname: '/(tabs)/search', params: { quick: 'veg' } } as never);
      return;
    }
    router.push({ pathname: '/(tabs)/search', params: { cuisine: category.label } } as never);
  };

  const closingSoon = useMemo(
    () =>
      liveListings
        .filter((l) => new Date(l.availableUntil).getTime() - now <= CLOSING_SOON_MS)
        .sort((a, b) => new Date(a.availableUntil).getTime() - new Date(b.availableUntil).getTime())
        .slice(0, RAIL_LIMIT),
    [liveListings, now]
  );

  const fewLeft = useMemo(
    () =>
      liveListings
        .filter((l) => l.remainingQuantity <= LOW_STOCK_MAX)
        .sort((a, b) => a.remainingQuantity - b.remainingQuantity)
        .slice(0, RAIL_LIMIT),
    [liveListings]
  );

  const topRated = useMemo(
    () =>
      [...liveListings]
        .sort((a, b) => (b.sellerRating ?? 0) - (a.sellerRating ?? 0))
        .slice(0, RAIL_LIMIT),
    [liveListings]
  );

  const routePoints = useMemo(() => getRoutePoints(user), [user]);
  const detourMeters = user?.detourPreference ?? DEFAULT_DETOUR_METERS;
  const alongRoute = useMemo(
    () =>
      routePoints.length > 0
        ? liveListings.filter((l) => isAlongRoute(l, routePoints, detourMeters)).slice(0, RAIL_LIMIT)
        : [],
    [liveListings, routePoints, detourMeters]
  );

  const myListings = useMemo(
    () => (user ? listings.filter((l) => l.sellerId === user.id) : []),
    [listings, user]
  );

  useEffect(() => {
    if (!isInitialized) return;
    fetchListings();
    fetchTopChefs(RAIL_LIMIT).then(setTopChefs).catch((error) => console.error('Error loading top chefs:', error));
  }, [isInitialized]);

  useEffect(() => {
    if (!user?.id) return;
    fetchNotifications(user.id);
    const unsubscribe = subscribeToNotifications(user.id);
    return () => unsubscribe();
  }, [user?.id]);

  if (!isInitialized) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.loadingContent}>
        <SkeletonLoader width="60%" height={24} style={styles.gap} />
        <SkeletonLoader height={44} borderRadius={designTokens.radius.full} style={styles.gap} />
        <SkeletonGrid count={2} />
      </ScrollView>
    );
  }

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchListings(),
      fetchTopChefs(RAIL_LIMIT).then(setTopChefs).catch(() => {}),
      user?.id ? fetchNotifications(user.id) : Promise.resolve(),
    ]);
    setRefreshing(false);
  };

  const openListing = (listing: FoodListing) => router.push(`/listing/${listing.id}` as never);
  const openLocation = () => router.push('/setup-location' as never);
  const openNotifications = () => router.push('/(tabs)/notifications' as never);
  const openSearch = () => router.push('/(tabs)/search' as never);

  const header = (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <PressableScale
          style={styles.locationPill}
          onPress={openLocation}
          accessibilityRole="button"
          accessibilityLabel="Change location"
        >
          <MapPin size={16} color={colors.primary} />
          <AppText style={styles.locationText} numberOfLines={1}>
            {user?.address || 'Set your location'}
          </AppText>
          <ChevronDown size={16} color={colors.textLight} />
        </PressableScale>
        <PressableScale
          style={styles.bellButton}
          onPress={openNotifications}
          accessibilityRole="button"
          accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        >
          <Bell size={20} color={colors.text} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <AppText style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</AppText>
            </View>
          )}
        </PressableScale>
      </View>
      {!isChef && (
        <PressableScale
          style={styles.searchField}
          onPress={openSearch}
          accessibilityRole="search"
          accessibilityLabel="Search dishes and cuisines"
        >
          <Search size={18} color={colors.textLight} />
          <AppText style={styles.searchPlaceholder}>Search for dishes, cuisines</AppText>
        </PressableScale>
      )}
    </View>
  );

  if (isChef) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: designTokens.spacing['4xl'] + cartInset }]}
        stickyHeaderIndices={[0]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {header}
        <PressableScale
          style={styles.createCard}
          onPress={() => router.push('/create-listing' as never)}
          accessibilityRole="button"
          accessibilityLabel="Create a new listing"
        >
          <View style={styles.createIcon}>
            <ChefHat size={22} color={colors.white} />
          </View>
          <View style={styles.createText}>
            <AppText style={styles.createTitle}>Create a listing</AppText>
            <AppText style={styles.createSubtitle}>Share today's dishes with buyers nearby</AppText>
          </View>
          <Plus size={22} color={colors.primary} />
        </PressableScale>

        <SectionHeader title="Your listings" onSeeAll={() => router.push('/(tabs)/profile' as never)} />
        {myListings.length === 0 ? (
          <EmptyState
            title="No listings yet"
            message="Create your first listing to start getting orders."
            buttonTitle="Create listing"
            onButtonPress={() => router.push('/create-listing' as never)}
          />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
            {myListings.map((listing) => (
              <FoodCard
                key={listing.id}
                listing={listing}
                variant="wide"
                onPress={openListing}
                userLocation={userLocation}
              />
            ))}
          </ScrollView>
        )}
      </ScrollView>
    );
  }

  const showLoadingState = listingsLoading && listings.length === 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingBottom: designTokens.spacing['4xl'] + cartInset }]}
        stickyHeaderIndices={[0]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      {header}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRail}>
        {categories.map((category) => {
          const selected = category.id === ALL_CATEGORY;
          return (
            <PressableScale
              key={category.id}
              style={styles.categoryItem}
              onPress={() => handleCategoryPress(category)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`Browse ${category.label}`}
            >
              <View style={[styles.categoryRing, selected && styles.categoryRingActive]}>
                <Image
                  source={{ uri: category.image || AVATAR_FALLBACK }}
                  style={styles.categoryImage}
                  contentFit="cover"
                />
              </View>
              <AppText style={[styles.categoryLabel, selected && styles.categoryLabelActive]} numberOfLines={1}>
                {category.label}
              </AppText>
            </PressableScale>
          );
        })}
      </ScrollView>

      <PressableScale
        style={styles.promo}
        onPress={openSearch}
        accessibilityRole="button"
        accessibilityLabel="Cooked today by chefs near you"
      >
        <ImageBackground source={{ uri: HERO_IMAGE }} style={styles.promoImage} imageStyle={styles.promoImageStyle}>
          <View style={styles.promoOverlay}>
            <AppText style={styles.promoTitle}>Cooked today by chefs near you</AppText>
          </View>
        </ImageBackground>
      </PressableScale>

      {showLoadingState ? (
        <View style={styles.loadingRails}>
          <SkeletonGrid count={2} />
        </View>
      ) : liveListings.length === 0 ? (
        <EmptyState
          title="No kitchens in range yet"
          message="Dishes from home cooks near you will appear here. Try another location or check back later."
          buttonTitle="Change location"
          onButtonPress={openLocation}
        />
      ) : (
        <>
          {closingSoon.length > 0 && (
            <>
              <SectionHeader title="Closing soon" onSeeAll={openSearch} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
                {closingSoon.map((listing) => (
                  <FoodCard key={listing.id} listing={listing} variant="wide" onPress={openListing} userLocation={userLocation} />
                ))}
              </ScrollView>
            </>
          )}

          {fewLeft.length > 0 && (
            <>
              <SectionHeader title="Few portions left" onSeeAll={openSearch} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
                {fewLeft.map((listing) => (
                  <FoodCard key={listing.id} listing={listing} variant="wide" onPress={openListing} userLocation={userLocation} />
                ))}
              </ScrollView>
            </>
          )}

          {topRated.length > 0 && (
            <>
              <SectionHeader title="Top rated near you" onSeeAll={openSearch} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
                {topRated.map((listing) => (
                  <FoodCard key={listing.id} listing={listing} variant="wide" onPress={openListing} userLocation={userLocation} />
                ))}
              </ScrollView>
            </>
          )}

          {routePoints.length > 0 && (
            <>
              <SectionHeader title="Along your route" onSeeAll={() => router.push('/route-settings' as never)} />
              {alongRoute.length === 0 ? (
                <AppText style={styles.emptyRailText}>No dishes on your route right now</AppText>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
                  {alongRoute.map((listing) => (
                    <FoodCard key={listing.id} listing={listing} variant="wide" onPress={openListing} userLocation={userLocation} />
                  ))}
                </ScrollView>
              )}
            </>
          )}
        </>
      )}

      {topChefs.length > 0 && (
        <>
          <SectionHeader title="Top chefs" onSeeAll={openSearch} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
            {topChefs.map((chef) => (
              <PressableScale
                key={chef.id}
                style={styles.chefCard}
                onPress={() => router.push(`/profile/${chef.id}` as never)}
                accessibilityRole="button"
                accessibilityLabel={`View chef ${chef.name}`}
              >
                <Image
                  source={{ uri: chef.profileImage || AVATAR_FALLBACK }}
                  style={styles.chefAvatar}
                  contentFit="cover"
                />
                <AppText style={styles.chefName} numberOfLines={1}>
                  {chef.name}
                </AppText>
                <AppText style={styles.chefCuisine} numberOfLines={1}>
                  {chef.cuisineTypes?.[0] || 'Home cook'}
                </AppText>
                {chef.reviewCount ? (
                  <View style={styles.chefRatingRow}>
                    <Star size={12} color={designTokens.colors.rating} fill={designTokens.colors.rating} />
                    <AppText style={styles.chefRating}>{(chef.rating ?? 0).toFixed(1)}</AppText>
                  </View>
                ) : (
                  <View style={styles.newTag}>
                    <AppText style={styles.newTagText}>New</AppText>
                  </View>
                )}
              </PressableScale>
            ))}
          </ScrollView>
        </>
      )}

      {liveListings.length > 0 && (
        <>
          <SectionHeader title="All kitchens" />
          {liveListings.map((listing) => (
            <View key={listing.id} style={styles.gridItem}>
              <FoodCard listing={listing} onPress={openListing} userLocation={userLocation} />
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: designTokens.spacing['4xl'],
  },
  loadingContent: {
    padding: designTokens.spacing.lg,
    paddingTop: designTokens.spacing['2xl'],
  },
  gap: {
    marginBottom: designTokens.spacing.lg,
  },
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: designTokens.spacing.lg,
    paddingTop: designTokens.spacing.lg,
    paddingBottom: designTokens.spacing.md,
    gap: designTokens.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
  },
  locationPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.xs,
    backgroundColor: colors.background,
    borderRadius: designTokens.radius.full,
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: designTokens.spacing.sm,
  },
  locationText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  bellButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
    backgroundColor: colors.background,
    borderRadius: designTokens.radius.full,
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.md,
  },
  searchPlaceholder: {
    fontSize: 14,
    color: colors.textLight,
  },
  createCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    margin: designTokens.spacing.lg,
    padding: designTokens.spacing.lg,
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  createIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    flex: 1,
  },
  createTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  createSubtitle: {
    fontSize: 13,
    color: colors.textLight,
    marginTop: 2,
  },
  categoryRail: {
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.lg,
    gap: designTokens.spacing.md,
  },
  categoryItem: {
    width: 72,
    alignItems: 'center',
    gap: designTokens.spacing.xs,
  },
  categoryRing: {
    padding: 3,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  categoryRingActive: {
    borderColor: colors.primary,
  },
  categoryImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.border,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textLight,
    textAlign: 'center',
  },
  categoryLabelActive: {
    color: colors.primary,
  },
  promo: {
    marginHorizontal: designTokens.spacing.lg,
    borderRadius: designTokens.radius.xl,
    overflow: 'hidden',
  },
  promoImage: {
    width: '100%',
    aspectRatio: 16 / 7,
    justifyContent: 'flex-end',
  },
  promoImageStyle: {
    borderRadius: designTokens.radius.xl,
  },
  promoOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: designTokens.spacing.lg,
    backgroundColor: designTokens.colors.overlayMedium,
  },
  promoTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.white,
  },
  loadingRails: {
    padding: designTokens.spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: designTokens.spacing.lg,
    marginTop: designTokens.spacing['2xl'],
    marginBottom: designTokens.spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  railContent: {
    paddingHorizontal: designTokens.spacing.lg,
    gap: designTokens.spacing.md,
  },
  emptyRailText: {
    fontSize: 14,
    color: colors.textLight,
    paddingHorizontal: designTokens.spacing.lg,
  },
  gridItem: {
    paddingHorizontal: designTokens.spacing.lg,
    marginBottom: designTokens.spacing.lg,
  },
  chefCard: {
    width: 120,
    alignItems: 'center',
    padding: designTokens.spacing.md,
    backgroundColor: colors.white,
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: designTokens.spacing.xs,
  },
  chefAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.border,
  },
  chefName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  chefCuisine: {
    fontSize: 12,
    color: colors.textLight,
  },
  chefRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chefRating: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  newTag: {
    paddingHorizontal: designTokens.spacing.sm,
    paddingVertical: 2,
    borderRadius: designTokens.radius.full,
    backgroundColor: designTokens.colors.primarySoft,
  },
  newTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
});
