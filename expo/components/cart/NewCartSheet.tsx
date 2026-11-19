import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

interface NewCartSheetProps {
  visible: boolean;
  currentChefName: string;
  newChefName: string;
  onReplace: () => void;
  onKeep: () => void;
}

export function NewCartSheet({ visible, currentChefName, newChefName, onReplace, onKeep }: NewCartSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onKeep}>
      <Pressable style={styles.overlay} onPress={onKeep} accessibilityLabel="Keep current cart">
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <AppText style={styles.title}>Start a new cart?</AppText>
          <AppText style={styles.body}>
            Your cart has dishes from {currentChefName}. You can only order from one chef at a time.
            Replace the cart with this dish from {newChefName}?
          </AppText>
          <PressableScale style={styles.primary} onPress={onReplace} accessibilityRole="button">
            <AppText style={styles.primaryText}>Replace cart</AppText>
          </PressableScale>
          <PressableScale style={styles.secondary} onPress={onKeep} accessibilityRole="button">
            <AppText style={styles.secondaryText}>Keep current</AppText>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: designTokens.colors.overlayModal,
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: designTokens.radius['2xl'],
    borderTopRightRadius: designTokens.radius['2xl'],
    padding: designTokens.spacing['2xl'],
    paddingBottom: designTokens.spacing['4xl'],
    gap: designTokens.spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: designTokens.spacing.sm,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textLight,
  },
  primary: {
    marginTop: designTokens.spacing.md,
    backgroundColor: colors.primary,
    borderRadius: designTokens.radius.lg,
    paddingVertical: designTokens.spacing.lg,
    alignItems: 'center',
  },
  primaryText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  secondary: {
    borderRadius: designTokens.radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: designTokens.spacing.lg,
    alignItems: 'center',
  },
  secondaryText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default NewCartSheet;
