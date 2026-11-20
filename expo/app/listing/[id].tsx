import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, Platform } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, ChevronDown, ChevronUp, Clock, Heart, MapPin, Minus, Package, Plus, Share2, Star } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { SkeletonLoader } from '@/components/SkeletonLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import { NewCartSheet } from '@/components/cart/NewCartSheet';
import { useToast } from '@/hooks/useToast';
import { useListingsStore } from '@/store/listings-store';
import { useReviewsStore } from '@/store/reviews-store';
import { useAuthStore } from '@/store/auth-store';
import { useFollowsStore } from '@/store/follows-store';
import { useFavouritesStore } from '@/store/favourites-store';
import { useCartStore } from '@/store/cart-store';
import { FoodListing } from '@/types';
import RatingStars from '@/components/RatingStars';
import FollowButton from '@/components/FollowButton';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

const CLOSING_SOON_MS = 3 * 60 * 60 * 1000;
const LOW_STOCK_MAX = 5;

function formatClosesIn(availableUntil: string): string | null {
  const diffMs = new Date(availableUntil).getTime() - Date.now();
  if (diffMs <= 0 || diffMs > CLOSING_SOON_MS) return null;
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours >= 1) return `Closes in ${hours}h`;
  return `Closes in ${Math.max(1, Math.floor(diffMs / (60 * 1000)))}m`;
}

function VegMark({ isVegetarian }: { isVegetarian: boolean }) {
  const tone = isVegetarian ? colors.vegetarian : colors.nonVegetarian;
  return (
    <View style={[styles.vegBox, { borderColor: tone }]}>
      <View style={[styles.vegDot, { backgroundColor: tone }]} />
    </View>
  );
}

export default function ListingDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getListingById, listings, fetchListings, isLoading: listingsLoading } = useListingsStore();
  const toast = useToast();
  const { fetchSellerReviews } = useReviewsStore();
  const { user } = useAuthStore();
  const { isFollowing, followSeller, unfollowSeller, isLoading: followLoading } = useFollowsStore();
  const cartItems = useCartStore((state) => state.items);
  const addToCart = useCartStore((state) => state.addItem);
  const replaceCart = useCartStore((state) => state.replaceCart);
  const isFavorite = useFavouritesStore((state) => !!state.favourites[id]);
  const toggleFavourite = useFavouritesStore((state) => state.toggle);
  const router = useRouter();

  const [listing, setListing] = useState(getListingById(id));
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [sellerReviews, setSellerReviews] = useState<any[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [conflictListing, setConflictListing] = useState<{ listing: FoodListing; qty: number } | null>(null);

  useEffect(() => {
    if (listing) return;
    const found = getListingById(id);
    if (found) {
      setListing(found);
      return;
    }
    fetchListings().finally(() => setLoadAttempted(true));
  }, [id]);

  useEffect(() => {
    if (listing) return;
    const found = getListingById(id);
    if (found) setListing(found);
  }, [listings]);

  useEffect(() => {
    if (!listing) return;
    fetchSellerReviews(listing.sellerId)
      .then((reviews) => setSellerReviews(reviews || []))
      .catch((error) => console.error('Error loading seller reviews:', error));
  }, [listing?.id]);

  if (!listing) {
    if (!loadAttempted || listingsLoading) {
      return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.skeletonContent}>
          <SkeletonLoader height={320} borderRadius={0} />
          <View style={styles.skeletonBody}>
            <SkeletonLoader width="70%" height={24} style={styles.skeletonGap} />
            <SkeletonLoader width="45%" height={16} style={styles.skeletonGap} />
            <SkeletonLoader height={88} borderRadius={designTokens.radius.lg} />
          </View>
        </ScrollView>
      );
    }
    return (
      <View style={styles.screen}>
        <AppText style={styles.notFound}>Listing not found</AppText>
      </View>
    );
  }

  const isOwnListing = user?.id === listing.sellerId;
  const expired = new Date(listing.availableUntil).getTime() < Date.now();
  const soldOut = listing.remainingQuantity <= 0;
  const unavailable = expired || soldOut;
  const maxQty = Math.max(0, listing.remainingQuantity);
  const selectedQty = Math.min(quantity, maxQty);
  const inCartQty = cartItems.find((item) => item.listingId === listing.id)?.qty ?? 0;
  const closesIn = expired ? null : formatClosesIn(listing.availableUntil);
  const stockLeft =
    !soldOut && listing.remainingQuantity <= LOW_STOCK_MAX ? `${listing.remainingQuantity} left` : null;
  const isUserFollowing = !!user && isFollowing(user.id, listing.sellerId);

  const handleFavoriteToggle = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    toggleFavourite(listing);
  };

  const handleShare = async () => {
    try {
      const { Share } = require('react-native');
      await Share.share({
        message: `Check out ${listing.dishName} on 2Spoons More! 🍳 Only ₹${listing.price} - homemade with love.`,
        title: listing.dishName,
      });
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  const handleFollowToggle = async () => {
    if (!user) return;
    try {
      if (isUserFollowing) {
        await unfollowSeller(user.id, listing.sellerId);
      } else {
        await followSeller(user.id, listing.sellerId);
      }
    } catch (error) {
      console.error('Error toggling follow status:', error);
      toast.show('Could not update follow. Please try again.', 'error');
    }
  };

  const openChef = () => router.push(`/profile/${listing.sellerId}` as never);

  const handleAddToCart = () => {
    if (!user) {
      Alert.alert('Login Required', 'Please log in to add dishes to your cart', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => router.push('/(auth)' as never) },
      ]);
      return;
    }
    if (expired) {
      toast.show('This listing is no longer available', 'error');
      return;
    }
    if (soldOut) {
      toast.show('This item is sold out', 'error');
      return;
    }

    const result = addToCart(listing, selectedQty);
    if (result === 'added') {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show(`Added ${selectedQty} to cart`, 'success');
      setQuantity(1);
    } else if (result === 'max-reached') {
      toast.show(`Only ${listing.remainingQuantity} portions available`, 'error');
    } else {
      setConflictListing({ listing, qty: selectedQty });
    }
  };

  const confirmReplaceCart = () => {
    if (!conflictListing) return;
    replaceCart(conflictListing.listing, conflictListing.qty);
    toast.show(`Started a new cart with ${conflictListing.listing.dishName}`, 'success');
    setConflictListing(null);
    setQuantity(1);
  };

  const currentChefName = cartItems[0]?.snapshot.sellerName ?? 'your current chef';

  const buttonLabel = expired ? 'Expired' : soldOut ? 'Sold out' : `Add to cart · ₹${listing.price * selectedQty}`;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={{ uri: listing.image }} style={StyleSheet.absoluteFill} contentFit="cover" />
          {unavailable && (
            <View style={styles.heroOverlay}>
              <View style={styles.heroPill}>
                <AppText style={styles.heroPillText}>{expired ? 'Expired' : 'Sold out'}</AppText>
              </View>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <VegMark isVegetarian={listing.isVegetarian} />
            <AppText style={styles.title}>{listing.dishName}</AppText>
          </View>

          <View style={styles.metaRow}>
            <AppText style={styles.price}>₹{listing.price}</AppText>
            <View style={styles.ratingRow}>
              <Star size={14} color={designTokens.colors.rating} fill={designTokens.colors.rating} />
              <AppText style={styles.ratingText}>
                {(listing.sellerRating ?? 0).toFixed(1)} ({sellerReviews.length})
              </AppText>
            </View>
          </View>

          {(stockLeft || closesIn) && (
            <View style={styles.badgeRow}>
              {stockLeft && (
                <View style={styles.badge}>
                  <AppText style={styles.badgeText}>{stockLeft}</AppText>
                </View>
              )}
              {closesIn && (
                <View style={styles.badge}>
                  <Clock size={12} color={designTokens.colors.warning} />
                  <AppText style={styles.badgeText}>{closesIn}</AppText>
                </View>
              )}
            </View>
          )}

          <PressableScale
            style={styles.chefRow}
            onPress={openChef}
            accessibilityRole="button"
            accessibilityLabel={`View chef ${listing.sellerName}`}
          >
            <Image source={{ uri: listing.sellerImage }} style={styles.chefAvatar} contentFit="cover" />
            <View style={styles.chefInfo}>
              <AppText style={styles.chefName}>{listing.sellerName}</AppText>
              <AppText style={styles.chefMeta}>{listing.cuisineType} · Home chef</AppText>
            </View>
            {!isOwnListing && user && (
              <FollowButton
                isFollowing={isUserFollowing}
                onToggleFollow={handleFollowToggle}
                isLoading={followLoading}
                size="small"
              />
            )}
          </PressableScale>

          {!!listing.description && (
            <AppText style={styles.description}>{listing.description}</AppText>
          )}

          <PressableScale
            style={styles.detailsToggle}
            onPress={() => setDetailsOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: detailsOpen }}
          >
            <AppText style={styles.sectionTitle}>Details</AppText>
            {detailsOpen ? (
              <ChevronUp size={18} color={colors.textLight} />
            ) : (
              <ChevronDown size={18} color={colors.textLight} />
            )}
          </PressableScale>
          {detailsOpen && (
            <View style={styles.detailsList}>
              <DetailRow icon={<Package size={16} color={colors.textLight} />} text={`${listing.availableQuantity} portions · serves ${listing.servings}`} />
              <DetailRow icon={<Package size={16} color={colors.textLight} />} text={listing.packaging} />
              <DetailRow icon={<Clock size={16} color={colors.textLight} />} text={`Available until ${new Date(listing.availableUntil).toLocaleString()}`} />
              <DetailRow icon={<MapPin size={16} color={colors.textLight} />} text={listing.address || 'Location not specified'} />
            </View>
          )}

          {sellerReviews.length > 0 && (
            <View style={styles.reviews}>
              <AppText style={styles.sectionTitle}>Reviews</AppText>
              {sellerReviews.slice(0, 2).map((review) => (
                <View key={review.id} style={styles.reviewItem}>
                  <View style={styles.reviewHeader}>
                    <AppText style={styles.reviewerName}>{review.buyerName}</AppText>
                    <RatingStars rating={review.rating} size={12} readonly />
                  </View>
                  <AppText style={styles.reviewComment}>{review.comment}</AppText>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.topBar, { top: insets.top + designTokens.spacing.sm }]} pointerEvents="box-none">
        <PressableScale style={styles.floatButton} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
          <ArrowLeft size={20} color={colors.text} />
        </PressableScale>
        <View style={styles.topRight}>
          <PressableScale
            style={styles.floatButton}
            onPress={handleFavoriteToggle}
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          >
            <Heart size={20} color={isFavorite ? colors.error : colors.text} fill={isFavorite ? colors.error : 'transparent'} />
          </PressableScale>
          <PressableScale style={styles.floatButton} onPress={handleShare} accessibilityRole="button" accessibilityLabel="Share dish">
            <Share2 size={20} color={colors.text} />
          </PressableScale>
        </View>
      </View>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + designTokens.spacing.md }]}>
        {isOwnListing ? (
          <PressableScale
            style={[styles.addButton, styles.addButtonFull]}
            onPress={() => router.push(`/create-listing?id=${listing.id}` as never)}
            accessibilityRole="button"
          >
            <AppText style={styles.addButtonText}>Edit listing</AppText>
          </PressableScale>
        ) : (
          <>
            <View style={styles.stepper}>
              <PressableScale
                style={styles.stepperButton}
                onPress={() => setQuantity(Math.max(1, selectedQty - 1))}
                disabled={unavailable || selectedQty <= 1}
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity"
              >
                <Minus size={16} color={colors.text} />
              </PressableScale>
              <AppText style={styles.stepperValue}>{selectedQty}</AppText>
              <PressableScale
                style={styles.stepperButton}
                onPress={() => setQuantity(Math.min(maxQty, selectedQty + 1))}
                disabled={unavailable || selectedQty >= maxQty}
                accessibilityRole="button"
                accessibilityLabel="Increase quantity"
              >
                <Plus size={16} color={colors.text} />
              </PressableScale>
            </View>
            <PressableScale
              style={[styles.addButton, unavailable && styles.addButtonDisabled]}
              onPress={handleAddToCart}
              disabled={unavailable}
              accessibilityRole="button"
              accessibilityLabel={buttonLabel}
            >
              <AppText style={styles.addButtonText}>{buttonLabel}</AppText>
              {inCartQty > 0 && <AppText style={styles.inCart}>{inCartQty} in cart</AppText>}
            </PressableScale>
          </>
        )}
      </View>

      <NewCartSheet
        visible={conflictListing !== null}
        currentChefName={currentChefName}
        newChefName={conflictListing?.listing.sellerName ?? ''}
        onReplace={confirmReplaceCart}
        onKeep={() => setConflictListing(null)}
      />
    </View>
  );
}

function DetailRow({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View style={styles.detailRow}>
      {icon}
      <AppText style={styles.detailText}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  notFound: {
    padding: designTokens.spacing.lg,
    color: colors.textLight,
  },
  skeletonContent: {
    paddingBottom: designTokens.spacing['2xl'],
  },
  skeletonBody: {
    padding: designTokens.spacing.lg,
    gap: designTokens.spacing.md,
  },
  skeletonGap: {
    marginBottom: designTokens.spacing.md,
  },
  content: {
    paddingBottom: 120,
  },
  hero: {
    width: '100%',
    height: 320,
    backgroundColor: colors.border,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: designTokens.colors.overlayStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPill: {
    backgroundColor: designTokens.colors.overlayDark,
    paddingHorizontal: designTokens.spacing.lg,
    paddingVertical: designTokens.spacing.sm,
    borderRadius: designTokens.radius.full,
  },
  heroPillText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    padding: designTokens.spacing.lg,
    gap: designTokens.spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },
  vegBox: {
    width: 16,
    height: 16,
    borderWidth: 1.5,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: designTokens.spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: designTokens.colors.warningSoft,
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: designTokens.spacing.xs,
    borderRadius: designTokens.radius.full,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: designTokens.colors.warning,
  },
  chefRow: {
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
  chefName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  chefMeta: {
    fontSize: 12,
    color: colors.textLight,
    marginTop: 2,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: designTokens.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  detailsList: {
    gap: designTokens.spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
  },
  detailText: {
    flex: 1,
    fontSize: 14,
    color: colors.textLight,
  },
  reviews: {
    gap: designTokens.spacing.md,
    marginTop: designTokens.spacing.sm,
  },
  reviewItem: {
    gap: designTokens.spacing.xs,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  reviewComment: {
    fontSize: 14,
    color: colors.textLight,
  },
  topBar: {
    position: 'absolute',
    left: designTokens.spacing.lg,
    right: designTokens.spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topRight: {
    flexDirection: 'row',
    gap: designTokens.spacing.sm,
  },
  floatButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...designTokens.shadows.sm,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    paddingHorizontal: designTokens.spacing.lg,
    paddingTop: designTokens.spacing.md,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  stepperButton: {
    width: 40,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  addButton: {
    flex: 1,
    height: 48,
    borderRadius: designTokens.radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: designTokens.spacing.sm,
  },
  addButtonFull: {
    flex: 1,
  },
  addButtonDisabled: {
    backgroundColor: designTokens.colors.textMuted,
  },
  addButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  inCart: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
});
