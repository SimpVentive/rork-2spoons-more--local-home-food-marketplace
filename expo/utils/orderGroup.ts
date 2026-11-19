import type { Order, OrderStatus } from '@/types';

const CANCELLED: OrderStatus[] = ['canceled', 'cancelled', 'refunded'];

const PROGRESS: Partial<Record<OrderStatus, number>> = {
  pending: 0,
  accepted: 1,
  confirmed: 1,
  preparing: 2,
  ready: 3,
  in_delivery: 4,
  delivered: 5,
  completed: 6,
};

export function isCancelledStatus(status: OrderStatus): boolean {
  return CANCELLED.includes(status);
}

/**
 * One status for a group of orders.
 * - Completed only when every order is completed.
 * - Cancelled only when every order is cancelled.
 * - Otherwise the least advanced live order, so a group never looks further along than its slowest dish.
 */
export function getGroupStatus(orders: Order[]): OrderStatus {
  if (orders.length === 0) return 'pending';
  if (orders.every((order) => order.status === 'completed')) return 'completed';
  const live = orders.filter((order) => !isCancelledStatus(order.status));
  if (live.length === 0) return 'cancelled';

  const slowest = live.reduce((min, order) => {
    const rank = PROGRESS[order.status] ?? 0;
    const minRank = PROGRESS[min.status] ?? 0;
    return rank < minRank ? order : min;
  });
  // A completed dish inside a group that is not finished yet reads as delivered.
  return slowest.status === 'completed' ? 'delivered' : slowest.status;
}
