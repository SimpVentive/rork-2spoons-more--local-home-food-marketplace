import { useCartStore, cartCount } from '@/store/cart-store';
import { useAuthStore } from '@/store/auth-store';
import { useOrdersStore } from '@/store/orders-store';
import { ACTIVE_ORDER_PILL_GAP, ACTIVE_ORDER_PILL_HEIGHT } from '@/components/orders/ActiveOrderPill';
import { findActiveBuyerGroup } from '@/utils/orderGroup';

// Height of the floating cart bar plus its gap above the tab bar.
export const CART_BAR_INSET = 76;

/** Bottom space that floating tab-bar bars (cart and active order) cover. */
export function useCartBarInset(): number {
  const count = useCartStore((state) => cartCount(state.items));
  const user = useAuthStore((state) => state.user);
  const orders = useOrdersStore((state) => state.orders);
  const hasActiveOrder = !!user && !user.isChef && !!findActiveBuyerGroup(orders, user.id);

  return (count > 0 ? CART_BAR_INSET : 0) + (hasActiveOrder ? ACTIVE_ORDER_PILL_HEIGHT + ACTIVE_ORDER_PILL_GAP : 0);
}

export default useCartBarInset;
