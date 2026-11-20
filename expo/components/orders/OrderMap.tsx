import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import colors from '@/constants/colors';

export interface OrderMapPoint {
  latitude: number;
  longitude: number;
  label: string;
}

interface OrderMapProps {
  chef?: OrderMapPoint;
  destination?: OrderMapPoint;
}

function regionFor(points: OrderMapPoint[]): Region {
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.01, (maxLat - minLat) * 1.8),
    longitudeDelta: Math.max(0.01, (maxLng - minLng) * 1.8),
  };
}

export default function OrderMap({ chef, destination }: OrderMapProps) {
  const points = [chef, destination].filter((point): point is OrderMapPoint => !!point);
  if (points.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={regionFor(points)} scrollEnabled={false} zoomEnabled={false}>
        {points.map((point) => (
          <Marker
            key={point.label}
            coordinate={{ latitude: point.latitude, longitude: point.longitude }}
            title={point.label}
            pinColor={point === chef ? colors.primary : colors.secondary}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 180,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
});
