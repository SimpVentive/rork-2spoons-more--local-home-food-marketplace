import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useCartBarInset } from '@/hooks/useCartBarInset';
import { PressableScale } from '@/components/ui/PressableScale';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Star, MapPin, X } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useFollowsStore } from '@/store/follows-store';
import { useListingsStore } from '@/store/listings-store';
import { useFavouritesStore, FavouriteSnapshot } from '@/store/favourites-store';
import { fetchUserProfilesByIds } from '@/lib/supabase';
import FoodCard from '@/components/FoodCard';
import EmptyState from '@/components/EmptyState';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';
import { User, FoodListing } from '@/types';

export default function FavouritesScreen() {
  const { user } = useAuthStore();
  const cartInset = useCartBarInset();
  const { getFollowedSellers } = useFollowsStore();
  const { listings, fetchListings } = useListingsStore();
  const favourites = useFavouritesStore((state) => state.favourites);
  const removeFavourite = useFavouritesStore((state) => state.remove);

  const [followedSellers, setFollowedSellers] = useState<User[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const router = useRouter();

  const { favouriteListings, unavailableFavourites } = useMemo(() => {
    const listingsById = new Map(listings.map((listing) => [listing.id, listing]));
    const live: FoodListing[] = [];
    const unavailable: FavouriteSnapshot[] = [];
    Object.values(favourites)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .forEach((snapshot) => {
        const listing = listingsById.get(snapshot.listingId);
        if (listing) live.push(listing);
        else unavailable.push(snapshot);
      });
    return { favouriteListings: live, unavailableFavourites: unavailable };
  }, [listings, favourites]);

  const hasFavourites = Object.keys(favourites).length > 0;

  useEffect(() => {
    if (user) {
      loadFollowedSellers();
    }
  }, [user]);

  const loadFollowedSellers = async () => {
    if (!user) return;

    try {
      const followedIds = getFollowedSellers(user.id);

      if (followedIds.length === 0) {
        setFollowedSellers([]);
        return;
      }

      const sellerProfiles = await fetchUserProfilesByIds(followedIds);

      const formattedSellers: User[] = sellerProfiles.map((seller: any) => ({
        id: seller.id,
        name: seller.name,
        email: seller.email,
        phone: seller.phone,
        address: seller.address,
        profileImage: seller.profile_image,
        experience: seller.experience,
        cuisineTypes: seller.cuisine_types || [],
        paymentMethods: seller.payment_methods || [],
        location: seller.location,
        isChef: seller.is_chef,
        allowProfileDisplay: seller.allow_profile_display,
        isVerified: seller.is_verified,
        rating: seller.rating,
        reviewCount: seller.review_count,
      }));

      setFollowedSellers(formattedSellers);
    } catch (error) {
      console.error('Error loading followed sellers:', error);
      setFollowedSellers([]);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadFollowedSellers(), fetchListings()]);
    setRefreshing(false);
  };

  const handleSellerPress = (sellerId: string) => {
    router.push(`/profile/${sellerId}` as any);
  };

  const handleListingPress = (listing: FoodListing) => {
    router.push(`/listing/${listing.id}` as any);
  };

  if (!user) {
    return (
      <EmptyState
        title="Not Logged In"
        message="Please log in to see your favourites"
        buttonTitle="Login"
        onButtonPress={() => router.replace('/(auth)/welcome' as any)}
      />
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={favouriteListings}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View style={styles.cardWrapper}>
          <FoodCard listing={item} onPress={handleListingPress} userLocation={user.location ?? null} />
        </View>
      )}
      ListHeaderComponent={
        <View>
          {followedSellers.length > 0 && (
            <>
              <AppText style={styles.sectionTitle}>Followed Sellers</AppText>
              <FlatList
                horizontal
                data={followedSellers}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <PressableScale
                    style={styles.sellerCard}
                    onPress={() => handleSellerPress(item.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${item.name}`}
                  >
                    <Image
                      source={{ uri: item.profileImage }}
                      style={styles.sellerImage}
                      contentFit="cover"
                    />
                    <AppText style={styles.sellerName} numberOfLines={1}>
                      {item.name}
                    </AppText>
                    <View style={styles.ratingContainer}>
                      <Star size={12} color={colors.primary} fill={colors.primary} />
                      <AppText style={styles.ratingText}>
                        {item.rating?.toFixed(1) || '0.0'}
                      </AppText>
                    </View>
                    <View style={styles.locationContainer}>
                      <MapPin size={10} color={colors.textLight} />
                      <AppText style={styles.locationText} numberOfLines={1}>
                        {item.address.split(',').pop()?.trim()}
                      </AppText>
                    </View>
                  </PressableScale>
                )}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sellersListContent}
              />
            </>
          )}

          <AppText style={styles.sectionTitle}>Favourites</AppText>
        </View>
      }
      ListEmptyComponent={
        hasFavourites ? null : (
          <AppText style={styles.emptyText}>
            Tap the heart on a dish to save it here
          </AppText>
        )
      }
      ListFooterComponent={
        unavailableFavourites.length > 0 ? (
          <View style={styles.unavailableSection}>
            <AppText style={styles.sectionTitle}>No longer available</AppText>
            {unavailableFavourites.map((snapshot) => (
              <View key={snapshot.listingId} style={styles.unavailableRow}>
                <View style={styles.unavailableThumb}>
                  <Image
                    source={{ uri: snapshot.image }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  <View style={styles.unavailableOverlay} />
                </View>
                <View style={styles.unavailableInfo}>
                  <AppText style={styles.unavailableName} numberOfLines={1}>
                    {snapshot.dishName}
                  </AppText>
                  <AppText style={styles.unavailableMeta} numberOfLines={1}>
                    {snapshot.sellerName} · ₹{snapshot.price}
                  </AppText>
                  <AppText style={styles.unavailableMeta}>No longer available</AppText>
                </View>
                <PressableScale
                  style={styles.removeButton}
                  onPress={() => removeFavourite(snapshot.listingId)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${snapshot.dishName} from favourites`}
                >
                  <X size={16} color={colors.textLight} />
                </PressableScale>
              </View>
            ))}
          </View>
        ) : null
      }
      contentContainerStyle={[styles.listContent, { paddingBottom: 32 + cartInset }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 16,
    marginTop: 8,
  },
  sellersListContent: {
    paddingBottom: 16,
  },
  sellerCard: {
    width: 100,
    marginRight: 12,
    alignItems: 'center',
  },
  sellerImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.border,
    marginBottom: 8,
  },
  sellerName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  ratingText: {
    fontSize: 12,
    color: colors.text,
    marginLeft: 4,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 10,
    color: colors.textLight,
    marginLeft: 2,
  },
  cardWrapper: {
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textLight,
    textAlign: 'center',
    marginVertical: 24,
  },
  unavailableSection: {
    marginTop: 8,
  },
  unavailableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    marginBottom: 12,
    gap: 12,
  },
  unavailableThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
  unavailableOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: designTokens.colors.overlayGrey,
  },
  unavailableInfo: {
    flex: 1,
    gap: 2,
  },
  unavailableName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textLight,
  },
  unavailableMeta: {
    fontSize: 12,
    color: designTokens.colors.textMuted,
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: designTokens.colors.surfaceMuted,
  },
});
