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

const CLOSED: OrderStatus[] = ['delivered', 'completed', 'canceled', 'cancelled', 'refunded'];

export function isClosedStatus(status: OrderStatus): boolean {
  return CLOSED.includes(status);
}

export function formatEta(pickupIso: string, now: number = Date.now()): string {
  const minutes = Math.round((new Date(pickupIso).getTime() - now) / 60000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes <= 0) return 'any moment';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** The buyer's most recent group (or single order) that is still in progress. */
export function findActiveBuyerGroup(orders: Order[], buyerId: string): Order[] | null {
  const mine = orders.filter((order) => order.buyerId === buyerId);
  const groups = new Map<string, Order[]>();
  mine.forEach((order) => {
    const key = order.orderGroupId ?? `single-${order.id}`;
    groups.set(key, [...(groups.get(key) ?? []), order]);
  });
  const active = Array.from(groups.values()).filter((group) => !isClosedStatus(getGroupStatus(group)));
  if (active.length === 0) return null;
  return active.sort(
    (a, b) => Math.max(...b.map((o) => new Date(o.createdAt).getTime())) - Math.max(...a.map((o) => new Date(o.createdAt).getTime()))
  )[0];
}
