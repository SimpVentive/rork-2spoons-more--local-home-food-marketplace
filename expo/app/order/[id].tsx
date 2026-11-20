import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { 
  MapPin, 
  Phone, 
  MessageSquare, 
  Clock, 
  AlertTriangle,
  ChevronRight,
  Star,
  ArrowLeft,
} from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import { useToast } from '@/hooks/useToast';
import { getGroupStatus } from '@/utils/orderGroup';
import Button from '@/components/Button';
import OrderStatusBadge from '@/components/OrderStatusBadge';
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
  
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <ArrowLeft size={22} color={colors.text} />
        <AppText style={styles.backButtonText}>Back</AppText>
      </TouchableOpacity>
      <View style={styles.header}>
        <View style={styles.orderStatusContainer}>
          <AppText style={styles.orderIdText}>Order #{order.id.slice(0, 8)}</AppText>
          <OrderStatusBadge status={displayStatus} />
        </View>
        
        <AppText style={styles.dateText}>
          Ordered on {formatDateTime(order.createdAt)}
        </AppText>
      </View>
      
      <View style={styles.card}>
        <View style={styles.dishContainer}>
          <Image
            source={{ uri: order.listingSnapshot?.image }}
            style={styles.dishImage}
            contentFit="cover"
          />
          
          <View style={styles.dishInfo}>
            <AppText style={styles.dishName}>{order.listingSnapshot?.dishName}</AppText>
            <AppText style={styles.dishPrice}>₹{order.listingSnapshot?.price} x {order.quantity}</AppText>
            <AppText style={styles.totalPrice}>Total: ₹{order.totalPrice}</AppText>
          </View>
        </View>
        
        <TouchableOpacity 
          style={styles.sellerContainer}
          onPress={() => router.push(`/profile/${order.sellerId}` as any)}
        >
          <View style={styles.sellerInfo}>
            <AppText style={styles.sellerLabel}>Seller</AppText>
            <AppText style={styles.sellerName}>{order.listingSnapshot?.sellerName}</AppText>
          </View>
          <ChevronRight size={20} color={colors.textLight} />
        </TouchableOpacity>
        
        <View style={styles.deliveryContainer}>
          <View style={styles.deliveryMethod}>
            <AppText style={styles.deliveryLabel}>Delivery Method</AppText>
            <AppText style={styles.deliveryValue}>{order.deliveryMethod === 'pickup' ? 'Pickup' : 'Delivery'}</AppText>
          </View>
          
          <View style={styles.deliveryAddress}>
            <MapPin size={16} color={colors.primary} />
            <AppText style={styles.addressText}>
              {order.deliveryMethod === 'pickup' 
                ? order.listingSnapshot?.location?.address || order.sellerAddress 
                : order.deliveryAddress || 'No address provided'}
            </AppText>
          </View>
        </View>
        
        <View style={styles.paymentContainer}>
          <AppText style={styles.paymentLabel}>Payment Method</AppText>
          <AppText style={styles.paymentValue}>
            {order.paymentMethod === 'cash' 
              ? 'Cash on Delivery' 
              : order.paymentMethod === 'upi' 
                ? 'UPI' 
                : 'Online Payment'}
          </AppText>
        </View>
      </View>
      
      {groupLines.length > 1 && (
        <View style={styles.card}>
          <AppText style={styles.sectionTitle}>Lines in this order</AppText>
          {groupLines.map((line) => (
            <View key={line.id} style={styles.groupLine}>
              <View style={styles.groupLineText}>
                <AppText style={styles.groupLineName}>
                  {line.quantity}× {line.dishName}
                </AppText>
                <AppText style={styles.groupLineMeta}>
                  Order #{line.id.slice(0, 8)} · {line.status.replace(/_/g, ' ')}
                </AppText>
              </View>
              <AppText style={styles.groupLineAmount}>₹{line.totalPrice}</AppText>
            </View>
          ))}
          <View style={styles.groupTotal}>
            <AppText style={styles.groupTotalLabel}>Total</AppText>
            <AppText style={styles.groupTotalValue}>
              ₹{groupLines.reduce((sum, line) => sum + line.totalPrice, 0)}
            </AppText>
          </View>
        </View>
      )}

      <View style={styles.card}>
        <AppText style={styles.sectionTitle}>Order Timeline</AppText>
        
        <View style={styles.timelineContainer}>
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, styles.completedDot]} />
            <View style={styles.timelineContent}>
              <AppText style={styles.timelineTitle}>Order Placed</AppText>
              <AppText style={styles.timelineTime}>{formatDateTime(order.createdAt)}</AppText>
            </View>
          </View>
          
          <View style={[styles.timelineConnector, order.acceptedAt ? styles.completedConnector : {}]} />
          
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, order.acceptedAt ? styles.completedDot : {}]} />
            <View style={styles.timelineContent}>
              <AppText style={styles.timelineTitle}>Order Accepted</AppText>
              <AppText style={styles.timelineTime}>
                {order.acceptedAt ? formatDateTime(order.acceptedAt) : 'Pending'}
              </AppText>
            </View>
          </View>
          
          <View style={[styles.timelineConnector, order.readyAt ? styles.completedConnector : {}]} />
          
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, order.readyAt ? styles.completedDot : {}]} />
            <View style={styles.timelineContent}>
              <AppText style={styles.timelineTitle}>Ready for Pickup/Delivery</AppText>
              <AppText style={styles.timelineTime}>
                {order.readyAt ? formatDateTime(order.readyAt) : 'Pending'}
              </AppText>
            </View>
          </View>
          
          <View style={[styles.timelineConnector, order.deliveredAt ? styles.completedConnector : {}]} />
          
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, order.deliveredAt ? styles.completedDot : {}]} />
            <View style={styles.timelineContent}>
              <AppText style={styles.timelineTitle}>Delivered</AppText>
              <AppText style={styles.timelineTime}>
                {order.deliveredAt ? formatDateTime(order.deliveredAt) : 'Pending'}
              </AppText>
            </View>
          </View>
          
          <View style={[styles.timelineConnector, order.completedAt ? styles.completedConnector : {}]} />
          
          <View style={styles.timelineItem}>
            <View style={[styles.timelineDot, order.completedAt ? styles.completedDot : {}]} />
            <View style={styles.timelineContent}>
              <AppText style={styles.timelineTitle}>Completed</AppText>
              <AppText style={styles.timelineTime}>
                {order.completedAt ? formatDateTime(order.completedAt) : 'Pending'}
              </AppText>
            </View>
          </View>
        </View>
      </View>
      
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
              <RatingStars
                rating={rating}
                size={36}
                onRatingChange={setRating}
              />
            </View>
            
            <View style={styles.ratingActions}>
              <Button
                title="Cancel"
                onPress={() => setShowRatingModal(false)}
                variant="outline"
                style={styles.ratingCancelButton}
              />
              <Button
                title="Submit"
                onPress={handleRateOrder}
                style={styles.ratingSubmitButton}
              />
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
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.white,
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
  header: {
    padding: 16,
    backgroundColor: colors.white,
  },
  orderStatusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderIdText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  dateText: {
    fontSize: 14,
    color: colors.textLight,
  },
  card: {
    backgroundColor: colors.white,
    marginTop: 16,
    padding: 16,
  },
  dishContainer: {
    flexDirection: 'row',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dishImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  dishInfo: {
    flex: 1,
    marginLeft: 12,
  },
  dishName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  dishPrice: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 8,
  },
  totalPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
  },
  sellerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sellerInfo: {
    flex: 1,
  },
  sellerLabel: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 4,
  },
  sellerName: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
  },
  deliveryContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  deliveryMethod: {
    marginBottom: 8,
  },
  deliveryLabel: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 4,
  },
  deliveryValue: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
  },
  deliveryAddress: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    marginLeft: 8,
    lineHeight: 20,
  },
  paymentContainer: {
    paddingTop: 12,
  },
  paymentLabel: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 4,
  },
  paymentValue: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
  },
  groupLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: designTokens.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: designTokens.spacing.md,
  },
  groupLineText: {
    flex: 1,
    gap: 2,
  },
  groupLineName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  groupLineMeta: {
    fontSize: 12,
    color: colors.textLight,
  },
  groupLineAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  groupTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: designTokens.spacing.md,
  },
  groupTotalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  groupTotalValue: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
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
  timelineConnector: {
    width: 2,
    height: 24,
    backgroundColor: colors.border,
    marginLeft: 7,
  },
  completedConnector: {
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
});