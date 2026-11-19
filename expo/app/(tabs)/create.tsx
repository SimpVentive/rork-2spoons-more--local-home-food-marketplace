import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Stack } from 'expo-router';
import { Camera, ChefHat, Clock, DollarSign, FileText, Image as ImageIcon, MapPin, Plus, Tag, Utensils, PlusCircle } from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import Button from '@/components/Button';
import colors from '@/constants/colors';
import { typography } from '@/constants/typography';
import { spacing } from '@/constants/spacing';

export default function CreateScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isVerifiedSeller = user?.isChef === true && user.fssaiStatus === 'approved';

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  
  const handleOptionSelect = (option: string) => {
    setSelectedOption(option);
    
    switch (option) {
      case 'food':
        if (isVerifiedSeller) {
          router.push('/create-listing' as any);
        }
        break;
      case 'scan':
        console.log("Navigating to scan screen from create");
        router.push('/scan' as any);
        break;
      case 'order':
        Alert.alert('Coming Soon', 'This feature will be available soon!');
        break;
      default:
        break;
    }
  };

  const handleScanQR = () => {
    console.log("Navigating to scan screen from quick action");
    try {
      router.push('/scan' as any);
    } catch (error) {
      console.error("Navigation error:", error);
      Alert.alert('Error', 'Failed to open QR scanner. Please try again.');
    }
  };
  
  return (
    <>
      <Stack.Screen options={{ 
        title: 'Create',
        headerTitleStyle: {
          fontWeight: '700',
        },
        headerRight: () => isVerifiedSeller ? (
          <TouchableOpacity 
            onPress={() => router.push('/create-listing' as any)}
            style={styles.headerButton}
          >
            <PlusCircle size={24} color={colors.primary} />
          </TouchableOpacity>
        ) : null,
      }} />
      
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 120 + insets.bottom + 20 }
        ]}
      >
        <AppText style={styles.title}>What would you like to create?</AppText>
        
        <View style={styles.optionsContainer}>
          <TouchableOpacity
            style={[
              styles.option,
              selectedOption === 'food' && styles.selectedOption,
              !isVerifiedSeller && styles.disabledOption,
            ]}
            disabled={!isVerifiedSeller}
            onPress={() => handleOptionSelect('food')}
          >
            <View style={[styles.iconContainer, { backgroundColor: isVerifiedSeller ? '#E3F2FD' : colors.background }]}>
              <ChefHat size={24} color={isVerifiedSeller ? '#1976D2' : colors.textLight} />
            </View>
            <AppText style={[styles.optionTitle, !isVerifiedSeller && styles.disabledText]}>Food Listing</AppText>
            <AppText style={styles.optionDescription}>
              {isVerifiedSeller
                ? 'Create a new food listing to sell your homemade dishes'
                : 'Available after your seller profile and documents are approved'}
            </AppText>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.option, selectedOption === 'scan' && styles.selectedOption]}
            onPress={() => handleOptionSelect('scan')}
          >
            <View style={[styles.iconContainer, { backgroundColor: '#E8F5E9' }]}>
              <Camera size={24} color="#43A047" />
            </View>
            <AppText style={styles.optionTitle}>Scan QR Code</AppText>
            <AppText style={styles.optionDescription}>
              Scan a QR code to quickly access orders or listings
            </AppText>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.option, selectedOption === 'order' && styles.selectedOption]}
            onPress={() => handleOptionSelect('order')}
          >
            <View style={[styles.iconContainer, { backgroundColor: '#FFF3E0' }]}>
              <FileText size={24} color="#EF6C00" />
            </View>
            <AppText style={styles.optionTitle}>Create Order</AppText>
            <AppText style={styles.optionDescription}>
              Manually create an order for a customer (coming soon)
            </AppText>
          </TouchableOpacity>
        </View>
        
        <View style={styles.quickActionsContainer}>
          <AppText style={styles.sectionTitle}>Quick Actions</AppText>
          
          <View style={styles.quickActions}>
            <TouchableOpacity 
              style={[styles.quickAction, !isVerifiedSeller && styles.disabledQuickAction]}
              disabled={!isVerifiedSeller}
              onPress={() => router.push('/create-listing' as any)}
            >
              <Plus size={20} color={isVerifiedSeller ? colors.primary : colors.textLight} />
              <AppText style={[styles.quickActionText, !isVerifiedSeller && styles.disabledText]}>New Listing</AppText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.quickAction}
              onPress={handleScanQR}
            >
              <Camera size={20} color={colors.primary} />
              <AppText style={styles.quickActionText}>Scan QR</AppText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.quickAction}
              onPress={() => {
                console.log("Quick action - Analytics pressed");
                router.push('/analytics' as any);
              }}
            >
              <Tag size={20} color={colors.primary} />
              <AppText style={styles.quickActionText}>Analytics</AppText>
            </TouchableOpacity>
          </View>
        </View>
        
        <View style={styles.tipsContainer}>
          <AppText style={styles.sectionTitle}>Tips for Success</AppText>
          
          <View style={styles.tipCard}>
            <View style={styles.tipIconContainer}>
              <ImageIcon size={20} color="#FFFFFF" />
            </View>
            <View style={styles.tipContent}>
              <AppText style={styles.tipTitle}>Use High-Quality Images</AppText>
              <AppText style={styles.tipDescription}>
                Clear, well-lit photos of your food increase sales by up to 40%
              </AppText>
            </View>
          </View>
          
          <View style={styles.tipCard}>
            <View style={[styles.tipIconContainer, { backgroundColor: '#9C27B0' }]}>
              <DollarSign size={20} color="#FFFFFF" />
            </View>
            <View style={styles.tipContent}>
              <AppText style={styles.tipTitle}>Price Competitively</AppText>
              <AppText style={styles.tipDescription}>
                Research similar dishes in your area to set the right price point
              </AppText>
            </View>
          </View>
          
          <View style={styles.tipCard}>
            <View style={[styles.tipIconContainer, { backgroundColor: '#43A047' }]}>
              <Clock size={20} color="#FFFFFF" />
            </View>
            <View style={styles.tipContent}>
              <AppText style={styles.tipTitle}>Set Realistic Timings</AppText>
              <AppText style={styles.tipDescription}>
                Be clear about preparation time and availability windows
              </AppText>
            </View>
          </View>
          
          <View style={styles.tipCard}>
            <View style={[styles.tipIconContainer, { backgroundColor: '#EF6C00' }]}>
              <Utensils size={20} color="#FFFFFF" />
            </View>
            <View style={styles.tipContent}>
              <AppText style={styles.tipTitle}>Detailed Descriptions</AppText>
              <AppText style={styles.tipDescription}>
                Include ingredients, spice levels, and any special preparation methods
              </AppText>
            </View>
          </View>
          
          <View style={styles.tipCard}>
            <View style={[styles.tipIconContainer, { backgroundColor: '#1976D2' }]}>
              <MapPin size={20} color="#FFFFFF" />
            </View>
            <View style={styles.tipContent}>
              <AppText style={styles.tipTitle}>Accurate Location</AppText>
              <AppText style={styles.tipDescription}>
                Set your exact location for better visibility to nearby customers
              </AppText>
            </View>
          </View>
        </View>
        
        <Button
          title="Create New Food Listing"
          onPress={() => router.push('/create-listing' as any)}
          disabled={!isVerifiedSeller}
          style={styles.createButton}
        />

        {!isVerifiedSeller && (
          <TouchableOpacity
            style={styles.setupLink}
            onPress={() => router.push('/seller-profile-setup' as any)}
          >
            <FileText size={18} color={colors.primary} />
            <AppText style={styles.setupLinkText}>Complete Seller Profile</AppText>
          </TouchableOpacity>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 120, // Increased padding to avoid tab bar overlap
  },
  headerButton: {
    padding: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 24,
  },
  optionsContainer: {
    gap: 16,
    marginBottom: 32,
  },
  option: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.1)',
      },
    }),
  },
  selectedOption: {
    borderColor: colors.primary,
    backgroundColor: `${colors.primary}10`,
  },
  disabledOption: {
    opacity: 0.62,
  },
  disabledText: {
    color: colors.textLight,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  optionDescription: {
    fontSize: 14,
    color: colors.textLight,
    lineHeight: 20,
  },
  quickActionsContainer: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 16,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickAction: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    width: '30%',
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.1)',
      },
    }),
  },
  quickActionText: {
    fontSize: 14,
    color: colors.text,
    marginTop: 8,
  },
  disabledQuickAction: {
    opacity: 0.55,
  },
  tipsContainer: {
    marginBottom: 32,
  },
  tipCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.1)',
      },
    }),
  },
  tipIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  tipDescription: {
    fontSize: 14,
    color: colors.textLight,
    lineHeight: 20,
  },
  createButton: {
    marginTop: 16,
    marginBottom: 32,
  },
  setupLink: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: -24,
    marginBottom: spacing.lg,
  },
  setupLinkText: {
    color: colors.primary,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
  },
});