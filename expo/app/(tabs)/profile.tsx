import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Alert,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  LogOut,
  Settings,
  Star,
  MapPin,
  CreditCard,
  ChefHat,
  BarChart3,
  ShoppingBag,
  Users,
  Edit,
  PlusCircle,
  Shield,
  RefreshCw,
  AlertTriangle,
  Clock,
} from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useListingsStore } from '@/store/listings-store';
import { useReviewsStore } from '@/store/reviews-store';
import { useOrdersStore } from '@/store/orders-store';
import { useFollowsStore } from '@/store/follows-store';
import Button from '@/components/Button';
import EmptyState from '@/components/EmptyState';
import colors from '@/constants/colors';
import { typography } from '@/constants/typography';
import { spacing } from '@/constants/spacing';
import { FoodListing } from '@/types';
import SubscriptionModal from '@/components/SubscriptionModal';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, switchRole, checkPostingEligibility } = useAuthStore();
  const { getSellerListings, fetchListings } = useListingsStore();
  const { reviews, fetchSellerReviews } = useReviewsStore();
  const { getBuyerOrders, getSellerOrders } = useOrdersStore();
  const { getFollowerCount } = useFollowsStore();
  
  const [refreshing, setRefreshing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [userListings, setUserListings] = useState<FoodListing[]>([]);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  
  const router = useRouter();
  
  useEffect(() => {
    fetchListings();
    if (user) {
      fetchSellerReviews(user.id);
      setFollowerCount(getFollowerCount(user.id));
      loadUserListings();
    }
  }, [user]);
  
  const loadUserListings = () => {
    if (user && getSellerListings) {
      const listings = getSellerListings(user.id);
      setUserListings(listings);
    }
  };
  
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchListings();
    if (user) {
      await fetchSellerReviews(user.id);
      setFollowerCount(getFollowerCount(user.id));
      loadUserListings();
    }
    setRefreshing(false);
  };
  
  const handleLogout = () => {
    logout();
    router.replace('/thank-you' as any);
  };
  
  const handleViewAnalytics = () => {
    router.push('/analytics' as any);
  };
  
  const handleEditProfile = () => {
    router.push('/edit-profile' as any);
  };

  const handleCreateListing = () => {
    if (user?.isChef) {
      // Check if seller is verified
      if (user.fssaiStatus !== 'approved') {
        Alert.alert(
          'Seller Verification Required',
          user.fssaiStatus === 'rejected'
            ? 'Your FSSAI verification was rejected. Please complete your profile to re-upload.'
            : 'Your seller account is pending verification. Admin will review your FSSAI certificate shortly.',
          [
            { text: 'Dismiss', style: 'cancel' },
          ]
        );
        return;
      }

      // Check if user is eligible to post
      const eligibility = checkPostingEligibility();
      if (!eligibility.eligible) {
        // Show subscription modal if not eligible
        Alert.alert(
          'Subscription Required',
          eligibility.message,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Subscribe', onPress: () => setShowSubscriptionModal(true) }
          ]
        );
        return;
      }
    }
    router.push('/create-listing' as any);
  };

  const handleAdminDashboard = () => {
    router.push('/(admin)' as any);
  };

  const handleSwitchRole = async () => {
    try {
      await switchRole();
    } catch (error) {
      Alert.alert('Error', 'Failed to switch role. Please try again.');
    }
  };

  const handleSubscribe = () => {
    setShowSubscriptionModal(true);
  };
  
  const userReviews = user ? reviews.filter(review => review.sellerId === user.id) : [];
  const buyerOrders = user ? getBuyerOrders(user.id) : [];
  const sellerOrders = user ? getSellerOrders(user.id) : [];
  
  if (!user) {
    return (
      <EmptyState
        title="Not Logged In"
        message="Please log in to view your profile"
        buttonTitle="Login"
        onButtonPress={() => router.replace('/(auth)/welcome' as any)}
      />
    );
  }

  const getListingCardStyle = () => {
    if (Platform.OS === 'web') {
      return {
        ...styles.listingCard,
        width: '100%' as const,
        marginRight: 0,
        marginBottom: 12
      };
    }
    return styles.listingCard;
  };

  const getAddListingCardStyle = () => {
    if (Platform.OS === 'web') {
      return {
        ...styles.addListingCard,
        width: '100%' as const,
        height: 100
      };
    }
    return styles.addListingCard;
  };

  const getVerificationStatus = () => {
    if (!user.isChef) return null;

    if (user.fssaiStatus === 'approved') {
      return (
        <View style={[styles.subscriptionContainer, styles.verificationApproved]}>
          <View style={styles.verificationBadge}>
            <Shield size={16} color={colors.success} />
            <AppText style={styles.verificationBadgeText}>FSSAI verified</AppText>
          </View>
          <AppText style={styles.verificationText}>Your FSSAI certificate has been approved</AppText>
        </View>
      );
    } else if (user.fssaiStatus === 'rejected') {
      return (
        <View style={[styles.subscriptionContainer, styles.verificationRejected]}>
          <View style={styles.verificationBadge}>
            <AlertTriangle size={16} color={colors.error} />
            <AppText style={styles.verificationBadgeText}>❌ Rejected</AppText>
          </View>
          <AppText style={styles.verificationText}>Your FSSAI certificate was rejected. Complete your profile to re-upload.</AppText>
          <TouchableOpacity
            style={styles.verifyButton}
            onPress={handleEditProfile}
          >
            <AppText style={styles.verifyButtonText}>Re-upload Certificate</AppText>
          </TouchableOpacity>
        </View>
      );
    } else {
      return (
        <View style={[styles.subscriptionContainer, styles.verificationPending]}>
          <View style={styles.verificationBadge}>
            <Clock size={16} color={colors.warning} />
            <AppText style={styles.verificationBadgeText}>⏳ Pending Review</AppText>
          </View>
          <AppText style={styles.verificationText}>Admin is reviewing your FSSAI certificate. You'll be notified once it's approved.</AppText>
        </View>
      );
    }
  };

  const getSubscriptionStatus = () => {
    if (!user.isChef) return null;

    const eligibility = checkPostingEligibility();
    
    if (user.subscriptionPlan) {
      return (
        <View style={styles.subscriptionContainer}>
          <View style={styles.subscriptionBadge}>
            <AppText style={styles.subscriptionBadgeText}>
              {user.subscriptionPlan.charAt(0).toUpperCase() + user.subscriptionPlan.slice(1)} Plan
            </AppText>
          </View>
          <AppText style={styles.subscriptionText}>
            {eligibility.message}
          </AppText>
        </View>
      );
    } else if (user.freePostsRemaining && user.freePostsRemaining > 0) {
      return (
        <View style={styles.subscriptionContainer}>
          <AppText style={styles.subscriptionText}>
            {eligibility.message}
          </AppText>
        </View>
      );
    } else if (user.firstPostDate) {
      const firstPostDate = new Date(user.firstPostDate);
      const trialEndDate = new Date(firstPostDate);
      trialEndDate.setDate(trialEndDate.getDate() + 30);
      
      const now = new Date();
      
      if (now < trialEndDate) {
        return (
          <View style={styles.subscriptionContainer}>
            <AppText style={styles.subscriptionText}>
              {eligibility.message}
            </AppText>
          </View>
        );
      } else {
        return (
          <View style={styles.subscriptionContainer}>
            <AppText style={styles.subscriptionText}>
              Your free trial has ended. Subscribe to continue posting.
            </AppText>
            <TouchableOpacity 
              style={styles.subscribeButton}
              onPress={handleSubscribe}
            >
              <AppText style={styles.subscribeButtonText}>Subscribe Now</AppText>
            </TouchableOpacity>
          </View>
        );
      }
    }

    return null;
  };
  
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: 32 + insets.bottom + 40 }
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <View style={styles.header}>
        <View style={styles.profileHeader}>
          <Image
            source={{ uri: user.profileImage || 'https://images.unsplash.com/photo-1511367461989-f85a21fda167' }}
            style={styles.profileImage}
            contentFit="cover"
          />
          
          <View style={styles.profileInfo}>
            <AppText style={styles.name}>{user.name}</AppText>
            
            <View style={styles.ratingContainer}>
              <Star size={16} color={colors.primary} fill={colors.primary} />
              <AppText style={styles.rating}>
                {user.rating?.toFixed(1) || '0.0'} ({user.reviewCount || 0} reviews)
              </AppText>
            </View>
            
            <View style={styles.locationContainer}>
              <MapPin size={16} color={colors.textLight} />
              <AppText style={styles.locationText} numberOfLines={1}>
                {user.address}
              </AppText>
            </View>

            {user.isAdmin && (
              <View style={styles.adminBadge}>
                <Shield size={12} color="#FFFFFF" />
                <AppText style={styles.adminBadgeText}>Admin</AppText>
              </View>
            )}

            {user.isChef && (
              <View style={styles.chefBadge}>
                <ChefHat size={12} color="#FFFFFF" />
                <AppText style={styles.chefBadgeText}>Chef</AppText>
              </View>
            )}
          </View>
          {user.isAdmin && (
          <TouchableOpacity 
            style={styles.settingsButton}
            onPress={() => router.push('/settings' as any)}
          >
            <Settings size={24} color={colors.text} />
          </TouchableOpacity>
          )}
        </View>
        
        <AppText style={styles.bio} numberOfLines={3}>
          {user.experience || "No bio provided yet"}
        </AppText>

        {user.isChef && getVerificationStatus()}
        {getSubscriptionStatus()}
        
        <View style={styles.detailsContainer}>
          <View style={styles.detailItem}>
            <ChefHat size={20} color={colors.primary} />
            <AppText style={styles.detailText}>
              {user.cuisineTypes && user.cuisineTypes.length > 0 ? user.cuisineTypes.join(', ') : 'No cuisines specified'}
            </AppText>
          </View>
          
          <View style={styles.detailItem}>
            <CreditCard size={20} color={colors.primary} />
            <AppText style={styles.detailText}>
              {user.paymentMethods && user.paymentMethods.length > 0 ? user.paymentMethods.join(', ') : 'No payment methods specified'}
            </AppText>
          </View>
        </View>
        
        <View style={styles.actionButtonsContainer}>
          <TouchableOpacity 
            style={styles.editProfileButton}
            onPress={handleEditProfile}
          >
            <Edit size={16} color={colors.white} />
            <AppText style={styles.editProfileText}>Edit Profile</AppText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.createListingButton}
            onPress={handleCreateListing}
          >
            <PlusCircle size={16} color={colors.white} />
            <AppText style={styles.createListingText}>
              {user.isChef ? 'Create Listing' : 'Become a Chef'}
            </AppText>
          </TouchableOpacity>
        </View>

        <TouchableOpacity 
          style={styles.switchRoleButton}
          onPress={handleSwitchRole}
        >
          <RefreshCw size={16} color={colors.white} />
          <AppText style={styles.switchRoleText}>
            Switch to {user.isChef ? 'Buyer' : 'Chef'} Mode
          </AppText>
        </TouchableOpacity>

        {user.isAdmin && (
          <TouchableOpacity 
            style={styles.adminDashboardButton}
            onPress={handleAdminDashboard}
          >
            <Shield size={16} color={colors.white} />
            <AppText style={styles.adminDashboardText}>Admin Dashboard</AppText>
          </TouchableOpacity>
        )}
      </View>
      
      <View style={styles.statsContainer}>
        <TouchableOpacity 
          style={styles.statCard}
          onPress={() => router.push('/(tabs)/orders' as any)}
        >
          <View style={[styles.statIconContainer, { backgroundColor: '#E3F2FD' }]}>
            <ShoppingBag size={24} color="#1976D2" />
          </View>
          <AppText style={styles.statValue}>{buyerOrders.length + sellerOrders.length}</AppText>
          <AppText style={styles.statLabel}>Orders</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.statCard}
          onPress={() => router.push('/(tabs)/following' as any)}
        >
          <View style={[styles.statIconContainer, { backgroundColor: '#F3E5F5' }]}>
            <Users size={24} color="#9C27B0" />
          </View>
          <AppText style={styles.statValue}>{followerCount}</AppText>
          <AppText style={styles.statLabel}>Followers</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.statCard}
          onPress={handleViewAnalytics}
        >
          <View style={[styles.statIconContainer, { backgroundColor: '#E8F5E9' }]}>
            <BarChart3 size={24} color="#43A047" />
          </View>
          <AppText style={styles.statValue}>{userListings.length}</AppText>
          <AppText style={styles.statLabel}>Listings</AppText>
        </TouchableOpacity>
      </View>
      
      {user.isChef && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <AppText style={styles.sectionTitle}>Your Food Listings</AppText>
            <TouchableOpacity onPress={handleViewAnalytics}>
              <AppText style={styles.viewAllText}>View Analytics</AppText>
            </TouchableOpacity>
          </View>
          
          {userListings.length === 0 ? (
            <View style={styles.emptyListingsContainer}>
              <AppText style={styles.emptyListingsText}>
                You haven't added any food listings yet
              </AppText>
              <Button
                title="Add New Listing"
                onPress={handleCreateListing}
                style={styles.addButton}
              />
            </View>
          ) : (
            <ScrollView
              horizontal={Platform.OS !== 'web'}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={Platform.OS === 'web' 
                ? { ...styles.listingsContainer, flexDirection: 'column' } 
                : styles.listingsContainer
              }
            >
              {userListings.slice(0, 3).map((listing) => (
                <TouchableOpacity
                  key={listing.id}
                  style={getListingCardStyle()}
                  onPress={() => router.push(`/listing/${listing.id}` as any)}
                >
                  <Image
                    source={{ uri: listing.image }}
                    style={styles.listingImage}
                    contentFit="cover"
                  />
                  <View style={styles.listingInfo}>
                    <AppText style={styles.listingName} numberOfLines={1}>
                      {listing.dishName}
                    </AppText>
                    <AppText style={styles.listingPrice}>₹{listing.price}</AppText>
                  </View>
                </TouchableOpacity>
              ))}
              
              <TouchableOpacity
                style={getAddListingCardStyle()}
                onPress={handleCreateListing}
              >
                <AppText style={styles.addListingText}>+ Add New</AppText>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      )}
      
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <AppText style={styles.sectionTitle}>Recent Orders</AppText>
          <TouchableOpacity onPress={() => router.push('/(tabs)/orders' as any)}>
            <AppText style={styles.viewAllText}>View All</AppText>
          </TouchableOpacity>
        </View>
        
        {buyerOrders.length === 0 ? (
          <View style={styles.emptyOrdersContainer}>
            <AppText style={styles.emptyOrdersText}>
              You haven't placed any orders yet
            </AppText>
            <Button
              title="Browse Food"
              onPress={() => router.push('/(tabs)/home' as any)}
              style={styles.browseButton}
            />
          </View>
        ) : (
          <View>
            {buyerOrders.slice(0, 2).map((order) => (
              <TouchableOpacity
                key={order.id}
                style={styles.orderCard}
                onPress={() => router.push(`/order/${order.id}` as any)}
              >
                <Image
                  source={{ uri: order.listingSnapshot?.image }}
                  style={styles.orderImage}
                  contentFit="cover"
                />
                <View style={styles.orderInfo}>
                  <AppText style={styles.orderName} numberOfLines={1}>
                    {order.listingSnapshot?.dishName}
                  </AppText>
                  <AppText style={styles.orderDetails}>
                    {order.quantity} x ₹{order.listingSnapshot?.price} = ₹{order.totalPrice}
                  </AppText>
                  <View style={[
                    styles.orderStatus,
                    { 
                      backgroundColor: order.status === 'completed' 
                        ? `${colors.success}20` 
                        : order.status === 'cancelled' 
                          ? `${colors.error}20` 
                          : `${colors.primary}20` 
                    }
                  ]}>
                    <AppText style={[
                      styles.orderStatusText,
                      { 
                        color: order.status === 'completed' 
                          ? colors.success 
                          : order.status === 'cancelled' 
                            ? colors.error 
                            : colors.primary 
                      }
                    ]}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </AppText>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
      
      <Button
        title="Logout"
        onPress={handleLogout}
        variant="outline"
        style={styles.logoutButton}
        textStyle={styles.logoutButtonText}
      />

      <SubscriptionModal
        visible={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    paddingBottom: 32,
  },
  header: {
    padding: 16,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.border,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 16,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  rating: {
    fontSize: 14,
    color: colors.text,
    marginLeft: 4,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 14,
    color: colors.textLight,
    marginLeft: 4,
    flex: 1,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF9800',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  adminBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 4,
  },
  chefBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.secondary,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  chefBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 4,
  },
  settingsButton: {
    padding: 8,
  },
  bio: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 16,
    lineHeight: 20,
  },
  subscriptionContainer: {
    backgroundColor: `${colors.primary}10`,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  subscriptionBadge: {
    backgroundColor: colors.primary,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  subscriptionBadgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  subscriptionText: {
    fontSize: 14,
    color: colors.text,
  },
  subscribeButton: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  subscribeButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  verificationApproved: {
    backgroundColor: colors.success + '15',
    borderColor: colors.success + '30',
  },
  verificationPending: {
    backgroundColor: colors.warning + '15',
    borderColor: colors.warning + '30',
  },
  verificationRejected: {
    backgroundColor: colors.error + '15',
    borderColor: colors.error + '30',
  },
  verificationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  verificationBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  verificationText: {
    fontSize: 13,
    color: colors.text,
    marginBottom: 8,
  },
  verifyButton: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  verifyButtonText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '600',
  },
  detailsContainer: {
    gap: 8,
    marginBottom: 16,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 14,
    color: colors.text,
    marginLeft: 8,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  editProfileButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  editProfileText: {
    color: colors.white,
    fontWeight: '600',
    marginLeft: 8,
  },
  createListingButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  createListingText: {
    color: colors.white,
    fontWeight: '600',
    marginLeft: 8,
  },
  switchRoleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 12,
  },
  switchRoleText: {
    color: colors.white,
    fontWeight: '600',
    marginLeft: 8,
  },
  adminDashboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 12,
  },
  adminDashboardText: {
    color: colors.white,
    fontWeight: '600',
    marginLeft: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: colors.white,
    marginTop: 16,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textLight,
  },
  section: {
    padding: 16,
    marginTop: 16,
    backgroundColor: colors.white,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  viewAllText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
  },
  emptyListingsContainer: {
    alignItems: 'center',
    padding: 16,
  },
  emptyListingsText: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 16,
    textAlign: 'center',
  },
  addButton: {
    width: 200,
  },
  listingsContainer: {
    paddingRight: Platform.OS === 'web' ? 0 : 16,
  },
  listingCard: {
    width: 150,
    marginRight: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  listingImage: {
    width: '100%',
    height: 100,
    backgroundColor: colors.border,
  },
  listingInfo: {
    padding: 8,
  },
  listingName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  listingPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  addListingCard: {
    width: 150,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  addListingText: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: '600',
  },
  emptyOrdersContainer: {
    alignItems: 'center',
    padding: 16,
  },
  emptyOrdersText: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 16,
    textAlign: 'center',
  },
  browseButton: {
    width: 200,
  },
  orderCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  orderImage: {
    width: 80,
    height: 80,
    backgroundColor: colors.border,
  },
  orderInfo: {
    flex: 1,
    padding: 12,
  },
  orderName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  orderDetails: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 8,
  },
  orderStatus: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  orderStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  logoutButton: {
    marginHorizontal: 16,
    marginTop: 32,
    borderColor: colors.error,
  },
  logoutButtonText: {
    color: colors.error,
  },
});