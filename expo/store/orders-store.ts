import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { Order, OrderStatus, DeliveryMethod, PaymentMethod } from '@/types';
import { isCancelledStatus } from '@/utils/orderGroup';
import { useAuthStore } from './auth-store';
import { useNotificationsStore } from './notifications-store';
import { zustandStorage } from '@/lib/storage';

interface OrdersState {
  orders: Order[];
  isLoading: boolean;
  error: string | null;
  fetchOrders: () => Promise<void>;
  getOrderById: (id: string) => Order | undefined;
  getBuyerOrders: (buyerId: string) => Order[];
  getSellerOrders: (sellerId: string) => Order[];
  createOrder: (orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => Promise<Order>;
  updateOrderStatus: (id: string, status: OrderStatus) => Promise<Order>;
  cancelOrder: (id: string, reason: string) => Promise<Order>;
  updateOrdersStatus: (ids: string[], status: OrderStatus) => Promise<void>;
  cancelOrders: (ids: string[], reason: string, actor: 'buyer' | 'seller') => Promise<number>;
  requestRefund: (id: string, reason: string) => Promise<Order>;
  rateOrder: (id: string, rating: number, comment?: string) => Promise<Order>;
  subscribeToOrders: () => () => void;
  placeOrder: (orderData: {
    buyerId: string;
    sellerId: string;
    listingId: string;
    listingSnapshot: any;
    quantity: number;
    totalPrice: number;
    deliveryAddress: string;
    deliveryMethod: DeliveryMethod;
    paymentMethod: PaymentMethod;
    deliveryInstructions?: string;
    pickupTime?: string;
    orderGroupId?: string;
    deliveryLat?: number;
    deliveryLng?: number;
  }) => Promise<Order>;
}

function rowToOrder(row: Record<string, unknown>): Order {
  return {
    id: row.id as string,
    orderGroupId: (row.order_group_id as string | null) || undefined,
    deliveryLat: (row.delivery_lat as number | null) ?? undefined,
    deliveryLng: (row.delivery_lng as number | null) ?? undefined,
    listingId: row.listing_id as string,
    buyerId: row.buyer_id as string,
    sellerId: row.seller_id as string,
    dishName: row.dish_name as string,
    quantity: (row.quantity as number) || 1,
    totalPrice: row.total_price as number,
    status: (row.status as Order['status']) || 'pending',
    pickupTime: (row.pickup_time as string) || new Date().toISOString(),
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || new Date().toISOString(),
    buyerName: (row.buyer_name as string) || '',
    buyerPhone: (row.buyer_phone as string) || '',
    sellerName: (row.seller_name as string) || '',
    sellerPhone: (row.seller_phone as string) || '',
    sellerAddress: (row.seller_address as string) || '',
    paymentMethod: (row.payment_method as string) || 'cash',
    notes: row.notes as string | undefined,
    rating: row.rating as number | undefined,
    reviewComment: row.review_comment as string | undefined,
    isRated: (row.is_rated as boolean) || false,
    listingSnapshot: row.listing_snapshot as Order['listingSnapshot'],
    cancelledAt: row.cancelled_at as string | undefined,
    deliveryAddress: row.delivery_address as string | undefined,
    deliveryInstructions: row.delivery_instructions as string | undefined,
    paymentStatus: row.payment_status as string | undefined,
    acceptedAt: row.accepted_at as string | undefined,
    readyAt: row.ready_at as string | undefined,
    deliveredAt: row.delivered_at as string | undefined,
    completedAt: row.completed_at as string | undefined,
    deliveryMethod: row.delivery_method as string | undefined,
  };
}

export const useOrdersStore = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: [],
      isLoading: false,
      error: null,

      fetchOrders: async () => {
        try {
          set({ isLoading: true, error: null });
          const user = useAuthStore.getState().user;
          if (!user) {
            set({ isLoading: false });
            return;
          }

          // Fetch orders where user is buyer or seller
          const query = supabase
            .from('orders')
            .select('*');

          const { data, error } = await (
            user.isAdmin
              ? query
              : query.or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
          ).order('created_at', { ascending: false });
          /*const { data, error } = await supabase
            .from('orders')
            .select('*')
            .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
            .order('created_at', { ascending: false });*/

          if (error) {
            console.error('Fetch orders error:', error.message);
            set({ error: error.message, isLoading: false });
            return;
          }

          set({ orders: (data || []).map(rowToOrder), isLoading: false });
        } catch (error) {
          console.error('Fetch orders error:', error);
          set({ error: 'Failed to fetch orders', isLoading: false });
        }
      },

      getOrderById: (id) => get().orders.find(o => o.id === id),
      getBuyerOrders: (buyerId) => get().orders.filter(o => o.buyerId === buyerId),
      getSellerOrders: (sellerId) => get().orders.filter(o => o.sellerId === sellerId),

      createOrder: async (orderData) => {
        try {
          set({ isLoading: true, error: null });

          const { data, error } = await supabase
            .from('orders')
            .insert({
              listing_id: orderData.listingId,
              buyer_id: orderData.buyerId,
              seller_id: orderData.sellerId,
              dish_name: orderData.dishName,
              quantity: orderData.quantity,
              total_price: orderData.totalPrice,
              status: 'pending',
              pickup_time: orderData.pickupTime,
              buyer_name: orderData.buyerName,
              buyer_phone: orderData.buyerPhone,
              seller_name: orderData.sellerName,
              seller_phone: orderData.sellerPhone,
              seller_address: orderData.sellerAddress,
              delivery_address: orderData.deliveryAddress,
              delivery_instructions: orderData.deliveryInstructions,
              delivery_method: orderData.deliveryMethod,
              payment_method: orderData.paymentMethod,
              payment_status: 'pending',
              listing_snapshot: orderData.listingSnapshot,
            })
            .select()
            .single();

          if (error) {
            console.error('Create order error:', error.message);
            set({ error: error.message, isLoading: false });
            throw error;
          }

          const newOrder = rowToOrder(data);
          set(state => ({ orders: [...state.orders, newOrder], isLoading: false }));
          return newOrder;
        } catch (error) {
          console.error('Create order error:', error);
          set({ error: 'Failed to create order', isLoading: false });
          throw error;
        }
      },

      placeOrder: async (orderData) => {
        try {
          set({ isLoading: true, error: null });

          const now = new Date().toISOString();
          const buyerUser = useAuthStore.getState().user;

          // Fetch seller profile to get phone and address
          const { data: sellerData } = await supabase
            .from('profiles')
            .select('phone, address')
            .eq('id', orderData.sellerId)
            .single();

          const { data, error } = await supabase
            .from('orders')
            .insert({
              listing_id: orderData.listingId,
              buyer_id: orderData.buyerId,
              seller_id: orderData.sellerId,
              dish_name: orderData.listingSnapshot?.dishName || '',
              quantity: orderData.quantity,
              total_price: orderData.totalPrice,
              status: 'pending',
              pickup_time: orderData.pickupTime ?? now,
              order_group_id: orderData.orderGroupId ?? null,
              delivery_lat: orderData.deliveryLat ?? null,
              delivery_lng: orderData.deliveryLng ?? null,
              buyer_name: buyerUser?.name || '',
              buyer_phone: buyerUser?.phone || '',
              seller_name: orderData.listingSnapshot?.sellerName || '',
              seller_phone: sellerData?.phone || '',
              seller_address: sellerData?.address || '',
              delivery_address: orderData.deliveryAddress,
              delivery_instructions: orderData.deliveryInstructions,
              delivery_method: orderData.deliveryMethod,
              payment_method: orderData.paymentMethod,
              payment_status: 'pending',
              listing_snapshot: orderData.listingSnapshot,
            })
            .select()
            .single();

          if (error) {
            console.error('Place order error:', error.message);
            set({ error: error.message, isLoading: false });
            throw error;
          }

          const newOrder = rowToOrder(data);
          set(state => ({ orders: [...state.orders, newOrder], isLoading: false }));

          // Send notification to seller
          try {
            await useNotificationsStore.getState().addNotification({
              userId: orderData.sellerId,
              title: '🛒 New Order Received!',
              message: `${buyerUser?.name || 'A customer'} ordered ${orderData.listingSnapshot?.dishName || 'your dish'}`,
              type: 'order',
              relatedId: newOrder.id,
              data: { orderId: newOrder.id, buyerName: buyerUser?.name, dishName: orderData.listingSnapshot?.dishName },
              isRead: false,
            });
          } catch (notifError) {
            console.error('Error sending seller notification:', notifError);
          }

          // Send notification to buyer
          try {
            await useNotificationsStore.getState().addNotification({
              userId: orderData.buyerId,
              title: '✅ Order Placed Successfully!',
              message: `Your order for ${orderData.listingSnapshot?.dishName || 'the dish'} has been placed. Waiting for seller confirmation.`,
              type: 'order',
              relatedId: newOrder.id,
              data: { orderId: newOrder.id, sellerName: orderData.listingSnapshot?.sellerName },
              isRead: false,
            });
          } catch (notifError) {
            console.error('Error sending buyer notification:', notifError);
          }

          return newOrder;
        } catch (error) {
          console.error('Place order error:', error);
          set({ error: 'Failed to place order', isLoading: false });
          throw error;
        }
      },

      updateOrderStatus: async (id, status) => {
        try {
          set({ isLoading: true, error: null });

          const now = new Date().toISOString();

          /*
          * Map UI status to DB status.
          *
          * pending
          *    ↓
          * confirmed
          *    ↓
          * ready
          *    ↓
          * delivered
          *    ↓
          * completed
          */
          let mappedStatus: Order['status'];

          switch (status) {
            case 'accepted':
              mappedStatus = 'confirmed';
              break;

            case 'confirmed':
              mappedStatus = 'confirmed';
              break;

            case 'ready':
              mappedStatus = 'ready';
              break;

            case 'delivered':
              mappedStatus = 'delivered';
              break;

            case 'completed':
              mappedStatus = 'completed';
              break;

            case 'canceled':
              mappedStatus = 'cancelled';
              break;

            default:
              mappedStatus = status as Order['status'];
          }

          /*
          * Basic status update
          */
          const dbUpdates: Record<string, unknown> = {
            status: mappedStatus,
            updated_at: now,
          };

          /*
          * Update the correct timeline timestamp.
          */
          switch (mappedStatus) {
            case 'confirmed':
              dbUpdates.accepted_at = now;
              break;

            case 'ready':
              dbUpdates.ready_at = now;
              break;

            case 'delivered':
              dbUpdates.delivered_at = now;
              break;

            case 'completed':
              dbUpdates.completed_at = now;
              break;

            case 'cancelled':
              dbUpdates.cancelled_at = now;
              break;
          }

          console.log('Updating order:', id);
          console.log('Status:', status);
          console.log('Mapped status:', mappedStatus);
          console.log('DB updates:', dbUpdates);

          /*
          * Update Supabase
          */
          const { data, error } = await supabase
            .from('orders')
            .update(dbUpdates)
            .eq('id', id)
            .select()
            .single();

          if (error) {
            console.error(
              'Update order status error:',
              error.message
            );

            set({
              error: error.message,
              isLoading: false,
            });

            throw error;
          }

          if (!data) {
            throw new Error(
              'Order was not returned after update'
            );
          }

          /*
          * Update Zustand state.
          */
          const state = get();

          const orderIndex = state.orders.findIndex(
            order => order.id === id
          );

          if (orderIndex === -1) {
            throw new Error('Order not found');
          }

          /*
          * Convert database snake_case fields
          * to your frontend camelCase fields.
          */
          const updatedOrder: Order = {
            ...state.orders[orderIndex],

            status: mappedStatus,

            acceptedAt:
              data.accepted_at ??
              state.orders[orderIndex].acceptedAt,

            readyAt:
              data.ready_at ??
              state.orders[orderIndex].readyAt,

            deliveredAt:
              data.delivered_at ??
              state.orders[orderIndex].deliveredAt,

            completedAt:
              data.completed_at ??
              state.orders[orderIndex].completedAt,

            cancelledAt:
              data.cancelled_at ??
              state.orders[orderIndex].cancelledAt,

            updatedAt:
              data.updated_at ??
              now,
          };

          const updatedOrders = [...state.orders];

          updatedOrders[orderIndex] = updatedOrder;

          set({ orders: updatedOrders, isLoading: false, error: null });

          // Send notification to buyer about status change
          try {
            const statusMessages: Record<string, { title: string; message: string }> = {
              confirmed: {
                title: '✅ Order Confirmed!',
                message: 'The seller has confirmed your order. Get ready to pick it up!'
              },
              ready: {
                title: '🎉 Order Ready for Pickup!',
                message: 'Your order is ready! Head over to the seller to pick it up.'
              },
              completed: {
                title: '✨ Order Completed!',
                message: 'Thank you for your order! Please rate your experience.'
              },
              cancelled: {
                title: '❌ Order Cancelled',
                message: 'Your order has been cancelled.'
              },
            };

            const statusMsg = statusMessages[mappedStatus];
            if (statusMsg && updatedOrder.buyerId) {
              await useNotificationsStore.getState().addNotification({
                userId: updatedOrder.buyerId,
                title: statusMsg.title,
                message: statusMsg.message,
                type: 'order',
                relatedId: id,
                data: { orderId: id, status: mappedStatus },
                isRead: false,
              });
            }
          } catch (notifError) {
            console.error('Error sending status notification:', notifError);
          }

          return updatedOrder;

        } catch (error) {
          console.error(
            'Update order status error:',
            error
          );

          set({
            error: 'Failed to update order',
            isLoading: false,
          });

          throw error;
        }
      },
      updateOrdersStatus: async (ids, status) => {
        if (ids.length === 0) return;
        const now = new Date().toISOString();
        const dbStatus = (status === 'accepted' ? 'confirmed' : status === 'canceled' ? 'cancelled' : status) as Order['status'];
        const timestampColumn: Partial<Record<Order['status'], { column: string; key: 'acceptedAt' | 'readyAt' | 'deliveredAt' | 'completedAt' | 'cancelledAt' }>> = {
          confirmed: { column: 'accepted_at', key: 'acceptedAt' },
          ready: { column: 'ready_at', key: 'readyAt' },
          delivered: { column: 'delivered_at', key: 'deliveredAt' },
          completed: { column: 'completed_at', key: 'completedAt' },
          cancelled: { column: 'cancelled_at', key: 'cancelledAt' },
        };
        const stamp = timestampColumn[dbStatus];
        const dbUpdates: Record<string, unknown> = { status: dbStatus, updated_at: now };
        if (stamp) dbUpdates[stamp.column] = now;

        const { error } = await supabase
          .from('orders')
          .update(dbUpdates)
          .in('id', ids)
          .not('status', 'in', '(cancelled,canceled,refunded)');
        if (error) {
          set({ error: error.message });
          throw error;
        }

        const targets = get().orders.filter((order) => ids.includes(order.id) && !isCancelledStatus(order.status));
        set((state) => ({
          orders: state.orders.map((order) =>
            ids.includes(order.id) && !isCancelledStatus(order.status)
              ? { ...order, status: dbStatus, updatedAt: now, ...(stamp ? { [stamp.key]: now } : {}) }
              : order
          ),
        }));

        const first = targets[0];
        const messages: Partial<Record<OrderStatus, { title: string; body: string }>> = {
          confirmed: { title: '✅ Order Confirmed!', body: 'The seller has confirmed your order.' },
          preparing: { title: '👨‍🍳 Preparing Your Order', body: 'The kitchen has started cooking your order.' },
          ready: { title: '🎉 Order Ready for Pickup!', body: 'Your order is ready to collect.' },
          completed: { title: '✨ Order Completed!', body: 'Thank you for your order! Please rate your experience.' },
        };
        const message = messages[dbStatus];
        if (first && message) {
          try {
            await useNotificationsStore.getState().addNotification({
              userId: first.buyerId,
              title: message.title,
              message: message.body,
              type: 'order',
              relatedId: first.id,
              data: { orderIds: targets.map((order) => order.id), status: dbStatus },
              isRead: false,
            });
          } catch (notifError) {
            console.error('Error sending status notification:', notifError);
          }
        }
      },

      cancelOrders: async (ids, reason, actor) => {
        const now = new Date().toISOString();
        const targets = get().orders.filter((order) => ids.includes(order.id) && !isCancelledStatus(order.status));
        if (targets.length === 0) return 0;

        const { error } = await supabase
          .from('orders')
          .update({ status: 'cancelled', notes: reason, cancelled_at: now, updated_at: now })
          .in('id', targets.map((order) => order.id));
        if (error) {
          set({ error: error.message });
          throw error;
        }

        const stillReserved = targets.filter(
          (order) => order.status !== 'delivered' && order.status !== 'completed'
        );
        const releases = await Promise.allSettled(
          stillReserved.map((order) =>
            supabase.rpc('release_stock', { p_listing_id: order.listingId, p_qty: order.quantity })
          )
        );
        const failedReleases = releases.filter(
          (result) => result.status === 'rejected' || result.value.error
        ).length;
        if (failedReleases > 0) {
          console.error(`cancelOrders: ${failedReleases} stock release(s) failed for`, ids);
        }

        set((state) => ({
          orders: state.orders.map((order) =>
            targets.some((target) => target.id === order.id)
              ? { ...order, status: 'cancelled' as const, notes: reason, cancelledAt: now, updatedAt: now }
              : order
          ),
        }));

        const first = targets[0];
        const recipient = actor === 'seller' ? first.buyerId : first.sellerId;
        const title = actor === 'seller' ? '❌ Order Cancelled' : '❌ Order Cancelled by Buyer';
        const body =
          actor === 'seller'
            ? `The seller cancelled your order. Reason: ${reason}`
            : `A buyer cancelled their order. Reason: ${reason}`;
        try {
          await useNotificationsStore.getState().addNotification({
            userId: recipient,
            title,
            message: body,
            type: 'order',
            relatedId: first.id,
            data: { orderIds: targets.map((order) => order.id), reason },
            isRead: false,
          });
        } catch (notifError) {
          console.error('Error sending cancellation notification:', notifError);
        }
        return failedReleases;
      },

      subscribeToOrders: () => {
        const channel = supabase
          .channel('orders-changes')
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'orders',
            },
            (payload) => {
              const updatedRow = payload.new;
              const state = get();
              const orderIndex = state.orders.findIndex(o => o.id === updatedRow.id);

              if (orderIndex === -1) {
                // Order not in local state (e.g. new order for this user) — refetch
                get().fetchOrders();
                return;
              }

              const updatedOrder = rowToOrder(updatedRow);
              const updatedOrders = [...state.orders];
              updatedOrders[orderIndex] = updatedOrder;

              set({ orders: updatedOrders });
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'orders',
            },
            (payload) => {
              // New order created (e.g. buyer places one) — refetch to respect buyer/seller filter
              get().fetchOrders();
            }
          )
          .subscribe();

        // return unsubscribe function
        return () => {
          supabase.removeChannel(channel);
        };
      },
      cancelOrder: async (id:any, reason:any) => {
        try {
          set({ isLoading: true, error: null });
          const now = new Date().toISOString();

          const { error } = await supabase
            .from('orders')
            .update({ status: 'cancelled', notes: reason, cancelled_at: now, updated_at: now })
            .eq('id', id);

          if (error) {
            console.error('Cancel order error:', error.message);
            set({ error: error.message, isLoading: false });
            throw error;
          }

          const state = get();
          const orderIndex = state.orders.findIndex(o => o.id === id);
          if (orderIndex === -1) throw new Error('Order not found');

          const updatedOrder = { ...state.orders[orderIndex], status: 'cancelled' as const, notes: reason, cancelledAt: now, updatedAt: now };
          const updatedOrders = [...state.orders];
          updatedOrders[orderIndex] = updatedOrder;

          set({ orders: updatedOrders, isLoading: false });

          // Send cancellation notification to buyer
          try {
            await useNotificationsStore.getState().addNotification({
              userId: updatedOrder.buyerId,
              title: '❌ Order Cancelled',
              message: `Your order has been cancelled. Reason: ${reason}`,
              type: 'order',
              relatedId: id,
              data: { orderId: id, reason },
              isRead: false,
            });
          } catch (notifError) {
            console.error('Error sending cancellation notification:', notifError);
          }

          return updatedOrder;
        } catch (error) {
          console.error('Cancel order error:', error);
          set({ error: 'Failed to cancel order', isLoading: false });
          throw error;
        }
      },

      requestRefund: async (id:any, reason:any) => {
        try {
          set({ isLoading: true, error: null });
          const now = new Date().toISOString();

          const { error } = await supabase
            .from('orders')
            .update({ status: 'cancelled', notes: `Refund requested: ${reason}`, updated_at: now })
            .eq('id', id);

          if (error) {
            console.error('Request refund error:', error.message);
            set({ error: error.message, isLoading: false });
            throw error;
          }

          const state = get();
          const orderIndex = state.orders.findIndex(o => o.id === id);
          if (orderIndex === -1) throw new Error('Order not found');

          const updatedOrder = { ...state.orders[orderIndex], status: 'cancelled' as const, notes: `Refund requested: ${reason}`, updatedAt: now };
          const updatedOrders = [...state.orders];
          updatedOrders[orderIndex] = updatedOrder;

          set({ orders: updatedOrders, isLoading: false });
          return updatedOrder;
        } catch (error) {
          console.error('Request refund error:', error);
          set({ error: 'Failed to request refund', isLoading: false });
          throw error;
        }
      },

      rateOrder: async (id: string, rating: number, comment?: string) => {
        try {
          set({ isLoading: true, error: null });
          const order = get().orders.find((item) => item.id === id);
          const user = useAuthStore.getState().user;

          if (!order) throw new Error('Order not found');
          if (!user || order.buyerId !== user.id) throw new Error('Only the buyer can rate this order');

          const groupOrders = order.orderGroupId
            ? get().orders.filter((item) => item.orderGroupId === order.orderGroupId)
            : [order];
          if (groupOrders.some((item) => item.isRated)) throw new Error('This order has already been rated');

          const liveOrders = groupOrders.filter((item) => !isCancelledStatus(item.status));
          if (liveOrders.length === 0) throw new Error('Cancelled orders cannot be rated');
          if (liveOrders.some((item) => !['delivered', 'completed'].includes(item.status))) {
            throw new Error('Only delivered orders can be rated');
          }
          if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            throw new Error('Rating must be between 1 and 5');
          }

          const now = new Date().toISOString();
          const ratedIds = liveOrders.map((item) => item.id);

          const { error } = await supabase
            .from('orders')
            .update({ rating, review_comment: comment || '', is_rated: true, updated_at: now })
            .in('id', ratedIds);

          if (error) {
            console.error('Rate order error:', error.message);
            set({ error: error.message, isLoading: false });
            throw error;
          }

          const state = get();
          const updatedOrders = state.orders.map((item) =>
            ratedIds.includes(item.id)
              ? { ...item, rating, reviewComment: comment || '', isRated: true, updatedAt: now }
              : item
          );
          const updatedOrder = updatedOrders.find((item) => item.id === id) ?? order;

          set({ orders: updatedOrders, isLoading: false });
          return updatedOrder;
        } catch (error) {
          console.error('Rate order error:', error);
          set({ error: 'Failed to rate order', isLoading: false });
          throw error;
        }
      },
      reset: () => set({ orders: [] }),
    }),
    {
      name: 'orders-storage',
      storage: zustandStorage,
    }
  )
);
