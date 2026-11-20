import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { PressableScale } from '@/components/ui/PressableScale';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

export interface ReorderSummary {
  added: number;
  skipped: string[];
  priceChanges: string[];
}

interface ReorderSummarySheetProps {
  visible: boolean;
  summary: ReorderSummary | null;
  onViewCart: () => void;
  onClose: () => void;
}

export function ReorderSummarySheet({ visible, summary, onViewCart, onClose }: ReorderSummarySheetProps) {
  if (!summary) return null;
  const canViewCart = summary.added > 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />
          <AppText style={styles.title}>
            {summary.added > 0
              ? `Added ${summary.added} ${summary.added === 1 ? 'dish' : 'dishes'} to your cart`
              : 'Nothing could be added'}
          </AppText>

          {summary.skipped.length > 0 && (
            <View style={styles.section}>
              <AppText style={styles.sectionTitle}>Not added</AppText>
              {summary.skipped.map((line) => (
                <AppText key={line} style={styles.line}>
                  {line}
                </AppText>
              ))}
            </View>
          )}

          {summary.priceChanges.length > 0 && (
            <View style={styles.section}>
              <AppText style={styles.sectionTitle}>Price changed</AppText>
              {summary.priceChanges.map((line) => (
                <AppText key={line} style={styles.line}>
                  {line}
                </AppText>
              ))}
            </View>
          )}

          <PressableScale
            style={[styles.primary, !canViewCart && styles.primaryMuted]}
            onPress={canViewCart ? onViewCart : onClose}
            accessibilityRole="button"
          >
            <AppText style={styles.primaryText}>{canViewCart ? 'View cart' : 'Close'}</AppText>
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
  section: {
    gap: designTokens.spacing.xs,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textLight,
    textTransform: 'uppercase',
  },
  line: {
    fontSize: 15,
    color: colors.text,
  },
  primary: {
    marginTop: designTokens.spacing.md,
    backgroundColor: colors.primary,
    borderRadius: designTokens.radius.lg,
    paddingVertical: designTokens.spacing.lg,
    alignItems: 'center',
  },
  primaryMuted: {
    backgroundColor: colors.text,
  },
  primaryText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
});

export default ReorderSummarySheet;
