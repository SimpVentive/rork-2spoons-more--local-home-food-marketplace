import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { AppText } from '@/components/ui/AppText';
import colors from '@/constants/colors';
import designTokens from '@/constants/design-tokens';

export interface OrderMapPoint {
  latitude: number;
  longitude: number;
  label: string;
}

interface OrderMapProps {
  chef?: OrderMapPoint;
  destination?: OrderMapPoint;
}

// The native map is not available on web; show the points as text instead.
export default function OrderMap({ chef, destination }: OrderMapProps) {
  const points = [chef, destination].filter((point): point is OrderMapPoint => !!point);
  if (points.length === 0) return null;

  return (
    <View style={styles.wrap}>
      {points.map((point) => (
        <View key={point.label} style={styles.row}>
          <MapPin size={16} color={colors.primary} />
          <AppText style={styles.text}>
            {point.label}: {point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    minHeight: 96,
    borderRadius: designTokens.radius.xl,
    backgroundColor: colors.border,
    padding: designTokens.spacing.lg,
    justifyContent: 'center',
    gap: designTokens.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.sm,
  },
  text: {
    fontSize: 13,
    color: colors.text,
  },
});
