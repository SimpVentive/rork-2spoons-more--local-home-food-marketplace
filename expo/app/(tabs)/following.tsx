import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Star, MapPin } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useFollowsStore } from '@/store/follows-store';
import { useListingsStore } from '@/store/listings-store';
import { fetchUserProfilesByIds } from '@/lib/supabase';
import FoodCard from '@/components/FoodCard';
import EmptyState from '@/components/EmptyState';
import colors from '@/constants/colors';
import { typography } from '@/constants/typography';
import { spacing } from '@/constants/spacing';
import { User, FoodListing } from '@/types';

export default function FollowingScreen() {
  const { user } = useAuthStore();
  const { getFollowedSellers } = useFollowsStore();
  const { listings } = useListingsStore();
  
  const [followedSellers, setFollowedSellers] = useState<User[]>([]);
  const [followedListings, setFollowedListings] = useState<FoodListing[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  
  const router = useRouter();
  
  useEffect(() => {
    if (user) {
      loadFollowedContent();
    }
  }, [user]);
  
  const loadFollowedContent = async () => {
    if (!user) return;

    try {
      // Get IDs of followed sellers
      const followedIds = getFollowedSellers(user.id);

      if (followedIds.length === 0) {
        setFollowedSellers([]);
        setFollowedListings([]);
        return;
      }

      // Fetch seller profiles from Supabase
      const sellerProfiles = await fetchUserProfilesByIds(followedIds);

      // Convert database format to User format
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

      // Get listings from followed sellers
      const sellerListings = listings.filter((listing) =>
        followedIds.includes(listing.sellerId)
      );
      setFollowedListings(sellerListings);
    } catch (error) {
      console.error('Error loading followed content:', error);
      setFollowedSellers([]);
      setFollowedListings([]);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFollowedContent();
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
        message="Please log in to view followed sellers"
        buttonTitle="Login"
        onButtonPress={() => router.replace('/(auth)/welcome' as any)}
      />
    );
  }
  
  if (followedSellers.length === 0) {
    return (
      <EmptyState
        title="No Followed Sellers"
        message="You haven't followed any sellers yet"
        image="https://images.unsplash.com/photo-1594708053019-5c77bf8a8ee5"
        buttonTitle="Explore Sellers"
        onButtonPress={() => router.push('/(tabs)/home' as any)}
      />
    );
  }
  
  return (
    <FlatList
      style={styles.container}
      data={followedListings}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View style={styles.cardWrapper}>
          <FoodCard listing={item} onPress={handleListingPress} userLocation={user?.location ?? null} />
        </View>
      )}
      ListHeaderComponent={
        <View>
          <AppText style={styles.sectionTitle}>Followed Sellers</AppText>
          <FlatList
            horizontal
            data={followedSellers}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={styles.sellerCard}
                onPress={() => handleSellerPress(item.id)}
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
              </TouchableOpacity>
            )}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sellersListContent}
          />
          
          <AppText style={styles.sectionTitle}>Recent Listings</AppText>
          {followedListings.length === 0 && (
            <AppText style={styles.emptyText}>
              No recent listings from followed sellers
            </AppText>
          )}
        </View>
      }
      contentContainerStyle={styles.listContent}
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
});