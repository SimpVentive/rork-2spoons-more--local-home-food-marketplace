import React from 'react';
import { useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Share,
  Linking,
  Platform,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  User,
  Bell,
  ShoppingBag,
  Wallet,
  LogOut,
  ChefHat,
  Route,
  FileText,
  HelpCircle,
  Star,
  Share2,
  PlusCircle,
  Search,
  TrendingUp,
  Shield,
  Home,
  RefreshCw,
  QrCode,
} from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import colors from '@/constants/colors';
import { typography } from '@/constants/typography';
import { spacing } from '@/constants/spacing';
import { useAuth } from '@/hooks/useAuth';
import { ConfirmModal } from "@/components/ConfirmModal";

export default function MoreScreen() {
  const { user, logout, userPreference, switchRole } = useAuthStore();
  const { signOut, isSigningIn } = useAuth();
  const router = useRouter();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = () => setShowLogoutConfirm(true);

  const performLogout = async () => {
    setShowLogoutConfirm(false);
    try {
      await signOut();
      router.replace("/(auth)/welcome" as never);
    } catch (error) {
      console.error("Logout error:", error);
      router.replace("/(auth)/welcome" as never);
    }
  };
  /*const handleLogout = () => {
    if (Platform.OS === "web") {
      const confirmed = window.confirm("Are you sure you want to logout?");
      if (confirmed) {
        performLogout();
      }
    }
    else{
      Alert.alert(
        "Logout",
        "Are you sure you want to logout?",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Logout",
            style: "destructive",
            onPress: async () => {
              try {
                await signOut();

                // Navigate only after auth state is cleared
                router.replace("/(auth)/welcome" as never);
              } catch (error) {
                console.error("Logout error:", error);

                // Still send user to auth screen
                router.replace("/(auth)/welcome" as never);
              }
            },
          },
        ]
      );
    }
  };*/

  const handleSwitchRole = async () => {
    try {
      await switchRole();
    } catch (error) {
      Alert.alert('Error', 'Failed to switch role. Please try again.');
    }
  };
  
  const handleShareApp = async () => {
    try {
      if (Platform.OS === 'web') {
        if (navigator.share) {
          await navigator.share({
            title: 'Home Food App',
            text: 'Check out this amazing home food app! Get delicious homemade food from local chefs.',
            url: 'https://homefood.app',
          });
        } else {
          const url = 'https://homefood.app';
          const text = 'Check out this amazing home food app! Get delicious homemade food from local chefs.';
          const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
          window.open(shareUrl, '_blank');
        }
        return;
      }
      
      const shareOptions = {
        message: Platform.OS === 'ios' 
          ? 'Check out this amazing home food app! Get delicious homemade food from local chefs.'
          : 'Check out this amazing home food app! Get delicious homemade food from local chefs. Download now: https://homefood.app',
        title: 'Home Food App',
        ...(Platform.OS === 'ios' && {
          url: 'https://homefood.app',
        }),
      };
      
      await Share.share(shareOptions);
    } catch (error: any) {
      console.error('Share error:', error);
      Alert.alert(
        'Share Failed', 
        'Unable to share the app at this time. Please try again later.',
        [{ text: 'OK' }]
      );
    }
  };
  
  const handleRateApp = async () => {
    try {
      if (Platform.OS === 'web') {
        Alert.alert(
          'Rate Our App',
          'Thank you for your interest! Please visit our app on the App Store or Google Play Store to leave a rating.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      const appStoreUrl = Platform.select({
        ios: 'https://apps.apple.com/app/id123456789',
        android: 'market://details?id=com.homefood.app',
        default: 'https://homefood.app',
      });
      
      const fallbackUrl = Platform.select({
        ios: 'https://apps.apple.com/app/id123456789',
        android: 'https://play.google.com/store/apps/details?id=com.homefood.app',
        default: 'https://homefood.app',
      });
      
      try {
        if (appStoreUrl) {
          const supported = await Linking.canOpenURL(appStoreUrl);
          if (supported) {
            await Linking.openURL(appStoreUrl);
          } else if (fallbackUrl) {
            await Linking.openURL(fallbackUrl);
          }
        }
      } catch (linkingError) {
        Alert.alert(
          'Rate Our App',
          'Thank you for using our app! Please visit your device\'s app store to rate us.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Rate app error:', error);
    }
  };
  
  const isSeller = user?.isChef || userPreference?.type === 'seller';
  
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.profileSection}>
          <Image
            source={{ uri: user?.profileImage || 'https://images.unsplash.com/photo-1511367461989-f85a21fda167' }}
            style={styles.profileImage}
            contentFit="cover"
          />
          <View style={styles.profileInfo}>
            <AppText style={styles.userName}>{user?.name || 'Guest'}</AppText>
            <AppText style={styles.userEmail}>{user?.email || ''}</AppText>
            <View style={styles.userTypeContainer}>
              <AppText style={styles.userType}>
                {isSeller ? 'Seller Account' : 'Buyer Account'}
              </AppText>
            </View>
          </View>
        </View>
        
        <TouchableOpacity 
          style={styles.switchRoleButton}
          onPress={handleSwitchRole}
        >
          <RefreshCw size={16} color={colors.white} />
          <AppText style={styles.switchRoleText}>
            Switch to {isSeller ? 'Buyer' : 'Seller'}
          </AppText>
        </TouchableOpacity>
      </View>
      
      <View style={styles.menuSection}>
        <AppText style={styles.menuSectionTitle}>Quick Access</AppText>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => router.push('/scan' as any)}
        >
          <QrCode size={22} color={colors.primary} />
          <AppText style={styles.menuItemText}>Scan QR Code</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => router.push('/(tabs)/search' as never)}
        >
          <Search size={22} color={colors.primary} />
          <AppText style={styles.menuItemText}>Search</AppText>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => router.push('/(tabs)/notifications' as never)}
        >
          <Bell size={22} color={colors.primary} />
          <AppText style={styles.menuItemText}>Notifications</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => router.push('/edit-profile' as never)}
        >
          <User size={22} color={colors.primary} />
          <AppText style={styles.menuItemText}>Edit Profile</AppText>
        </TouchableOpacity>
      </View>
      
      {isSeller && (
        <View style={styles.menuSection}>
          <AppText style={styles.menuSectionTitle}>Business Tools</AppText>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/(tabs)/create' as never)}
          >
            <PlusCircle size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Create Listing</AppText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/(tabs)/analytics' as any)}
          >
            <TrendingUp size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Analytics</AppText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/seller-onboarding' as any)}
          >
            <ChefHat size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Seller Settings</AppText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push('/seller-profile-setup' as any)}
          >
            <FileText size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Complete Seller Profile</AppText>
          </TouchableOpacity>
        </View>
      )}
      
      {!isSeller && (
        <View style={styles.menuSection}>
          <AppText style={styles.menuSectionTitle}>Discover</AppText>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/' as any)}
          >
            <Home size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Home</AppText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/(tabs)/route-settings' as any)}
          >
            <Route size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Route Settings</AppText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/(tabs)/orders' as any)}
          >
            <ShoppingBag size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>My Orders</AppText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.menuItem}
            onPress={() => router.push('/(tabs)/finances' as any)}
          >
            <Wallet size={22} color={colors.secondary} />
            <AppText style={styles.menuItemText}>Wallet & Payments</AppText>
          </TouchableOpacity>
        </View>
      )}
      
      <View style={styles.menuSection}>
        <AppText style={styles.menuSectionTitle}>Support</AppText>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => router.push('/file-complaint' as any)}
        >
          <FileText size={22} color={colors.warning} />
          <AppText style={styles.menuItemText}>File a Complaint</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => Alert.alert('Help & Support', 'Our support team is available 24/7. Please email us at support@homefood.com or call us at +1-800-123-4567.')}
        >
          <HelpCircle size={22} color={colors.warning} />
          <AppText style={styles.menuItemText}>Help & Support</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={handleRateApp}
        >
          <Star size={22} color={colors.warning} />
          <AppText style={styles.menuItemText}>Rate App</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={handleShareApp}
        >
          <Share2 size={22} color={colors.warning} />
          <AppText style={styles.menuItemText}>Share App</AppText>
        </TouchableOpacity>
      </View>
      
      <View style={styles.menuSection}>
        <AppText style={styles.menuSectionTitle}>Legal & Privacy</AppText>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => Alert.alert('Privacy Policy', 'View our privacy policy at homefood.com/privacy')}
        >
          <Shield size={22} color={colors.textLight} />
          <AppText style={styles.menuItemText}>Privacy Policy</AppText>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => Alert.alert('Terms of Service', 'View our terms at homefood.com/terms')}
        >
          <FileText size={22} color={colors.textLight} />
          <AppText style={styles.menuItemText}>Terms of Service</AppText>
        </TouchableOpacity>
      </View>
      
      <TouchableOpacity 
        style={styles.logoutButton}
        onPress={handleLogout}
      >
        <LogOut size={22} color={colors.error} />
        <AppText style={styles.logoutText}>Logout</AppText>
      </TouchableOpacity>
      
      <AppText style={styles.versionText}>Version 1.0.0</AppText>
      <ConfirmModal
  visible={showLogoutConfirm}
  title="Logout"
  message="Are you sure you want to logout?"
  confirmText="Logout"
  destructive
  onConfirm={performLogout}
  onCancel={() => setShowLogoutConfirm(false)}
/>
    </ScrollView>
    
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    backgroundColor: colors.white,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  profileImage: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.border,
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 8,
  },
  userTypeContainer: {
    backgroundColor: `${colors.primary}20`,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  userType: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },
  switchRoleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  switchRoleText: {
    color: colors.white,
    fontWeight: '600',
    marginLeft: 8,
  },
  menuSection: {
    backgroundColor: colors.white,
    marginTop: 16,
    paddingVertical: 8,
  },
  menuSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textLight,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuItemText: {
    fontSize: 16,
    color: colors.text,
    marginLeft: 16,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    marginTop: 16,
    marginHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.error,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.error,
    marginLeft: 8,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textLight,
    marginTop: 24,
    marginBottom: 40,
  },
});