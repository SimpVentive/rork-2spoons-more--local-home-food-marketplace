import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { MapPin, Clock, Plus, Edit3, Trash2, CheckCircle, MapIcon } from 'lucide-react-native';
import designTokens from '@/constants/design-tokens';
import { useThemeColors } from '@/utils/theme';
import { PickupLocation } from '@/types';
import LocationPicker from './LocationPicker';

interface PickupLocationManagerProps {
  locations: PickupLocation[];
  onAddLocation: (location: PickupLocation) => void;
  onEditLocation: (location: PickupLocation) => void;
  onDeleteLocation: (locationId: string) => void;
  onSetPrimary?: (locationId: string) => void;
  primaryLocationId?: string;
}

export const PickupLocationManager: React.FC<PickupLocationManagerProps> = ({
  locations,
  onAddLocation,
  onEditLocation,
  onDeleteLocation,
  onSetPrimary,
  primaryLocationId,
}) => {
  const colors = useThemeColors();
  const [editingLocation, setEditingLocation] = useState<PickupLocation | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const handleDeleteLocation = (locationId: string) => {
    Alert.alert(
      'Delete Location',
      'Are you sure you want to remove this pickup location?',
      [
        { text: 'Cancel', onPress: () => {}, style: 'cancel' },
        {
          text: 'Delete',
          onPress: () => onDeleteLocation(locationId),
          style: 'destructive',
        },
      ]
    );
  };

  const handleEditLocation = (location: PickupLocation) => {
    setEditingLocation(location);
    setShowLocationPicker(true);
  };

  const handleSaveLocation = (selected: {
    latitude: number;
    longitude: number;
    address: string;
  }) => {
    const now = new Date().toISOString();
    const fullAddress =
      selected.address.trim() ||
      `${selected.latitude.toFixed(6)}, ${selected.longitude.toFixed(6)}`;
    const location: PickupLocation = {
      id: editingLocation?.id ?? `pickup_${Date.now()}`,
      listingId: editingLocation?.listingId ?? '',
      type: editingLocation?.type ?? 'custom',
      name: editingLocation?.name ?? `Pickup Point ${locations.length + 1}`,
      address: {
        street: editingLocation?.address.street || fullAddress,
        city: editingLocation?.address.city || '',
        state: editingLocation?.address.state || '',
        zipCode: editingLocation?.address.zipCode || '',
        country: editingLocation?.address.country || '',
        fullAddress,
      },
      coordinates: {
        latitude: selected.latitude,
        longitude: selected.longitude,
      },
      googleMapsUrl: `https://maps.google.com/?q=${selected.latitude},${selected.longitude}`,
      pickupTimeStart: editingLocation?.pickupTimeStart ?? '09:00',
      pickupTimeEnd: editingLocation?.pickupTimeEnd ?? '18:00',
      instructions: editingLocation?.instructions,
      isAvailable: editingLocation?.isAvailable ?? true,
      createdAt: editingLocation?.createdAt ?? now,
      updatedAt: now,
    };

    if (editingLocation) {
      onEditLocation(location);
    } else {
      onAddLocation(location);
    }
    setShowLocationPicker(false);
    setEditingLocation(null);
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      home: '🏠 Home',
      custom: '📍 Custom Location',
      restaurant: '🍽️ Restaurant',
      other: '📌 Other',
    };
    return labels[type] || type;
  };

  const getTypeColor = (type: string) => {
    const typeColors: Record<string, string> = {
      home: designTokens.colors.primary,
      custom: designTokens.colors.secondary,
      restaurant: designTokens.colors.info,
      other: designTokens.colors.textLight,
    };
    return typeColors[type] || colors.primary;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <AppText style={[styles.title, { color: colors.text }]}>📍 Pickup Locations</AppText>
        <AppText style={[styles.subtitle, { color: colors.textLight }]}>
          Add multiple pickup points for your listing
        </AppText>
      </View>

      {/* Locations List */}
      {locations.length > 0 ? (
        <ScrollView style={styles.locationsList} showsVerticalScrollIndicator={false}>
          {locations.map((location, index) => (
            <View
              key={location.id}
              style={[
                styles.locationCard,
                {
                  backgroundColor: colors.card,
                  borderColor:
                    primaryLocationId === location.id ? designTokens.colors.primary : colors.border,
                  borderWidth: primaryLocationId === location.id ? 2 : 1,
                },
              ]}
            >
              {/* Primary Badge */}
              {primaryLocationId === location.id && (
                <View style={styles.primaryBadge}>
                  <CheckCircle size={14} color={designTokens.colors.white} />
                  <AppText style={styles.primaryBadgeText}>Primary</AppText>
                </View>
              )}

              {/* Location Type & Name */}
              <View style={styles.locationHeader}>
                <AppText style={[styles.locationType, { color: getTypeColor(location.type) }]}>
                  {getTypeLabel(location.type)}
                </AppText>
                <AppText style={[styles.locationName, { color: colors.text }]}>{location.name}</AppText>
              </View>

              {/* Address */}
              <View style={styles.infoRow}>
                <MapPin size={16} color={colors.textLight} />
                <AppText style={[styles.infoText, { color: colors.text }]}>
                  {location.address.fullAddress}
                </AppText>
              </View>

              {/* Time Window */}
              <View style={styles.infoRow}>
                <Clock size={16} color={colors.textLight} />
                <AppText style={[styles.infoText, { color: colors.text }]}>
                  {location.pickupTimeStart} - {location.pickupTimeEnd}
                </AppText>
              </View>

              {/* Instructions (if any) */}
              {location.instructions && (
                <View style={styles.instructionsBox}>
                  <AppText style={[styles.instructionsLabel, { color: colors.textLight }]}>
                    Instructions:
                  </AppText>
                  <AppText style={[styles.instructionsText, { color: colors.text }]}>
                    {location.instructions}
                  </AppText>
                </View>
              )}

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                {onSetPrimary && primaryLocationId !== location.id && (
                  <TouchableOpacity
                    style={[styles.actionButton, styles.setAsPrimaryButton]}
                    onPress={() => onSetPrimary(location.id)}
                    accessible={true}
                    accessibilityLabel={`Set ${location.name} as primary`}
                  >
                    <AppText style={styles.setAsPrimaryText}>Set as Primary</AppText>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.actionButton, styles.editButton]}
                  onPress={() => handleEditLocation(location)}
                  accessible={true}
                  accessibilityLabel={`Edit ${location.name}`}
                >
                  <Edit3 size={16} color={designTokens.colors.primary} />
                  <AppText style={[styles.actionButtonText, { color: designTokens.colors.primary }]}>
                    Edit
                  </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.deleteButton]}
                  onPress={() => handleDeleteLocation(location.id)}
                  accessible={true}
                  accessibilityLabel={`Delete ${location.name}`}
                >
                  <Trash2 size={16} color={designTokens.colors.error} />
                  <AppText style={[styles.actionButtonText, { color: designTokens.colors.error }]}>
                    Delete
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.emptyState, { backgroundColor: colors.background }]}>
          <MapIcon size={48} color={colors.textLight} />
          <AppText style={[styles.emptyStateText, { color: colors.text }]}>
            No pickup locations added yet
          </AppText>
          <AppText style={[styles.emptyStateSubtext, { color: colors.textLight }]}>
            Add at least one location to enable orders
          </AppText>
        </View>
      )}

      {/* Add Button */}
      <TouchableOpacity
        style={[styles.addButton, { backgroundColor: designTokens.colors.primary }]}
        onPress={() => {
          setEditingLocation(null);
          setShowLocationPicker(true);
        }}
        accessible={true}
        accessibilityLabel="Add new pickup location"
        accessibilityRole="button"
      >
        <Plus size={20} color={designTokens.colors.white} />
        <AppText style={styles.addButtonText}>Add Pickup Location</AppText>
      </TouchableOpacity>

      {showLocationPicker && (
        <LocationPicker
          visible={showLocationPicker}
          initialLocation={
            editingLocation
              ? {
                  latitude: editingLocation.coordinates.latitude,
                  longitude: editingLocation.coordinates.longitude,
                  address: editingLocation.address.fullAddress,
                }
              : undefined
          }
          onLocationSelect={handleSaveLocation}
          onClose={() => {
            setShowLocationPicker(false);
            setEditingLocation(null);
          }}
          title={editingLocation ? 'Edit Pickup Location' : 'Add Pickup Location'}
          showRoute={false}
          routeStart={null}
          routeEnd={null}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: designTokens.spacing.lg,
  },

  header: {
    marginBottom: designTokens.spacing.lg,
  },

  title: {
    fontSize: designTokens.typography.size.lg,
    fontWeight: designTokens.typography.weight.bold,
    marginBottom: designTokens.spacing.xs,
  },

  subtitle: {
    fontSize: designTokens.typography.size.sm,
    fontWeight: designTokens.typography.weight.normal,
  },

  locationsList: {
    marginBottom: designTokens.spacing.lg,
    maxHeight: 400,
  },

  locationCard: {
    borderRadius: designTokens.radius.lg,
    padding: designTokens.spacing.lg,
    marginBottom: designTokens.spacing.md,
    ...designTokens.shadows.md,
  },

  primaryBadge: {
    position: 'absolute',
    top: designTokens.spacing.md,
    right: designTokens.spacing.md,
    backgroundColor: designTokens.colors.primary,
    paddingHorizontal: designTokens.spacing.md,
    paddingVertical: designTokens.spacing.xs,
    borderRadius: designTokens.radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: designTokens.spacing.xs,
  },

  primaryBadgeText: {
    color: designTokens.colors.white,
    fontSize: designTokens.typography.size.xs,
    fontWeight: designTokens.typography.weight.bold,
  },

  locationHeader: {
    marginBottom: designTokens.spacing.md,
    paddingRight: designTokens.spacing['2xl'],
  },

  locationType: {
    fontSize: designTokens.typography.size.sm,
    fontWeight: designTokens.typography.weight.semibold,
    marginBottom: designTokens.spacing.xs,
  },

  locationName: {
    fontSize: designTokens.typography.size.base,
    fontWeight: designTokens.typography.weight.bold,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: designTokens.spacing.sm,
    marginBottom: designTokens.spacing.sm,
  },

  infoText: {
    fontSize: designTokens.typography.size.sm,
    flex: 1,
  },

  instructionsBox: {
    backgroundColor: 'rgba(0,0,0,0.02)',
    padding: designTokens.spacing.md,
    borderRadius: designTokens.radius.md,
    marginTop: designTokens.spacing.md,
    marginBottom: designTokens.spacing.md,
  },

  instructionsLabel: {
    fontSize: designTokens.typography.size.xs,
    fontWeight: designTokens.typography.weight.bold,
    marginBottom: designTokens.spacing.xs,
  },

  instructionsText: {
    fontSize: designTokens.typography.size.sm,
  },

  actionButtons: {
    flexDirection: 'row',
    gap: designTokens.spacing.sm,
    marginTop: designTokens.spacing.md,
  },

  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: designTokens.spacing.md,
    borderRadius: designTokens.radius.md,
    gap: designTokens.spacing.xs,
  },

  editButton: {
    borderWidth: 1,
    borderColor: designTokens.colors.primary,
    backgroundColor: 'transparent',
  },

  deleteButton: {
    borderWidth: 1,
    borderColor: designTokens.colors.error,
    backgroundColor: 'transparent',
  },

  setAsPrimaryButton: {
    backgroundColor: designTokens.colors.secondary,
  },

  actionButtonText: {
    fontSize: designTokens.typography.size.sm,
    fontWeight: designTokens.typography.weight.semibold,
  },

  setAsPrimaryText: {
    fontSize: designTokens.typography.size.sm,
    fontWeight: designTokens.typography.weight.semibold,
    color: designTokens.colors.white,
  },

  emptyState: {
    alignItems: 'center',
    paddingVertical: designTokens.spacing['3xl'],
    marginVertical: designTokens.spacing.lg,
    borderRadius: designTokens.radius.lg,
  },

  emptyStateText: {
    fontSize: designTokens.typography.size.base,
    fontWeight: designTokens.typography.weight.semibold,
    marginTop: designTokens.spacing.md,
  },

  emptyStateSubtext: {
    fontSize: designTokens.typography.size.sm,
    marginTop: designTokens.spacing.sm,
  },

  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: designTokens.spacing.lg,
    borderRadius: designTokens.radius.lg,
    gap: designTokens.spacing.md,
    marginTop: designTokens.spacing.md,
  },

  addButtonText: {
    color: designTokens.colors.white,
    fontSize: designTokens.typography.size.base,
    fontWeight: designTokens.typography.weight.bold,
  },

});

export default PickupLocationManager;
