import { useCartStore, cartCount } from '@/store/cart-store';

// Height of the floating cart bar plus its gap above the tab bar.
export const CART_BAR_INSET = 76;

export function useCartBarInset(): number {
  const count = useCartStore((state) => cartCount(state.items));
  return count > 0 ? CART_BAR_INSET : 0;
}

export default useCartBarInset;
