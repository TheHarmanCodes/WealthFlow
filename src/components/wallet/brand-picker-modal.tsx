import React, { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ListRenderItemInfo,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ImagePlus, Search, X } from "lucide-react-native";
import { LiquidGlassCircleButton } from "@/components/navigation/liquid-glass-circle-button";
import {
  useResolvedColorScheme,
  useSystemBarSyncOnVisibility,
} from "@/components/navigation/system-bars-controller";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { hapticSelection, hapticSuccess } from "@/utils/haptics";
import {
  WALLET_BRANDS,
  WALLET_BRAND_FILTER_OPTIONS,
  filterWalletBrands,
  type WalletBrandFilter,
  type WalletBrandId,
  type WalletBrandMeta,
} from "@/utils/wallet-brand-catalog";
import { BrandLogoMark } from "./brand-icons";

export interface BrandPickerModalProps {
  visible: boolean;
  selectedBrandId: WalletBrandId;
  customLogoUri?: string;
  onSelectBrand: (brandId: WalletBrandId, customLogoUri?: string) => void;
  onClose: () => void;
}

export function BrandPickerModal({
  visible,
  selectedBrandId,
  customLogoUri,
  onSelectBrand,
  onClose,
}: BrandPickerModalProps) {
  const isDark = useResolvedColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useSystemBarSyncOnVisibility(visible);

  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<WalletBrandFilter>("all");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const filteredBrands = useMemo(
    () => filterWalletBrands(WALLET_BRANDS, query, activeFilter),
    [query, activeFilter],
  );

  const handleUploadCustomLogo = useCallback(async () => {
    setUploadError(null);
    try {
      if (
        typeof ImagePicker?.requestMediaLibraryPermissionsAsync !== "function" ||
        typeof ImagePicker?.launchImageLibraryAsync !== "function"
      ) {
        setUploadError("Image picker is unavailable on this device.");
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setUploadError("Photo library permission is needed to upload a logo.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        const pickedUri = result.assets[0].uri;
        let persistedUri = pickedUri;

        if (Platform.OS !== "web") {
          const logosDir = new Directory(Paths.document, "wallet-logos");
          if (!logosDir.exists) {
            logosDir.create({ intermediates: true, idempotent: true });
          }
          const cleanPath = pickedUri.split("?")[0] ?? "";
          const extMatch = /\.[a-zA-Z0-9]+$/.exec(cleanPath);
          const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
          const uniqueName = `logo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
          const destFile = new File(logosDir, uniqueName);
          new File(pickedUri).copy(destFile);
          persistedUri = destFile.uri;
        }

        hapticSuccess();
        onSelectBrand("custom", persistedUri);
        onClose();
      }
    } catch {
      setUploadError("Unable to open photo library right now.");
    }
  }, [onClose, onSelectBrand]);

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255,255,255,0.09)"
    : "rgba(0,0,0,0.06)";
  const chipBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";
  const rowRipple = isDark
    ? "rgba(255,255,255,0.12)"
    : "rgba(0,0,0,0.08)";

  const renderItem = useCallback(
    ({ item: brand, index }: ListRenderItemInfo<WalletBrandMeta>) => {
      const isSelected = selectedBrandId === brand.id;
      const isFirst = index === 0;
      const isLast = index === filteredBrands.length - 1;

      return (
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderTopWidth: isFirst ? 1 : 0,
            borderBottomWidth: isLast ? 1 : 0,
            borderTopLeftRadius: isFirst ? 18 : 0,
            borderTopRightRadius: isFirst ? 18 : 0,
            borderBottomLeftRadius: isLast ? 18 : 0,
            borderBottomRightRadius: isLast ? 18 : 0,
            overflow: "hidden",
          }}
        >
          {index > 0 && (
            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: borderColor,
                marginLeft: 76,
              }}
            />
          )}
          <Pressable
            testID={`bank-picker-item-${brand.id}`}
            onPress={() => {
              hapticSelection();
              onSelectBrand(brand.id, undefined);
              onClose();
            }}
            android_ripple={{
              color: rowRipple,
              borderless: false,
              foreground: true,
            }}
            style={({ pressed }) => ({
              opacity: Platform.OS !== "android" && pressed ? 0.72 : 1,
            })}
            className="flex-row items-center justify-between px-4 py-3"
          >
            <View className="flex-row items-center gap-3.5 flex-1">
              {/* Uniform fixed icon slot so every brand title aligns on one vertical edge */}
              <View
                style={{ width: 46, height: 34 }}
                className="items-center justify-center"
              >
                <BrandLogoMark brandId={brand.id} size={30} />
              </View>
              <View className="flex-1 min-w-0">
                <Text
                  numberOfLines={1}
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-semibold"
                >
                  {brand.label}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta mt-0.5"
                >
                  {brand.sublabel ?? brand.category}
                </Text>
              </View>
            </View>

            {isSelected && (
              <View className="w-6 h-6 rounded-full bg-[#007AFF] items-center justify-center ml-2">
                <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
              </View>
            )}
          </Pressable>
        </View>
      );
    },
    [
      borderColor,
      cardBg,
      filteredBrands.length,
      onClose,
      onSelectBrand,
      rowRipple,
      selectedBrandId,
      textMuted,
      textPrimary,
    ],
  );

  const listHeader = useMemo(
    () => (
      <View style={{ gap: 14, marginBottom: 14 }}>
        {/* Search Bar */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
          }}
          className="flex-row items-center gap-2.5 px-3.5 h-11 rounded-2xl"
        >
          <Search size={16} color={textMuted} />
          <TextInput
            testID="bank-picker-search"
            value={query}
            onChangeText={setQuery}
            placeholder="Search Visa, SBI, GPay, HSBC, Amex..."
            placeholderTextColor={textMuted}
            style={{ color: textPrimary }}
            className="flex-1 text-[15px] font-jakarta-medium py-0"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={14} color={textMuted} />
            </Pressable>
          )}
        </View>

        {/* Category Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          keyboardShouldPersistTaps="handled"
        >
          {WALLET_BRAND_FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  hapticSelection();
                  setActiveFilter(opt.id);
                }}
                android_ripple={{
                  color: isActive ? "rgba(255,255,255,0.24)" : rowRipple,
                  borderless: false,
                  foreground: true,
                }}
                style={({ pressed }) => ({
                  backgroundColor: isActive ? "#007AFF" : chipBg,
                  borderColor: isActive ? "#007AFF" : borderColor,
                  borderWidth: 1,
                  opacity: Platform.OS !== "android" && pressed ? 0.78 : 1,
                })}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                className="px-3.5 py-2 rounded-full overflow-hidden"
              >
                <Text
                  numberOfLines={1}
                  style={{ color: isActive ? "#FFFFFF" : textPrimary }}
                  className="text-[12.5px] font-jakarta-semibold"
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Upload Custom Logo Card */}
        <Pressable
          onPress={handleUploadCustomLogo}
          android_ripple={{
            color: rowRipple,
            borderless: false,
            foreground: true,
          }}
          style={({ pressed }) => ({
            backgroundColor: cardBg,
            borderColor:
              selectedBrandId === "custom" && customLogoUri
                ? "#007AFF"
                : borderColor,
            borderWidth: selectedBrandId === "custom" && customLogoUri ? 1.5 : 1,
            opacity: Platform.OS !== "android" && pressed ? 0.8 : 1,
          })}
          className="flex-row items-center justify-between p-3.5 rounded-2xl overflow-hidden"
        >
          <View className="flex-row items-center gap-3 flex-1">
            {customLogoUri ? (
              <BrandLogoMark
                brandId="custom"
                customLogoUri={customLogoUri}
                size={36}
              />
            ) : (
              <View className="w-9 h-9 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                <ImagePlus size={18} color="#007AFF" />
              </View>
            )}
            <View className="flex-1">
              <Text
                style={{ color: textPrimary }}
                className="text-[14.5px] font-jakarta-semibold"
              >
                Upload Custom Logo
              </Text>
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta mt-0.5"
              >
                Choose an image from your photo library
              </Text>
            </View>
          </View>

          {selectedBrandId === "custom" && customLogoUri ? (
            <View className="w-6 h-6 rounded-full bg-[#007AFF] items-center justify-center">
              <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
            </View>
          ) : null}
        </Pressable>

        {uploadError ? (
          <Text className="text-[12px] font-jakarta-medium text-[#FF3B30] px-1">
            {uploadError}
          </Text>
        ) : null}

        <Text
          style={{ color: textMuted }}
          className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] pl-1 pt-1"
        >
          {activeFilter === "all"
            ? `Networks, Banks & Wallets (${filteredBrands.length})`
            : `${WALLET_BRAND_FILTER_OPTIONS.find((f) => f.id === activeFilter)?.label ?? ""} (${filteredBrands.length})`}
        </Text>
      </View>
    ),
    [
      activeFilter,
      borderColor,
      cardBg,
      chipBg,
      customLogoUri,
      filteredBrands.length,
      handleUploadCustomLogo,
      query,
      rowRipple,
      selectedBrandId,
      textMuted,
      textPrimary,
      uploadError,
    ],
  );

  const listEmpty = useMemo(
    () => (
      <View
        style={{
          backgroundColor: cardBg,
          borderColor,
          borderWidth: 1,
        }}
        className="rounded-2xl py-9 px-6 items-center justify-center gap-3"
      >
        <Text
          style={{ color: textPrimary }}
          className="text-[15px] font-jakarta-semibold text-center"
        >
          No matching network, bank, or wallet
        </Text>
        <Text
          style={{ color: textMuted }}
          className="text-[13px] font-jakarta text-center leading-[18px]"
        >
          Try another abbreviation or upload your own logo image above.
        </Text>
        <Pressable
          onPress={handleUploadCustomLogo}
          android_ripple={{
            color: "rgba(255,255,255,0.24)",
            borderless: false,
            foreground: true,
          }}
          className="mt-1 px-4 py-2.5 rounded-full bg-[#007AFF] overflow-hidden"
        >
          <Text className="text-[13px] font-jakarta-bold text-white">
            Upload Custom Logo
          </Text>
        </Pressable>
      </View>
    ),
    [borderColor, cardBg, handleUploadCustomLogo, textMuted, textPrimary],
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: bgColor }}
      >
        {/* Header */}
        <View
          style={{
            paddingTop:
              Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
            borderBottomColor: borderColor,
            borderBottomWidth: StyleSheet.hairlineWidth,
          }}
          className="flex-row items-center justify-between px-5 pb-3.5"
        >
          <View style={{ width: 36 }} />
          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            Card Icon & Bank
          </Text>
          <LiquidGlassCircleButton
            icon="close"
            size={36}
            testID="bank-picker-close"
            accessibilityLabel="Close brand picker"
            onPress={onClose}
          />
        </View>

        <FlatList
          data={filteredBrands}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          initialNumToRender={14}
          maxToRenderPerBatch={14}
          windowSize={7}
          removeClippedSubviews={Platform.OS === "android"}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 24) + 20,
          }}
        />
      </KeyboardAvoidingView>
    </Modal>
  );
}
