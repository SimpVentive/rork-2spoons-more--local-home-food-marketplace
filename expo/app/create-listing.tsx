import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Switch,
} from 'react-native';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { AppText } from '@/components/ui/AppText';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useToast } from '@/hooks/useToast';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { 
  Camera, 
  MapPin, 
  Clock, 
  Calendar, 
  Leaf, 
  Trash2, 
  Plus,
  Utensils,
  Package,
  AlertTriangle,
} from 'lucide-react-native';
import { useAuthStore } from '@/store/auth-store';
import { useListingsStore } from '@/store/listings-store';
import Input from '@/components/Input';
import Button from '@/components/Button';
import LocationPicker from '@/components/LocationPicker';
import SubscriptionModal from '@/components/SubscriptionModal';
import { PickupLocationManager } from '@/components/PickupLocationManager';
import { CODPaymentSetup } from '@/components/CODPaymentSetup';
import colors from '@/constants/colors';
import { CUISINE_TYPES, PACKAGING_TYPES, SOUTH_INDIAN_SUBCUISINES, SOUTH_INDIAN_CUISINES_FLAT } from '@/mocks/data';
import { PickupLocation, CODDetails } from '@/types';
import { uploadImage } from '@/lib/image-upload';

// Lunchbox image from Unsplash (online URL instead of local asset)
const LUNCHBOX_IMAGE_URL = "https://images.unsplash.com/photo-1576866209830-589e1bfbaa4d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80";

interface LunchBoxItem {
  id: string;
  name: string;
  description: string;
  quantity: string;
  image: string;
}

export default function CreateListingScreen() {
  const { user, checkPostingEligibility, incrementPostCount } = useAuthStore();
  const { addListing, updateListing, getListingById, fetchListings, isLoading } = useListingsStore();
  const router = useRouter();
  const toast = useToast();
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const isEditing = !!editId;
  const listingToEdit = editId ? getListingById(editId) : undefined;
  const prefilledRef = useRef(false);

  useEffect(() => {
    if (isEditing && !listingToEdit) {
      fetchListings();
    }
  }, [editId]);

  useEffect(() => {
    if (!listingToEdit || prefilledRef.current) return;
    prefilledRef.current = true;

    if (user && listingToEdit.sellerId !== user.id) {
      Alert.alert('Not allowed', 'Only the seller can edit this listing.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
      return;
    }

    setListingImage(listingToEdit.image);
    setFormData(prev => ({
      ...prev,
      dishName: listingToEdit.dishName,
      description: listingToEdit.description,
      image: listingToEdit.image,
      quantity: String(listingToEdit.availableQuantity),
      servings: String(listingToEdit.servings),
      price: String(listingToEdit.price),
      packaging: listingToEdit.packaging,
      availableFrom: new Date(listingToEdit.availableFrom),
      availableUntil: new Date(listingToEdit.availableUntil),
      cuisineType: listingToEdit.cuisineType,
      subcuisineType: listingToEdit.subcuisineType ?? '',
      isVegetarian: listingToEdit.isVegetarian,
      isLunchBox: listingToEdit.isLunchBox ?? false,
      lunchBoxItems: listingToEdit.lunchBoxItems ?? [],
      pickupLocation: {
        latitude: listingToEdit.location.latitude,
        longitude: listingToEdit.location.longitude,
        address: listingToEdit.address,
      },
      useDefaultAddress: false,
    }));
  }, [listingToEdit?.id, user?.id]);
  
  const [formData, setFormData] = useState({
    dishName: '',
    description: '',
    image: '',
    quantity: '',
    servings: '2',
    price: '',
    packaging: '',
    availableFrom: new Date(),
    availableUntil: new Date(new Date().getTime() + 24 * 60 * 60 * 1000), // Default to 24 hours from now
    cuisineType: user?.cuisineTypes[0] || '',
    subcuisineType: '',
    isVegetarian: true,
    isLunchBox: false,
    lunchBoxItems: [] as LunchBoxItem[],
    pickupLocation: {
      latitude: user?.location?.latitude || 0,
      longitude: user?.location?.longitude || 0,
      address: user?.address || '',
    },
    useDefaultAddress: true,
    pickupLocations: [] as PickupLocation[],
    paymentMethod: 'prepaid' as 'prepaid' | 'cod' | 'both',
    codDetails: undefined as CODDetails | undefined,
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showUntilPicker, setShowUntilPicker] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [listingImage, setListingImage] = useState('');
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [showSubcuisines, setShowSubcuisines] = useState(false);
  const [availableSubcuisines, setAvailableSubcuisines] = useState<string[]>([]);
  const [isImageLoading, setIsImageLoading] = useState(false);

  useEffect(() => {
    if (user && !user.isChef) {
      Alert.alert(
        'Seller Account Required',
        'Only seller accounts can create listings.',
        [{ text: 'Go Back', onPress: () => router.back(), style: 'cancel' }]
      );
      return;
    }

    if (user?.isChef && user.fssaiStatus !== 'approved') {
      Alert.alert(
        'Seller Verification Required',
        user.fssaiStatus === 'rejected'
          ? 'Your FSSAI verification was rejected. Please re-upload your certificate to reapply.'
          : 'Your seller account is pending verification. Admin will review your FSSAI certificate shortly.',
        [
          {
            text: 'Go Back',
            onPress: () => router.back(),
            style: 'cancel'
          },
          {
            text: 'Complete Profile',
            onPress: () => router.push('/seller-profile-setup' as any),
          },
        ]
      );
      return;
    }

    // Check if user is eligible to post
    if (user && !isEditing) {
      const eligibility = checkPostingEligibility();
      if (!eligibility.eligible) {
        Alert.alert(
          'Subscription Required',
          eligibility.message,
          [
            { text: 'Cancel', onPress: () => router.back() },
            { text: 'Subscribe', onPress: () => setShowSubscriptionModal(true) }
          ]
        );
      }
    }

    // Set default pickup location when user changes
    if (user && formData.useDefaultAddress) {
      setFormData(prev => ({
        ...prev,
        pickupLocation: {
          latitude: user.location?.latitude || 0,
          longitude: user.location?.longitude || 0,
          address: user.address || '',
        },
      }));
    }
  }, [user]);

  useEffect(() => {
    // Update available subcuisines when cuisine type changes
    if (formData.cuisineType && Object.keys(SOUTH_INDIAN_SUBCUISINES).includes(formData.cuisineType)) {
      setShowSubcuisines(true);
      setAvailableSubcuisines(
        SOUTH_INDIAN_SUBCUISINES[formData.cuisineType as keyof typeof SOUTH_INDIAN_SUBCUISINES] || []
      );
    } else {
      setShowSubcuisines(false);
      setAvailableSubcuisines([]);
      setFormData(prev => ({ ...prev, subcuisineType: '' }));
    }
  }, [formData.cuisineType]);
  
  const updateFormData = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };
  
  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (formData.isLunchBox) {
      // Validate lunch box
      if (formData.lunchBoxItems.length === 0) {
        newErrors.lunchBoxItems = 'Please add at least one item to your lunch box';
      } else {
        // Check if all lunch box items have required fields
        const invalidItems = formData.lunchBoxItems.filter(
          item => !item.name.trim() || !item.quantity.trim()
        );
        
        if (invalidItems.length > 0) {
          newErrors.lunchBoxItems = 'All lunch box items must have a name and quantity';
        }
      }
    } else {
      // Validate regular dish
      if (!formData.dishName.trim()) {
        newErrors.dishName = 'Dish name is required';
      }
      
      if (listingImage.trim() === '') {
        newErrors.image = 'Please add an image of your dish';
      }
    }
    
    if (!formData.quantity.trim()) {
      newErrors.quantity = 'Quantity is required';
    } else if (isNaN(Number(formData.quantity)) || Number(formData.quantity) <= 0) {
      newErrors.quantity = 'Please enter a valid quantity';
    } else if (Number(formData.quantity) > 4) {
      newErrors.quantity = 'Maximum quantity allowed is 4';
    }
    
    if (!formData.price.trim()) {
      newErrors.price = 'Price is required';
    } else if (isNaN(Number(formData.price)) || Number(formData.price) <= 0) {
      newErrors.price = 'Please enter a valid price';
    }
    
    if (!formData.packaging) {
      newErrors.packaging = 'Please select packaging type';
    }
    
    if (!formData.cuisineType) {
      newErrors.cuisineType = 'Please select cuisine type';
    }
    
    if (formData.availableUntil <= formData.availableFrom) {
      newErrors.availableUntil = 'Expiry time must be after available time';
    }
    
    if (!formData.pickupLocation.address) {
      newErrors.pickupLocation = 'Pickup location is required';
    }

    if (formData.pickupLocations.length === 0) {
      newErrors.pickupLocations = 'Please add at least one pickup location';
    }

    if (formData.paymentMethod === 'cod' || formData.paymentMethod === 'both') {
      if (!formData.codDetails) {
        newErrors.codDetails = 'COD settings are required when COD is enabled';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Please allow access to your photo library to upload images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsImageLoading(true);
        try {
          // Upload image to Supabase Storage
          const publicUrl = await uploadImage(result.assets[0].uri, 'listings');
          updateFormData('image', publicUrl);
          setListingImage(publicUrl);
          Alert.alert('Success', 'Image uploaded successfully');
        } catch (uploadError) {
          console.error('Error uploading image:', uploadError);
          Alert.alert('Error', 'Failed to upload image. Please try again.');
        } finally {
          setIsImageLoading(false);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };
  
  /*const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Please allow access to your photo library to upload images.');
        return;
      }
      
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      
      if (!result.canceled && result.assets && result.assets.length > 0) {
        updateFormData('image', result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };*/
  
  const pickLunchBoxItemImage = async (itemId: string) => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Please allow access to your photo library to upload images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsImageLoading(true);
        try {
          // Upload image to Supabase Storage
          const lunchBoxImageUrl = await uploadImage(result.assets[0].uri, 'listings');
          const updatedItems = formData.lunchBoxItems.map(item => {
            if (item.id === itemId) {
              return { ...item, image: lunchBoxImageUrl };
            }
            return item;
          });
          
          updateFormData('lunchBoxItems', updatedItems);
          Alert.alert('Success', 'Image uploaded successfully');
        } catch (uploadError) {
          console.error('Error uploading image:', uploadError);
          Alert.alert('Error', 'Failed to upload image. Please try again.');
        } finally {
          setIsImageLoading(false);
        }
        
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };
  
  const saveListingEdits = async () => {
    if (!editId || !listingToEdit) return;

    const total = parseInt(formData.quantity, 10);
    const priceNum = parseFloat(formData.price);
    if (isNaN(total) || isNaN(priceNum)) {
      toast.show('Please enter a valid quantity and price', 'error');
      return;
    }

    const sold = listingToEdit.availableQuantity - listingToEdit.remainingQuantity;
    if (total < sold) {
      toast.show(`${sold} already reserved — minimum is ${sold}`, 'error');
      return;
    }

    const pickupLoc = formData.pickupLocation;
    const imageUrl = formData.isLunchBox
      ? (formData.lunchBoxItems[0]?.image || listingToEdit.image)
      : (listingImage || formData.image || listingToEdit.image);
    const startIso = formData.availableFrom.toISOString();

    try {
      await updateListing(editId, {
        dishName: formData.isLunchBox ? 'Lunch Box' : (formData.dishName || 'Homemade Dish'),
        description: formData.description || '',
        image: imageUrl,
        price: priceNum,
        availableQuantity: total,
        servings: parseInt(formData.servings, 10) || 2,
        packaging: formData.packaging || 'Basic Container',
        availableFrom: startIso,
        availableUntil: formData.availableUntil.toISOString(),
        pickupTime: startIso,
        cuisineType: formData.cuisineType || 'Home Cooked',
        subcuisineType: formData.subcuisineType || undefined,
        isVegetarian: formData.isVegetarian,
        isLunchBox: formData.isLunchBox,
        lunchBoxItems: formData.isLunchBox ? formData.lunchBoxItems : [],
        location: { latitude: pickupLoc.latitude || 0, longitude: pickupLoc.longitude || 0 },
        address: pickupLoc.address || 'Default Address',
      });
      toast.show('Listing updated', 'success');
      router.back();
    } catch (error) {
      console.error('Edit listing error:', error);
      toast.show(error instanceof Error ? error.message : 'Could not save changes. Please try again.', 'error');
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to create a listing');
      return;
    }

    if (!user.isChef) {
      Alert.alert('Seller Account Required', 'Only seller accounts can create listings.');
      return;
    }

    if (user.fssaiStatus !== 'approved') {
      Alert.alert(
        'Seller Verification Required',
        user.fssaiStatus === 'rejected'
          ? 'Your FSSAI verification was rejected. Please re-upload your certificate to reapply.'
          : 'Your seller documents must be approved before you can create listings.',
        [
          { text: 'Dismiss', style: 'cancel' },
          { text: 'Complete Profile', onPress: () => router.push('/seller-profile-setup' as any) },
        ]
      );
      return;
    }

    if (!validateForm()) return;

    if (isEditing) {
      await saveListingEdits();
      return;
    }

    const eligibility = checkPostingEligibility();
    if (!eligibility.eligible) {
      Alert.alert(
        'Subscription Required',
        eligibility.message,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Subscribe', onPress: () => setShowSubscriptionModal(true) }
        ]
      );
      return;
    }

    const quantity = parseInt(formData.quantity, 10);
    const priceNum = parseFloat(formData.price);
    const servingsNum = parseInt(formData.servings, 10) || 2;

    if (isNaN(quantity) || isNaN(priceNum)) {
      Alert.alert('Error', 'Please enter valid quantity and price');
      return;
    }

    const pickupLoc = formData.pickupLocation || {
      latitude: user.location?.latitude || 0,
      longitude: user.location?.longitude || 0,
      address: user.address || '',
    };

    const imageUrl = formData.isLunchBox
      ? (formData.lunchBoxItems[0]?.image || '')
      : (listingImage || formData.image || '');

    const newListing = {
      sellerId: user.id,
      sellerName: user.name || 'Unknown Seller',
      sellerImage: user.profileImage || '',
      sellerRating: user.rating ?? 5,
      dishName: formData.isLunchBox ? 'Lunch Box' : (formData.dishName || 'Homemade Dish'),
      description: formData.description || '',
      image: imageUrl,
      ingredients: [],
      allergens: [],
      availableQuantity: quantity,
      quantity,
      remainingQuantity: quantity,
      servings: servingsNum,
      price: priceNum,
      packaging: formData.packaging || 'Basic Container',
      availableFrom: formData.availableFrom.toISOString(),
      availableUntil: formData.availableUntil.toISOString(),
      cuisineType: formData.cuisineType || 'Home Cooked',
      subcuisineType: formData.subcuisineType || undefined,
      isVegetarian: formData.isVegetarian,
      isLunchBox: formData.isLunchBox,
      lunchBoxItems: formData.isLunchBox ? formData.lunchBoxItems : [],
      location: {
        latitude: pickupLoc.latitude || 0,
        longitude: pickupLoc.longitude || 0,
      },
      isActive: true,
      address: pickupLoc.address || 'Default Address',
      spiceLevel: 'mild' as const,
      preparationTime: 30,
      pickupTime: formData.availableFrom.toISOString(),
      pickupLocations: formData.pickupLocations,
      paymentMethod: formData.paymentMethod,
      codDetails: formData.codDetails,
    };

    try {
      const createdListing = await addListing(newListing);

      if (createdListing) {
        await incrementPostCount();

        try {
          router.back();
        } catch (e) {
          router.replace('/(tabs)/home' as never);
        }

        setTimeout(() => {
          Alert.alert('Success', 'Your listing has been created successfully!');
        }, 300);
      } else {
        Alert.alert('Error', 'Failed to create listing');
      }
    } catch (error) {
      console.error('Create listing error:', error);
      Alert.alert(
        'Unable to create listing',
        error instanceof Error ? error.message : 'Something went wrong. Please try again.'
      );
    }
  };
  
  const handleFromDateChange = (event: any, selectedDate?: Date) => {
    setShowFromPicker(false);
    if (selectedDate) {
      updateFormData('availableFrom', selectedDate);
    }
  };
  
  const handleUntilDateChange = (event: any, selectedDate?: Date) => {
    setShowUntilPicker(false);
    if (selectedDate) {
      updateFormData('availableUntil', selectedDate);
    }
  };
  
  const handleLocationSelect = (location: any) => {
    updateFormData('pickupLocation', location);
    setShowLocationPicker(false);
  };
  
  const toggleUseDefaultAddress = () => {
    const useDefault = !formData.useDefaultAddress;
    updateFormData('useDefaultAddress', useDefault);
    
    if (useDefault && user) {
      updateFormData('pickupLocation', {
        latitude: user.location?.latitude || 0,
        longitude: user.location?.longitude || 0,
        address: user.address || '',
      });
    }
  };
  
  const addLunchBoxItem = () => {
    if (formData.lunchBoxItems.length >= 4) {
      Alert.alert('Limit Reached', 'You can add a maximum of 4 items to a lunch box');
      return;
    }
    
    const newItem: LunchBoxItem = {
      id: Date.now().toString(),
      name: '',
      description: '',
      quantity: '',
      image: '',
    };
    
    updateFormData('lunchBoxItems', [...formData.lunchBoxItems, newItem]);
  };
  
  const removeLunchBoxItem = (itemId: string) => {
    const updatedItems = formData.lunchBoxItems.filter(item => item.id !== itemId);
    updateFormData('lunchBoxItems', updatedItems);
  };
  
  const updateLunchBoxItem = (itemId: string, field: string, value: string) => {
    const updatedItems = formData.lunchBoxItems.map(item => {
      if (item.id === itemId) {
        return { ...item, [field]: value };
      }
      return item;
    });
    
    updateFormData('lunchBoxItems', updatedItems);
  };
  
  const toggleLunchBox = () => {
    const isLunchBox = !formData.isLunchBox;
    
    if (isLunchBox && formData.lunchBoxItems.length === 0) {
      // Add default lunch box items if switching to lunch box mode
      const defaultItems: LunchBoxItem[] = [
        {
          id: Date.now().toString(),
          name: 'Chapati',
          description: '',
          quantity: '2',
          image: '',
        }
      ];
      
      updateFormData('lunchBoxItems', defaultItems);
    }
    
    updateFormData('isLunchBox', isLunchBox);
  };

  const renderPostingLimits = () => {
    if (!user) return null;

    const eligibility = checkPostingEligibility();
    
    return (
      <View style={styles.postingLimitsContainer}>
        <View style={styles.postingLimitsHeader}>
          <AlertTriangle size={16} color={eligibility.eligible ? colors.success : colors.warning} />
          <AppText style={[
            styles.postingLimitsTitle,
            { color: eligibility.eligible ? colors.success : colors.warning }
          ]}>
            Posting Status
          </AppText>
        </View>
        <AppText style={styles.postingLimitsText}>{eligibility.message}</AppText>
        
        {!eligibility.eligible && (
          <TouchableOpacity 
            style={styles.subscribeButton}
            onPress={() => setShowSubscriptionModal(true)}
          >
            <AppText style={styles.subscribeButtonText}>Subscribe Now</AppText>
          </TouchableOpacity>
        )}
      </View>
    );
  };
  
  return (
    <>
    <Stack.Screen options={{ title: isEditing ? 'Edit listing' : 'Create Listing' }} />
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {renderPostingLimits()}
        
        <View style={styles.listingTypeContainer}>
          <AppText style={styles.sectionTitle}>Listing Type</AppText>
          
          <View style={styles.listingTypeOptions}>
            <TouchableOpacity
              style={[
                styles.listingTypeOption,
                !formData.isLunchBox && styles.selectedListingType,
              ]}
              onPress={() => updateFormData('isLunchBox', false)}
            >
              <Utensils 
                size={24} 
                color={!formData.isLunchBox ? colors.white : colors.text} 
              />
              <AppText 
                style={[
                  styles.listingTypeText,
                  !formData.isLunchBox && styles.selectedListingTypeText,
                ]}
              >
                Single Dish
              </AppText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.listingTypeOption,
                formData.isLunchBox && styles.selectedListingType,
              ]}
              onPress={() => updateFormData('isLunchBox', true)}
            >
              {/* Using Image component with online URL instead of require */}
              <Image
                source={{ uri: LUNCHBOX_IMAGE_URL }}
                style={[
                  styles.lunchboxIcon,
                  formData.isLunchBox && styles.selectedLunchboxIcon,
                ]}
              />
              <AppText 
                style={[
                  styles.listingTypeText,
                  formData.isLunchBox && styles.selectedListingTypeText,
                ]}
              >
                Lunch Box
              </AppText>
            </TouchableOpacity>
          </View>
        </View>
        
        {!formData.isLunchBox ? (
          // Single dish form
          <>
            <TouchableOpacity style={styles.imagePickerContainer} onPress={pickImage}>
              {listingImage ? (
                <Image
                  source={{ uri: listingImage }}
                  style={styles.dishImage}
                  contentFit="cover"
                />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Camera size={32} color={colors.textLight} />
                  <AppText style={styles.imagePlaceholderText}>Add Dish Photo</AppText>
                </View>
              )}
            </TouchableOpacity>
            
            {errors.image && (
              <AppText style={styles.errorText}>{errors.image}</AppText>
            )}
            
            <View style={styles.form}>
              <Input
                label="Dish Name"
                placeholder="Enter the name of your dish"
                value={formData.dishName}
                onChangeText={(text) => updateFormData('dishName', text)}
                error={errors.dishName}
              />
              
              <Input
                label="Description (Optional)"
                placeholder="Describe your dish, ingredients, etc."
                value={formData.description}
                onChangeText={(text) => updateFormData('description', text)}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={styles.textArea}
              />
            </View>
          </>
        ) : (
          // Lunch box form
          <View style={styles.lunchBoxContainer}>
            <AppText style={styles.lunchBoxTitle}>Lunch Box Items</AppText>
            {errors.lunchBoxItems && (
              <AppText style={styles.errorText}>{errors.lunchBoxItems}</AppText>
            )}
            
            {formData.lunchBoxItems.map((item, index) => (
              <View key={item.id} style={styles.lunchBoxItemContainer}>
                <View style={styles.lunchBoxItemHeader}>
                  <AppText style={styles.lunchBoxItemNumber}>Item {index + 1}</AppText>
                  <TouchableOpacity 
                    style={styles.removeItemButton}
                    onPress={() => removeLunchBoxItem(item.id)}
                  >
                    <Trash2 size={16} color={colors.error} />
                  </TouchableOpacity>
                </View>
                
                <View style={styles.lunchBoxItemContent}>
                  <TouchableOpacity 
                    style={styles.lunchBoxImagePicker}
                    onPress={() => pickLunchBoxItemImage(item.id)}
                  >
                    {item.image ? (
                      <Image
                        source={{ uri: item.image }}
                        style={styles.lunchBoxItemImage}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={styles.lunchBoxImagePlaceholder}>
                        <Camera size={24} color={colors.textLight} />
                      </View>
                    )}
                  </TouchableOpacity>
                  
                  <View style={styles.lunchBoxItemFields}>
                    <Input
                      label="Item Name"
                      placeholder="e.g., Chapati, Rice, Dal"
                      value={item.name}
                      onChangeText={(text) => updateLunchBoxItem(item.id, 'name', text)}
                      containerStyle={styles.lunchBoxInput}
                    />
                    
                    <Input
                      label="Quantity"
                      placeholder="e.g., 2 pieces, 1 cup"
                      value={item.quantity}
                      onChangeText={(text) => updateLunchBoxItem(item.id, 'quantity', text)}
                      containerStyle={styles.lunchBoxInput}
                    />
                  </View>
                </View>
                
                <Input
                  label="Description (Optional)"
                  placeholder="Brief description of this item"
                  value={item.description}
                  onChangeText={(text) => updateLunchBoxItem(item.id, 'description', text)}
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                />
              </View>
            ))}
            
            <TouchableOpacity 
              style={styles.addItemButton}
              onPress={addLunchBoxItem}
            >
              <Plus size={16} color={colors.primary} />
              <AppText style={styles.addItemText}>Add Item</AppText>
            </TouchableOpacity>
          </View>
        )}
        
        <View style={styles.form}>
          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Input
                label="Quantity"
                placeholder="Number of portions"
                value={formData.quantity}
                onChangeText={(text) => updateFormData('quantity', text)}
                keyboardType="number-pad"
                error={errors.quantity}
                helperText="Maximum 4 portions allowed"
              />
            </View>
            
            <View style={styles.halfInput}>
              <Input
                label="Servings per Portion"
                placeholder="Number of servings"
                value={formData.servings}
                onChangeText={(text) => updateFormData('servings', text)}
                keyboardType="number-pad"
              />
            </View>
          </View>
          
          <Input
            label="Price (₹)"
            placeholder="Enter price in rupees"
            value={formData.price}
            onChangeText={(text) => updateFormData('price', text)}
            keyboardType="number-pad"
            error={errors.price}
          />
          
          <View style={styles.foodTypeContainer}>
            <AppText style={styles.foodTypeLabel}>Food Type</AppText>
            
            <View style={styles.foodTypeOptions}>
              <TouchableOpacity
                style={[
                  styles.foodTypeOption,
                  formData.isVegetarian && styles.vegOption,
                ]}
                onPress={() => updateFormData('isVegetarian', true)}
              >
                <Leaf size={16} color={formData.isVegetarian ? colors.white : colors.success} />
                <AppText 
                  style={[
                    styles.foodTypeText,
                    formData.isVegetarian && styles.selectedFoodTypeText,
                  ]}
                >
                  Vegetarian
                </AppText>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.foodTypeOption,
                  !formData.isVegetarian && styles.nonVegOption,
                ]}
                onPress={() => updateFormData('isVegetarian', false)}
              >
                <Utensils size={16} color={!formData.isVegetarian ? colors.white : colors.error} />
                <AppText 
                  style={[
                    styles.foodTypeText,
                    !formData.isVegetarian && styles.selectedFoodTypeText,
                  ]}
                >
                  Non-Vegetarian
                </AppText>
              </TouchableOpacity>
            </View>
          </View>
          
          <View style={styles.sectionContainer}>
            <AppText style={styles.sectionTitle}>Cuisine Type</AppText>
            {errors.cuisineType && (
              <AppText style={styles.errorText}>{errors.cuisineType}</AppText>
            )}
            
            <View style={styles.tagsContainer}>
              {/* Regular cuisine types */}
              {CUISINE_TYPES.map((cuisine) => (
                <TouchableOpacity
                  key={cuisine}
                  style={[
                    styles.tag,
                    formData.cuisineType === cuisine && styles.selectedTag,
                  ]}
                  onPress={() => updateFormData('cuisineType', cuisine)}
                >
                  <AppText
                    style={[
                      styles.tagText,
                      formData.cuisineType === cuisine && styles.selectedTagText,
                    ]}
                  >
                    {cuisine}
                  </AppText>
                </TouchableOpacity>
              ))}
              
              {/* South Indian main categories */}
              <TouchableOpacity
                style={[
                  styles.tag,
                  formData.cuisineType === 'South Indian' && styles.selectedTag,
                ]}
                onPress={() => updateFormData('cuisineType', 'South Indian')}
              >
                <AppText
                  style={[
                    styles.tagText,
                    formData.cuisineType === 'South Indian' && styles.selectedTagText,
                  ]}
                >
                  South Indian
                </AppText>
              </TouchableOpacity>
              
              {Object.keys(SOUTH_INDIAN_SUBCUISINES).map((cuisine) => (
                <TouchableOpacity
                  key={cuisine}
                  style={[
                    styles.tag,
                    formData.cuisineType === cuisine && styles.selectedTag,
                  ]}
                  onPress={() => updateFormData('cuisineType', cuisine)}
                >
                  <AppText
                    style={[
                      styles.tagText,
                      formData.cuisineType === cuisine && styles.selectedTagText,
                    ]}
                  >
                    {cuisine}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Show subcuisines if a South Indian main category is selected */}
          {showSubcuisines && availableSubcuisines.length > 0 && (
            <View style={styles.sectionContainer}>
              <AppText style={styles.sectionTitle}>Sub-Cuisine Type (Optional)</AppText>
              
              <View style={styles.tagsContainer}>
                {availableSubcuisines.map((subcuisine) => (
                  <TouchableOpacity
                    key={subcuisine}
                    style={[
                      styles.tag,
                      formData.subcuisineType === subcuisine && styles.selectedTag,
                    ]}
                    onPress={() => updateFormData('subcuisineType', subcuisine)}
                  >
                    <AppText
                      style={[
                        styles.tagText,
                        formData.subcuisineType === subcuisine && styles.selectedTagText,
                      ]}
                    >
                      {subcuisine}
                    </AppText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
          
          <View style={styles.sectionContainer}>
            <AppText style={styles.sectionTitle}>Packaging</AppText>
            {errors.packaging && (
              <AppText style={styles.errorText}>{errors.packaging}</AppText>
            )}

            <View style={styles.tagsContainer}>
              {PACKAGING_TYPES.map((packaging: string) => (
                <TouchableOpacity
                  key={packaging}
                  style={[
                    styles.tag,
                    formData.packaging === packaging && styles.selectedTag,
                  ]}
                  onPress={() => updateFormData('packaging', packaging)}
                >
                  <AppText
                    style={[
                      styles.tagText,
                      formData.packaging === packaging && styles.selectedTagText,
                    ]}
                  >
                    {packaging}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Multiple Pickup Locations Section */}
          <View style={styles.sectionContainer}>
            <AppText style={styles.sectionTitle}>Pickup Locations</AppText>
            {errors.pickupLocations && (
              <AppText style={styles.errorText}>{errors.pickupLocations}</AppText>
            )}
            <PickupLocationManager
              locations={formData.pickupLocations}
              onAddLocation={(location) => {
                updateFormData('pickupLocations', [...formData.pickupLocations, location]);
              }}
              onEditLocation={(location) => {
                const updated = formData.pickupLocations.map(l => l.id === location.id ? location : l);
                updateFormData('pickupLocations', updated);
              }}
              onDeleteLocation={(id) => {
                updateFormData('pickupLocations', formData.pickupLocations.filter(l => l.id !== id));
              }}
            />
          </View>

          {/* COD Payment Setup Section */}
          <View style={styles.sectionContainer}>
            <AppText style={styles.sectionTitle}>Payment Method</AppText>
            <View style={styles.paymentMethodContainer}>
              {(['prepaid', 'cod', 'both'] as const).map((method) => (
                <TouchableOpacity
                  key={method}
                  style={[
                    styles.paymentMethodButton,
                    formData.paymentMethod === method && styles.selectedPaymentMethod,
                  ]}
                  onPress={() => updateFormData('paymentMethod', method)}
                >
                  <AppText
                    style={[
                      styles.paymentMethodText,
                      formData.paymentMethod === method && styles.selectedPaymentMethodText,
                    ]}
                  >
                    {method === 'prepaid' ? 'Prepaid Only' : method === 'cod' ? 'Cash on Delivery' : 'Both'}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>

            {(formData.paymentMethod === 'cod' || formData.paymentMethod === 'both') && (
              <>
                {errors.codDetails && (
                  <AppText style={styles.errorText}>{errors.codDetails}</AppText>
                )}
                <CODPaymentSetup
                  codDetails={formData.codDetails}
                  onSave={(codDetails) => updateFormData('codDetails', codDetails)}
                  onCancel={() => updateFormData('paymentMethod', 'prepaid')}
                />
              </>
            )}
          </View>

          <View style={styles.dateTimeContainer}>
            <AppText style={styles.sectionTitle}>Availability</AppText>
            
            <TouchableOpacity 
              style={styles.dateTimeButton}
              onPress={() => setShowFromPicker(true)}
            >
              <Clock size={20} color={colors.primary} />
              <AppText style={styles.dateTimeButtonText}>
                Available From: {formData.availableFrom.toLocaleString()}
              </AppText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.dateTimeButton}
              onPress={() => setShowUntilPicker(true)}
            >
              <Calendar size={20} color={colors.primary} />
              <AppText style={styles.dateTimeButtonText}>
                Available Until: {formData.availableUntil.toLocaleString()}
              </AppText>
            </TouchableOpacity>
            
            {errors.availableUntil && (
              <AppText style={styles.errorText}>{errors.availableUntil}</AppText>
            )}
            
            {showFromPicker && (
              <DateTimePicker
                value={formData.availableFrom}
                mode="datetime"
                display="default"
                onChange={handleFromDateChange}
                minimumDate={new Date()}
              />
            )}
            
            {showUntilPicker && (
              <DateTimePicker
                value={formData.availableUntil}
                mode="datetime"
                display="default"
                onChange={handleUntilDateChange}
                minimumDate={new Date(formData.availableFrom.getTime() + 30 * 60 * 1000)} // At least 30 minutes after available from
              />
            )}
          </View>
          
          <View style={styles.locationSection}>
            <AppText style={styles.sectionTitle}>Pickup Location</AppText>
            
            <View style={styles.switchContainer}>
              <AppText style={styles.switchLabel}>Use my default address</AppText>
              <Switch
                value={formData.useDefaultAddress}
                onValueChange={toggleUseDefaultAddress}
                trackColor={{ false: colors.textLight, true: colors.primary }}
                thumbColor={formData.useDefaultAddress ? colors.white : colors.white}
              />
            </View>
            
            {formData.useDefaultAddress ? (
              <TouchableOpacity 
                style={styles.locationDisplay}
                onPress={() => setShowLocationPicker(true)}
              >
                <MapPin size={20} color={colors.primary} />
                <AppText style={styles.locationText}>
                  {formData.pickupLocation.address || 'Set Pickup Location'}
                </AppText>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                style={styles.locationButton}
                onPress={() => setShowLocationPicker(true)}
              >
                <MapPin size={20} color={colors.primary} />
                <AppText style={styles.locationButtonText}>
                  {formData.pickupLocation.address || 'Set Custom Pickup Location'}
                </AppText>
              </TouchableOpacity>
            )}
            
            {errors.pickupLocation && (
              <AppText style={styles.errorText}>{errors.pickupLocation}</AppText>
            )}
          </View>
          
          <Button
            title={isEditing ? 'Save changes' : 'Create Listing'}
            onPress={handleSubmit}
            style={styles.submitButton}
            isLoading={isLoading}
          />
        </View>
      </ScrollView>
      
      {showLocationPicker && (
        <LocationPicker
          visible={showLocationPicker}
          initialLocation={formData.pickupLocation}
          onLocationSelect={handleLocationSelect}
          onClose={() => setShowLocationPicker(false)}
          title="Select Pickup Location"
          showRoute={false}
          routeStart={null}
          routeEnd={null}
        />
      )}

      <SubscriptionModal
        visible={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
      />
    </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  postingLimitsContainer: {
    backgroundColor: `${colors.primary}10`,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  postingLimitsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  postingLimitsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  postingLimitsText: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 8,
  },
  subscribeButton: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  subscribeButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  listingTypeContainer: {
    marginBottom: 16,
  },
  listingTypeOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  listingTypeOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    backgroundColor: colors.card,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  selectedListingType: {
    backgroundColor: colors.primary,
  },
  listingTypeText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
    marginTop: 8,
  },
  selectedListingTypeText: {
    color: colors.white,
  },
  lunchboxIcon: {
    width: 24,
    height: 24,
    tintColor: colors.text,
  },
  selectedLunchboxIcon: {
    tintColor: colors.white,
  },
  imagePickerContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  dishImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: colors.border,
  },
  imagePlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  imagePlaceholderText: {
    fontSize: 16,
    color: colors.textLight,
    marginTop: 8,
  },
  form: {
    marginBottom: 24,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfInput: {
    width: '48%',
  },
  foodTypeContainer: {
    marginBottom: 16,
  },
  foodTypeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  foodTypeOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  foodTypeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  vegOption: {
    backgroundColor: colors.success,
  },
  nonVegOption: {
    backgroundColor: colors.error,
  },
  foodTypeText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
    marginLeft: 8,
  },
  selectedFoodTypeText: {
    color: colors.white,
  },
  sectionContainer: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedTag: {
    backgroundColor: colors.primary,
  },
  tagText: {
    fontSize: 14,
    color: colors.text,
  },
  selectedTagText: {
    color: colors.white,
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingVertical: 8,
  },
  switchLabel: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '500',
  },
  dateTimeContainer: {
    marginBottom: 16,
  },
  dateTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 12,
    backgroundColor: colors.card,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  dateTimeButtonText: {
    color: colors.text,
    marginLeft: 12,
    fontSize: 15,
    fontWeight: '500',
  },
  locationSection: {
    marginBottom: 24,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  locationButtonText: {
    color: colors.primary,
    marginLeft: 8,
    fontSize: 16,
  },
  locationDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  locationText: {
    color: colors.text,
    marginLeft: 8,
    fontSize: 16,
    flex: 1,
  },
  submitButton: {
    marginTop: 8,
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    marginBottom: 8,
    textAlign: 'center',
  },
  lunchBoxContainer: {
    marginBottom: 16,
  },
  lunchBoxTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 16,
  },
  lunchBoxItemContainer: {
    backgroundColor: colors.white,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lunchBoxItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lunchBoxItemNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  removeItemButton: {
    padding: 4,
  },
  lunchBoxItemContent: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  lunchBoxImagePicker: {
    width: 80,
    height: 80,
    marginRight: 12,
  },
  lunchBoxItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: colors.border,
  },
  lunchBoxImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  lunchBoxItemFields: {
    flex: 1,
  },
  lunchBoxInput: {
    marginBottom: 8,
  },
  addItemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  addItemText: {
    color: colors.primary,
    fontWeight: '500',
    marginLeft: 8,
  },
  paymentMethodContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  paymentMethodButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: colors.card,
    borderRadius: 8,
    marginHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedPaymentMethod: {
    backgroundColor: colors.primary,
  },
  paymentMethodText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
    textAlign: 'center',
  },
  selectedPaymentMethodText: {
    color: colors.white,
  },
});