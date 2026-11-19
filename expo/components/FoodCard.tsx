import React, { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { BadgeCheck, Heart, Minus, Plus, Star } from 'lucide-react-native';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';
import { FoodListing } from '@/types';
import { useFavouritesStore } from '@/store/favourites-store';
import { useCartStore } from '@/store/cart-store';
import { useAuthStore } from '@/store/auth-store';
import { useToast } from '@/hooks/useToast';
import { calculateDistance } from '@/utils/helpers';
import { generatePlaceholder, optimizeImageUrl } from '@/utils/imageOptimization';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { NewCartSheet } from '@/components/cart/NewCartSheet';
import ImagePlaceholder from './ImagePlaceholder';

export type FoodCardVariant = 'default' | 'compact' | 'wide';

interface FoodCardProps {
  listing: FoodListing;
  onPress: (listing: FoodListing) => void;
  variant?: FoodCardVariant;
  isExpired?: boolean;
  isSoldOut?: boolean;
  userLocation?: { latitude: number; longitude: number } | null;
}

const LOW_STOCK_THRESHOLD = 5;
const CLOSING_SOON_MS = 3 * 60 * 60 * 1000;
const WIDE_WIDTH = 260;
const COMPACT_THUMB = 96;

function getClosingLabel(availableUntil: string): string | null {
  const diffMs = new Date(availableUntil).getTime() - Date.now();
  if (diffMs <= 0 || diffMs > CLOSING_SOON_MS) return null;
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours >= 1) return `Closes in ${hours}h`;
  const minutes = Math.max(1, Math.floor(diffMs / (60 * 1000)));
  return `Closes in ${minutes}m`;
}

function getStockLabel(remaining: number): string | null {
  if (remaining > 0 && remaining <= LOW_STOCK_THRESHOLD) return `${remaining} left`;
  return null;
}

function VegMark({ isVegetarian }: { isVegetarian: boolean }) {
  const tone = isVegetarian ? colors.vegetarian : colors.nonVegetarian;
  return (
    <View style={[styles.vegBox, { borderColor: tone }]}>
      <View style={[styles.vegDot, { backgroundColor: tone }]} />
    </View>
  );
}

export const FoodCard: React.FC<FoodCardProps> = ({
  listing,
  onPress,
  variant = 'default',
  isExpired = false,
  isSoldOut = false,
  userLocation,
}) => {
  const [imageError, setImageError] = useState(false);
  const [chefConflict, setChefConflict] = useState(false);
  const favourite = useFavouritesStore((state) => !!state.favourites[listing.id]);
  const toggleFavouriteInStore = useFavouritesStore((state) => state.toggle);
  const cartQty = useCartStore((state) => state.items.find((item) => item.listingId === listing.id)?.qty ?? 0);
  const cartChefName = useCartStore((state) => state.items[0]?.snapshot.sellerName ?? '');
  const addToCart = useCartStore((state) => state.addItem);
  const setCartQty = useCartStore((state) => state.setQty);
  const replaceCart = useCartStore((state) => state.replaceCart);
  const user = useAuthStore((state) => state.user);
  const toast = useToast();
  const heartScale = useRef(new Animated.Value(1)).current;

  const expired = isExpired || new Date(listing.availableUntil).getTime() < Date.now();
  const soldOut = isSoldOut || listing.remainingQuantity <= 0;
  const unavailable = expired || soldOut;
  const unavailableLabel = expired ? 'Expired' : 'Sold out';

  const handleAdd = () => {
    if (!user) {
      toast.show('Log in to add dishes to your cart', 'error');
      return;
    }
    const result = addToCart(listing, 1);
    if (result === 'added') {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show(`Added ${listing.dishName} to cart`, 'success');
    } else if (result === 'max-reached') {
      toast.show(`Only ${listing.remainingQuantity} portions available`, 'error');
    } else {
      setChefConflict(true);
    }
  };

  const handleIncrement = () => {
    if (cartQty >= listing.remainingQuantity) {
      toast.show(`Only ${listing.remainingQuantity} portions available`, 'error');
      return;
    }
    setCartQty(listing.id, cartQty + 1, listing.remainingQuantity);
  };

  const handleDecrement = () => setCartQty(listing.id, cartQty - 1, listing.remainingQuantity);

  const hasListingLocation = listing.location.latitude !== 0 || listing.location.longitude !== 0;
  const hasUserLocation =
    !!userLocation && (userLocation.latitude !== 0 || userLocation.longitude !== 0);
  const distanceKm =
    hasUserLocation && hasListingLocation
      ? calculateDistance(
          userLocation!.latitude,
          userLocation!.longitude,
          listing.location.latitude,
          listing.location.longitude
        )
      : null;

  const rating = listing.rating ?? listing.sellerRating;
  const pillLabel = unavailable
    ? null
    : getClosingLabel(listing.availableUntil) ?? getStockLabel(listing.remainingQuantity);

  const toggleFavourite = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    toggleFavouriteInStore(listing);
    Animated.sequence([
      Animated.timing(heartScale, { toValue: 1.25, duration: 120, useNativeDriver: true }),
      Animated.spring(heartScale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  };

  const imageUri = optimizeImageUrl({
    uri: listing.image,
    width: variant === 'compact' ? COMPACT_THUMB : 400,
    height: 300,
    quality: 85,
    format: 'webp',
  });

  const metaParts: string[] = [];
  if (rating) metaParts.push(rating.toFixed(1));
  if (listing.reviewCount) metaParts.push(`(${listing.reviewCount})`);
  if (distanceKm !== null) metaParts.push(`${distanceKm.toFixed(1)} km · Pickup`);

  const accessibilityHint = [
    `Price ₹${listing.price}`,
    listing.isVegetarian ? 'Vegetarian' : 'Non-vegetarian',
    rating ? `Rated ${rating.toFixed(1)}` : null,
    unavailable ? unavailableLabel : pillLabel,
  ]
    .filter(Boolean)
    .join(', ');

  const imageBlock = (
    <View style={variant === 'compact' ? styles.compactThumb : styles.imageWrap}>
      {!imageError ? (
        <Image
          source={{ uri: imageUri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          placeholder={generatePlaceholder(400, 300)}
          transition={150}
          cachePolicy="memory-disk"
          onError={() => setImageError(true)}
        />
      ) : (
        <ImagePlaceholder height={variant === 'compact' ? COMPACT_THUMB : 160} />
      )}

      {unavailable && (
        <View style={styles.unavailableOverlay}>
          <View style={styles.unavailablePill}>
            <AppText style={styles.unavailableText}>{unavailableLabel}</AppText>
          </View>
        </View>
      )}

      {variant !== 'compact' && pillLabel && (
        <View style={styles.stockPill}>
          <AppText style={styles.stockPillText}>{pillLabel}</AppText>
        </View>
      )}

      {variant !== 'compact' && (
        <Pressable
          onPress={toggleFavourite}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            favourite ? `Remove ${listing.dishName} from favourites` : `Save ${listing.dishName} to favourites`
          }
          style={styles.heartButton}
        >
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Heart
              size={18}
              color={favourite ? colors.error : colors.text}
              fill={favourite ? colors.error : 'transparent'}
            />
          </Animated.View>
        </Pressable>
      )}

      {!unavailable && (
        <View style={[styles.cartControl, variant === 'compact' && styles.cartControlCompact]}>
          {cartQty > 0 ? (
            <View style={[styles.stepper, variant === 'compact' && styles.stepperCompact]}>
              <PressableScale
                style={[styles.stepperButton, variant === 'compact' && styles.stepperButtonCompact]}
                onPress={handleDecrement}
                accessibilityRole="button"
                accessibilityLabel={`Remove one ${listing.dishName}`}
              >
                <Minus size={variant === 'compact' ? 12 : 14} color={colors.text} />
              </PressableScale>
              <AppText style={styles.stepperQty}>{cartQty}</AppText>
              <PressableScale
                style={[styles.stepperButton, variant === 'compact' && styles.stepperButtonCompact]}
                onPress={handleIncrement}
                disabled={cartQty >= listing.remainingQuantity}
                accessibilityRole="button"
                accessibilityLabel={`Add one more ${listing.dishName}`}
              >
                <Plus size={variant === 'compact' ? 12 : 14} color={colors.primary} />
              </PressableScale>
            </View>
          ) : (
            <PressableScale
              style={[styles.addButton, variant === 'compact' && styles.addButtonCompact]}
              onPress={handleAdd}
              accessibilityRole="button"
              accessibilityLabel={`Add ${listing.dishName} to cart`}
            >
              <Plus size={variant === 'compact' ? 16 : 20} color={colors.white} />
            </PressableScale>
          )}
        </View>
      )}

      <NewCartSheet
        visible={chefConflict}
        currentChefName={cartChefName}
        newChefName={listing.sellerName}
        onReplace={() => {
          replaceCart(listing, 1);
          setChefConflict(false);
          toast.show(`Started a new cart with ${listing.dishName}`, 'success');
        }}
        onKeep={() => setChefConflict(false)}
      />
    </View>
  );

  const nameRow = (
    <View style={styles.nameRow}>
      <VegMark isVegetarian={listing.isVegetarian} />
      <AppText style={styles.title} numberOfLines={1}>
        {listing.dishName}
      </AppText>
    </View>
  );

  const chefRow = (
    <View style={styles.chefRow}>
      {listing.sellerImage ? (
        <Image
          source={{
            uri: optimizeImageUrl({
              uri: listing.sellerImage,
              width: 40,
              height: 40,
              quality: 90,
              format: 'webp',
            }),
          }}
          style={styles.chefAvatar}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={styles.chefAvatar} />
      )}
      <AppText style={styles.chefName} numberOfLines={1}>
        {listing.sellerName}
      </AppText>
      {listing.sellerVerified && (
        <View style={styles.verifiedRow} accessible accessibilityLabel="FSSAI verified">
          <BadgeCheck size={14} color={colors.success} />
          <AppText style={styles.verifiedText} numberOfLines={1}>
            FSSAI verified
          </AppText>
        </View>
      )}
    </View>
  );

  const metaRow =
    metaParts.length > 0 ? (
      <View style={styles.metaRow}>
        {rating ? (
          <Star size={12} color={designTokens.colors.rating} fill={designTokens.colors.rating} />
        ) : null}
        <AppText style={styles.meta} numberOfLines={1}>
          {metaParts.join('  ·  ')}
        </AppText>
      </View>
    ) : null;

  if (variant === 'compact') {
    return (
      <PressableScale
        style={[styles.compactContainer, unavailable && styles.unavailableCard]}
        onPress={() => onPress(listing)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${listing.dishName} by ${listing.sellerName}`}
        accessibilityHint={accessibilityHint}
      >
        {imageBlock}
        <View style={styles.compactContent}>
          {nameRow}
          <AppText style={styles.price}>₹{listing.price}</AppText>
          {metaRow}
          {chefRow}
        </View>
      </PressableScale>
    );
  }

  return (
    <PressableScale
      style={[
        styles.container,
        variant === 'wide' && styles.wideContainer,
        unavailable && styles.unavailableCard,
      ]}
      onPress={() => onPress(listing)}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${listing.dishName} by ${listing.sellerName}`}
      accessibilityHint={accessibilityHint}
    >
      {imageBlock}
      <View style={styles.content}>
        <View style={styles.headerRow}>
          {nameRow}
          <AppText style={styles.price}>₹{listing.price}</AppText>
        </View>
        {metaRow}
        {chefRow}
      </View>
    </PressableScale>
  );
};

export default FoodCard;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  wideContainer: {
    width: WIDE_WIDTH,
  },
  unavailableCard: {
    opacity: 0.95,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.border,
  },
  unavailableOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: designTokens.colors.overlayGrey,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unavailablePill: {
    backgroundColor: designTokens.colors.overlayDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  unavailableText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  stockPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: colors.warning,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stockPillText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  heartButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...designTokens.shadows.sm,
  },
  cartControl: {
    position: 'absolute',
    bottom: 10,
    right: 10,
  },
  cartControlCompact: {
    bottom: 4,
    right: 4,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...designTokens.shadows.sm,
  },
  addButtonCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.white,
    paddingHorizontal: 2,
    ...designTokens.shadows.sm,
  },
  stepperCompact: {
    height: 28,
    borderRadius: 14,
  },
  stepperButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonCompact: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  stepperQty: {
    minWidth: 18,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  content: {
    padding: 12,
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  vegBox: {
    width: 14,
    height: 14,
    borderWidth: 1.5,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  vegDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  title: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  meta: {
    fontSize: 12,
    color: colors.textLight,
    flexShrink: 1,
  },
  chefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chefAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.border,
  },
  chefName: {
    flexShrink: 1,
    fontSize: 12,
    color: colors.textLight,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.success,
  },
  compactContainer: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    gap: 12,
  },
  compactThumb: {
    width: COMPACT_THUMB,
    height: COMPACT_THUMB,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
  compactContent: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
});
