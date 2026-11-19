import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ShoppingBag, ChevronRight } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import { cartCount, cartSubtotal, useCartStore } from '@/store/cart-store';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

interface CartBarProps {
  bottomOffset: number;
}

export function CartBar({ bottomOffset }: CartBarProps) {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const count = cartCount(items);
  if (count === 0) return null;

  const subtotal = cartSubtotal(items);

  return (
    <View style={[styles.host, { bottom: bottomOffset }]} pointerEvents="box-none">
      <PressableScale
        style={styles.bar}
        onPress={() => router.push('/cart' as never)}
        accessibilityRole="button"
        accessibilityLabel={`View cart, ${count} items, ₹${subtotal}`}
      >
        <View style={styles.iconWrap}>
          <ShoppingBag size={18} color={colors.white} />
        </View>
        <AppText style={styles.label} numberOfLines={1}>
          View cart · {count} {count === 1 ? 'item' : 'items'} · ₹{subtotal}
        </AppText>
        <ChevronRight size={18} color={colors.white} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: designTokens.spacing.lg,
    right: designTokens.spacing.lg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.md,
    backgroundColor: colors.primary,
    borderRadius: designTokens.radius.lg,
    paddingVertical: designTokens.spacing.md,
    paddingHorizontal: designTokens.spacing.lg,
    ...designTokens.shadows.md,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: designTokens.colors.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
});

export default CartBar;
