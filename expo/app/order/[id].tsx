import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, Linking } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  MapPin,
  Phone,
  MessageSquare,
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import { useToast } from '@/hooks/useToast';
import { readyByLabel, getGroupStatus, isCancelledStatus, isClosedStatus } from '@/utils/orderGroup';
import OrderMap from '@/components/orders/OrderMap';
import { openOrderMessage } from '@/utils/contact';
import Button from '@/components/Button';
import RatingStars from '@/components/RatingStars';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';
import type { OrderStatus } from '@/types';

export default function OrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();
  const { getOrderById, updateOrdersStatus, cancelOrders, rateOrder, orders: allOrders } = useOrdersStore();
  const toast = useToast();

  const [rating, setRating] = useState(5);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  
  const router = useRouter();
  
  const order = id ? getOrderById(id) : null;
  const groupLines = order?.orderGroupId
    ? allOrders.filter((line) => line.orderGroupId === order.orderGroupId)
    : [];
  
  if (!order || !user) {
    return (
      <View style={styles.container}>
        <AppText style={styles.errorText}>Order not found</AppText>
      </View>
    );
  }
  
  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const actionOrders = groupLines.length > 1 ? groupLines : [order];
  const actionIds = actionOrders.map((line) => line.id);
  const displayStatus = getGroupStatus(actionOrders);
  const groupRated = actionOrders.some((line) => line.isRated);

  const showCancelResult = (stockFailures: number) => {
    if (stockFailures > 0) {
      toast.show('Order cancelled, but stock could not be restored. Please check the listing.', 'error');
    } else {
      toast.show('Order cancelled', 'success');
    }
  };

  const handleStatusUpdate = async (newStatus: OrderStatus) => {
    if (!isSeller) return;

    try {
      if (newStatus === 'canceled') {
        const stockFailures = await cancelOrders(actionIds, 'Declined by the kitchen', 'seller');
        showCancelResult(stockFailures);
      } else {
        await updateOrdersStatus(actionIds, newStatus);
        toast.show(`Order updated to ${newStatus.replace(/_/g, ' ')}`, 'success');
      }
    } catch (error) {
      console.error('Group status update failed:', error);
      toast.show('Could not update the order. Please try again.', 'error');
    }
  };

  const handleBuyerCancel = () => {
    if (!isBuyer) return;
    Alert.alert(
      'Cancel this order?',
      actionOrders.length > 1
        ? `All ${actionOrders.length} dishes in this order will be cancelled.`
        : 'This order will be cancelled.',
      [
        { text: 'Keep order', style: 'cancel' },
        {
          text: 'Cancel order',
          style: 'destructive',
          onPress: async () => {
            try {
              const stockFailures = await cancelOrders(actionIds, 'Cancelled by the buyer', 'buyer');
              showCancelResult(stockFailures);
            } catch (error) {
              console.error('Buyer cancel failed:', error);
              toast.show('Could not cancel the order. Please try again.', 'error');
            }
          },
        },
      ]
    );
  };
  
  const handleRateOrder = async () => {
    if (!isBuyer || groupRated) return;

    try {
      await rateOrder(order.id, rating);
      setShowRatingModal(false);
      Alert.alert('Thank You!', 'Your rating has been submitted');
    } catch (error) {
      Alert.alert('Unable to submit rating', error instanceof Error ? error.message : 'Please try again.');
    }
  };
  
  const handleFileComplaint = () => {
    if (!isBuyer) return;
    
    router.push(`/file-complaint?orderId=${order.id}` as any);
  };
  
  const getStatusActions = () => {
    if (!isSeller) return null;

    switch (displayStatus) {

      case 'pending':
        return (
          <View style={styles.actionButtons}>
            <Button
              title="Accept Order"
              onPress={() =>
                handleStatusUpdate('confirmed')
              }
              style={styles.acceptButton}
            />

            <Button
              title="Reject"
              onPress={() =>
                handleStatusUpdate('canceled')
              }
              variant="outline"
              style={styles.rejectButton}
              textStyle={styles.rejectButtonText}
            />
          </View>
        );

      case 'confirmed':
        return (
          <View style={styles.actionButtons}>
            <Button
              title="Start Preparing"
              onPress={() =>
                handleStatusUpdate('preparing')
              }
              style={styles.acceptButton}
            />
            <Button
              title="Cancel"
              onPress={() =>
                handleStatusUpdate('canceled')
              }
              variant="outline"
              style={styles.rejectButton}
              textStyle={styles.rejectButtonText}
            />
          </View>
        );

      case 'preparing':
        return (
          <View style={styles.actionButtons}>
            <Button
              title="Mark as Ready"
              onPress={() =>
                handleStatusUpdate('ready')
              }
              style={styles.acceptButton}
            />
            <Button
              title="Cancel"
              onPress={() =>
                handleStatusUpdate('canceled')
              }
              variant="outline"
              style={styles.rejectButton}
              textStyle={styles.rejectButtonText}
            />
          </View>
        );

      case 'ready':
        return (
          <Button
            title="Mark as Delivered"
            onPress={() =>
              handleStatusUpdate('delivered')
            }
          />
        );

      case 'delivered':
        return (
          <Button
            title="Mark as Completed"
            onPress={() =>
              handleStatusUpdate('completed')
            }
          />
        );

      default:
        return null;
    }
  };
  
  const getBuyerActions = () => {
    if (!isBuyer) return null;
    
    const cancellable = displayStatus === 'pending' || displayStatus === 'confirmed';
    if (cancellable) {
      return (
        <View style={styles.actionButtons}>
          <Button
            title="Cancel Order"
            onPress={handleBuyerCancel}
            variant="outline"
            style={styles.rejectButton}
            textStyle={styles.rejectButtonText}
          />
          <Button
            title="File Complaint"
            onPress={handleFileComplaint}
            variant="outline"
            style={styles.complaintButton}
          />
        </View>
      );
    }

    if (displayStatus === 'completed' && !groupRated) {
      return (
        <Button
          title="Rate Order"
          onPress={() => setShowRatingModal(true)}
        />
      );
    }
    
    if (['delivered', 'completed'].includes(displayStatus) && !groupRated) {
      return (
        <View style={styles.actionButtons}>
          <Button
            title="Rate Order"
            onPress={() => setShowRatingModal(true)}
            style={styles.rateButton}
          />
          <Button
            title="File Complaint"
            onPress={handleFileComplaint}
            variant="outline"
            style={styles.complaintButton}
          />
        </View>
      );
    }
    
    return (
      <Button
        title="File Complaint"
        onPress={handleFileComplaint}
        variant="outline"
      />
    );
  };
  
  const formatDateTime = (dateString: string) => {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return `${date.toLocaleDateString()} at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };
  
  const meta = designTokens.orderStatus[displayStatus];
  const isClosed = isClosedStatus(displayStatus);
  const liveLines = actionOrders.filter((line) => !isCancelledStatus(line.status));
  const pickupIso = liveLines.map((line) => line.pickupTime).sort()[0];
  const eta = !isClosed && pickupIso ? readyByLabel(pickupIso) : '';
  const itemsTotal = actionOrders.reduce((sum, line) => sum + (line.listingSnapshot?.price ?? 0) * line.quantity, 0);
  const billTotal = actionOrders.reduce((sum, line) => sum + line.totalPrice, 0);
  const fees = Math.max(0, billTotal - itemsTotal);
  const chefPoint = order.listingSnapshot?.location;
  const hasChefPoint = !!chefPoint && (chefPoint.latitude !== 0 || chefPoint.longitude !== 0);
  const deliveryPoint =
    order.deliveryMethod === 'delivery' && order.deliveryLat != null && order.deliveryLng != null
      ? { latitude: order.deliveryLat, longitude: order.deliveryLng }
      : null;
  const counterpartyName = isBuyer ? order.listingSnapshot?.sellerName : order.buyerName;
  const counterpartyPhone = isBuyer ? order.sellerPhone : order.buyerPhone;
  const counterpartyImage = isBuyer ? order.listingSnapshot?.sellerImage : undefined;
  const addressText =
    order.deliveryMethod === 'delivery'
      ? order.deliveryAddress || 'No delivery address'
      : order.listingSnapshot?.location?.address || order.sellerAddress || 'Pickup address not available';
  const stepLabels = ['Placed', 'Accepted', 'Preparing', 'Ready', 'Done'];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <PressableScale style={styles.backRow} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back">
        <ArrowLeft size={20} color={colors.text} />
        <AppText style={styles.backButtonText}>Back</AppText>
      </PressableScale>

      <View style={[styles.hero, { backgroundColor: meta.soft }]}>
        <AppText style={styles.heroKicker}>
          Order #{order.id.slice(0, 8)}
          {actionOrders.length > 1 ? ` · ${actionOrders.length} dishes` : ''}
        </AppText>
        <AppText style={[styles.heroHeadline, { color: meta.color }]}>{meta.headline}</AppText>
        {!!eta && (
          <AppText style={styles.heroEta}>
            {eta}
          </AppText>
        )}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(meta.progress / 4) * 100}%`, backgroundColor: meta.color }]} />
        </View>
        <View style={styles.progressLabels}>
          {stepLabels.map((label, index) => (
            <AppText key={label} style={[styles.progressLabel, index <= meta.progress && { color: meta.color }]}>
              {label}
            </AppText>
          ))}
        </View>
      </View>

      {(hasChefPoint || deliveryPoint) && (
        <View style={styles.mapCard}>
          <OrderMap
            chef={hasChefPoint ? { latitude: chefPoint!.latitude, longitude: chefPoint!.longitude, label: 'Kitchen' } : undefined}
            destination={deliveryPoint ? { latitude: deliveryPoint.latitude, longitude: deliveryPoint.longitude, label: 'Delivery' } : undefined}
          />
          <View style={styles.addressRow}>
            <MapPin size={16} color={colors.primary} />
            <AppText style={styles.addressText}>{addressText}</AppText>
          </View>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.counterparty}>
          {counterpartyImage ? (
            <Image source={{ uri: counterpartyImage }} style={styles.counterpartyAvatar} contentFit="cover" />
          ) : (
            <View style={[styles.counterpartyAvatar, styles.avatarFallback]} />
          )}
          <View style={styles.counterpartyInfo}>
            <AppText style={styles.counterpartyLabel}>{isBuyer ? 'Your chef' : 'Buyer'}</AppText>
            <AppText style={styles.counterpartyName} numberOfLines={1}>
              {counterpartyName}
            </AppText>
          </View>
        </View>
        {!!counterpartyPhone && (
          <View style={styles.contactRow}>
            <PressableScale
              style={styles.contactButton}
              onPress={() => Linking.openURL(`tel:${counterpartyPhone}`)}
              accessibilityRole="button"
              accessibilityLabel={`Call ${counterpartyName}`}
            >
              <Phone size={16} color={colors.white} />
              <AppText style={styles.contactText}>Call</AppText>
            </PressableScale>
            <PressableScale
              style={[styles.contactButton, styles.contactButtonSecondary]}
              onPress={() =>
                openOrderMessage(
                  counterpartyPhone,
                  `Hi, this is about my order #${order.id.slice(0, 8)} for ${order.listingSnapshot?.dishName ?? order.dishName}.`
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`Message ${counterpartyName}`}
            >
              <MessageSquare size={16} color={colors.primary} />
              <AppText style={[styles.contactText, styles.contactTextSecondary]}>Message</AppText>
            </PressableScale>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <AppText style={styles.sectionTitle}>Items</AppText>
        {actionOrders.map((line) => (
          <View key={line.id} style={styles.itemRow}>
            <AppText style={styles.itemName} numberOfLines={1}>
              {line.quantity}× {line.listingSnapshot?.dishName ?? line.dishName}
            </AppText>
            <AppText style={styles.itemAmount}>₹{(line.listingSnapshot?.price ?? 0) * line.quantity}</AppText>
          </View>
        ))}
        <View style={styles.billDivider} />
        <View style={styles.itemRow}>
          <AppText style={styles.billLabel}>Items</AppText>
          <AppText style={styles.billValue}>₹{itemsTotal}</AppText>
        </View>
        {fees > 0 && (
          <View style={styles.itemRow}>
            <AppText style={styles.billLabel}>Delivery and fees</AppText>
            <AppText style={styles.billValue}>₹{fees}</AppText>
          </View>
        )}
        <View style={styles.itemRow}>
          <AppText style={styles.billTotalLabel}>Total</AppText>
          <AppText style={styles.billTotalValue}>₹{billTotal}</AppText>
        </View>
        <View style={styles.billDivider} />
        <View style={styles.itemRow}>
          <AppText style={styles.billLabel}>{order.deliveryMethod === 'delivery' ? 'Delivery' : 'Pickup'}</AppText>
          <AppText style={styles.billValue}>Cash on delivery / pickup</AppText>
        </View>
      </View>

      <PressableScale
        style={styles.activityToggle}
        onPress={() => setActivityOpen((open) => !open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: activityOpen }}
      >
        <AppText style={styles.sectionTitle}>Order activity</AppText>
        {activityOpen ? <ChevronUp size={18} color={colors.textLight} /> : <ChevronDown size={18} color={colors.textLight} />}
      </PressableScale>

      {activityOpen && (
        <View style={styles.card}>
          <View style={styles.timelineContainer}>
            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, styles.completedDot]} />
              <View style={styles.timelineContent}>
                <AppText style={styles.timelineTitle}>Order Placed</AppText>
                <AppText style={styles.timelineTime}>{formatDateTime(order.createdAt)}</AppText>
              </View>
            </View>
            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, order.acceptedAt ? styles.completedDot : {}]} />
              <View style={styles.timelineContent}>
                <AppText style={styles.timelineTitle}>Order Accepted</AppText>
                <AppText style={styles.timelineTime}>{order.acceptedAt ? formatDateTime(order.acceptedAt) : 'Pending'}</AppText>
              </View>
            </View>
            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, order.readyAt ? styles.completedDot : {}]} />
              <View style={styles.timelineContent}>
                <AppText style={styles.timelineTitle}>Ready</AppText>
                <AppText style={styles.timelineTime}>{order.readyAt ? formatDateTime(order.readyAt) : 'Pending'}</AppText>
              </View>
            </View>
            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, order.deliveredAt ? styles.completedDot : {}]} />
              <View style={styles.timelineContent}>
                <AppText style={styles.timelineTitle}>Delivered</AppText>
                <AppText style={styles.timelineTime}>{order.deliveredAt ? formatDateTime(order.deliveredAt) : 'Pending'}</AppText>
              </View>
            </View>
            <View style={styles.timelineItem}>
              <View style={[styles.timelineDot, order.completedAt ? styles.completedDot : {}]} />
              <View style={styles.timelineContent}>
                <AppText style={styles.timelineTitle}>Completed</AppText>
                <AppText style={styles.timelineTime}>{order.completedAt ? formatDateTime(order.completedAt) : 'Pending'}</AppText>
              </View>
            </View>
          </View>
        </View>
      )}

      {displayStatus === 'cancelled' && (
        <View style={styles.cancelledCard}>
          <AlertTriangle size={20} color={colors.error} />
          <AppText style={styles.cancelledText}>
            This order was cancelled on {formatDateTime(order.cancelledAt || '')}
          </AppText>
        </View>
      )}

      <View style={styles.actionsContainer}>
        {isSeller ? getStatusActions() : getBuyerActions()}
      </View>

      {showRatingModal && (
        <View style={styles.ratingModalContainer}>
          <View style={styles.ratingModal}>
            <AppText style={styles.ratingTitle}>Rate Your Order</AppText>
            <AppText style={styles.ratingSubtitle}>How was your experience?</AppText>

            <View style={styles.starsContainer}>
              <RatingStars rating={rating} size={36} onRatingChange={setRating} />
            </View>

            <View style={styles.ratingActions}>
              <Button title="Cancel" onPress={() => setShowRatingModal(false)} variant="outline" style={styles.ratingCancelButton} />
              <Button title="Submit" onPress={handleRateOrder} style={styles.ratingSubmitButton} />
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.primary,
    marginLeft: 6,
  },
  contentContainer: {
    paddingBottom: 32,
  },
  card: {
    backgroundColor: colors.white,
    marginTop: 16,
    padding: 16,
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    marginLeft: 8,
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 16,
  },
  timelineContainer: {
    paddingLeft: 8,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.border,
    marginTop: 2,
  },
  completedDot: {
    backgroundColor: colors.success,
  },
  timelineContent: {
    flex: 1,
    marginLeft: 12,
    marginBottom: 16,
  },
  timelineTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
    marginBottom: 4,
  },
  timelineTime: {
    fontSize: 14,
    color: colors.textLight,
  },
  cancelledCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${colors.error}10`,
    padding: 16,
    marginTop: 16,
  },
  cancelledText: {
    flex: 1,
    fontSize: 14,
    color: colors.error,
    marginLeft: 8,
    lineHeight: 20,
  },
  actionsContainer: {
    padding: 16,
    backgroundColor: colors.white,
    marginTop: 16,
  },
  actionButtons: {
    flexDirection: 'row',
  },
  acceptButton: {
    flex: 2,
    marginRight: 8,
  },
  rejectButton: {
    flex: 1,
    borderColor: colors.error,
  },
  rejectButtonText: {
    color: colors.error,
  },
  rateButton: {
    flex: 1,
    marginRight: 8,
  },
  complaintButton: {
    flex: 1,
  },
  ratingModalContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  ratingModal: {
    width: '80%',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 24,
  },
  ratingTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  ratingSubtitle: {
    fontSize: 16,
    color: colors.textLight,
    textAlign: 'center',
    marginBottom: 24,
  },
  starsContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  ratingActions: {
    flexDirection: 'row',
  },
  ratingCancelButton: {
    flex: 1,
    marginRight: 8,
  },
  ratingSubmitButton: {
    flex: 2,
  },
  errorText: {
    fontSize: 16,
    color: colors.text,
    textAlign: 'center',
    marginTop: 24,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
    paddingVertical: designTokens.spacing.sm,
  },
  hero: {
    borderRadius: designTokens.radius.xl,
    padding: designTokens.spacing.xl,
    gap: designTokens.spacing.sm,
  },
  heroKicker: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textLight,
  },
  heroHeadline: {
    fontSize: 26,
    fontWeight: '800',
  },
  heroEta: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: designTokens.colors.white,
    overflow: 'hidden',
    marginTop: designTokens.spacing.md,
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textLight,
  },
  mapCard: {
    gap: designTokens.spacing.sm,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
  },
  counterparty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
  },
  counterpartyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.border,
  },
  avatarFallback: {
    backgroundColor: colors.border,
  },
  counterpartyInfo: {
    flex: 1,
  },
  counterpartyLabel: {
    fontSize: 12,
    color: colors.textLight,
  },
  counterpartyName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  contactRow: {
    flexDirection: 'row',
    gap: designTokens.spacing.sm,
  },
  contactButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: designTokens.spacing.xs,
    height: 44,
    borderRadius: designTokens.radius.lg,
    backgroundColor: colors.primary,
  },
  contactButtonSecondary: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  contactText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
  contactTextSecondary: {
    color: colors.primary,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    paddingVertical: designTokens.spacing.xs,
  },
  itemName: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
  },
  itemAmount: {
    fontSize: 15,
    color: colors.textLight,
  },
  billDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: designTokens.spacing.sm,
  },
  billLabel: {
    fontSize: 14,
    color: colors.textLight,
  },
  billValue: {
    fontSize: 14,
    color: colors.text,
  },
  billTotalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  billTotalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  activityToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: designTokens.spacing.sm,
  },
});
