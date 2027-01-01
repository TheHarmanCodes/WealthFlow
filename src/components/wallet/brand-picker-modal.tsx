import React, { useMemo, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { Directory, File, Paths } from "expo-file-system";
import { HapticsController as Haptics } from "@/utils/haptics";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import { Check, ImagePlus, Search, X } from "lucide-react-native";
import { WALLET_BRANDS, type WalletBrandId } from "@/lib/wallet-store";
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
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useSystemBarSyncOnVisibility(visible);
  const [query, setQuery] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const filteredBrands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WALLET_BRANDS;
    return WALLET_BRANDS.filter(
      (b) =>
        b.label.toLowerCase().includes(q) ||
        b.shortLabel.toLowerCase().includes(q) ||
        b.keywords.includes(q),
    );
  }, [query]);

  const handleUploadCustomLogo = async () => {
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

        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        onSelectBrand("custom", persistedUri);
        onClose();
      }
    } catch {
      setUploadError("Unable to open photo library right now.");
    }
  };

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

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
            paddingTop: Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
            borderBottomColor: borderColor,
            borderBottomWidth: StyleSheet.hairlineWidth,
          }}
          className="flex-row items-center justify-between px-5 pb-3.5"
        >
          <View className="w-9" />
          <Text
            style={{ color: textPrimary }}
            className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
          >
            Card Icon & Bank
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close brand picker"
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.06)",
            }}
            className="w-8 h-8 rounded-full items-center justify-center"
          >
            <X size={16} color={textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            padding: 20,
            paddingBottom: Math.max(insets.bottom, 24) + 20,
            gap: 18,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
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
              value={query}
              onChangeText={setQuery}
              placeholder="Search Visa, HDFC, SBI, RuPay, UPI..."
              placeholderTextColor={textMuted}
              style={{ color: textPrimary }}
              className="flex-1 text-[15px] font-jakarta-medium"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>

          {/* Upload Custom Logo Card */}
          <Pressable
            onPress={handleUploadCustomLogo}
            style={{
              backgroundColor: cardBg,
              borderColor:
                selectedBrandId === "custom" && customLogoUri
                  ? "#007AFF"
                  : borderColor,
              borderWidth: selectedBrandId === "custom" && customLogoUri ? 1.5 : 1,
            }}
            className="flex-row items-center justify-between p-4 rounded-2xl active:opacity-80"
          >
            <View className="flex-row items-center gap-3 flex-1">
              {customLogoUri ? (
                <BrandLogoMark
                  brandId="custom"
                  customLogoUri={customLogoUri}
                  size={38}
                />
              ) : (
                <View className="w-10 h-10 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                  <ImagePlus size={19} color="#007AFF" />
                </View>
              )}
              <View className="flex-1">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-semibold"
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

          {/* Vector Brands List */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Networks, Banks & Wallets
            </Text>

            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
              }}
              className="rounded-2xl overflow-hidden"
            >
              {filteredBrands.length === 0 ? (
                <View className="py-8 items-center justify-center">
                  <Text
                    style={{ color: textMuted }}
                    className="text-[14px] font-jakarta-medium"
                  >
                    No matching banks or card networks
                  </Text>
                </View>
              ) : (
                filteredBrands.map((brand, idx) => {
                  const isSelected = selectedBrandId === brand.id;
                  return (
                    <React.Fragment key={brand.id}>
                      {idx > 0 && (
                        <View
                          style={{
                            height: StyleSheet.hairlineWidth,
                            backgroundColor: borderColor,
                          }}
                          className="ml-16"
                        />
                      )}
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          onSelectBrand(brand.id, undefined);
                          onClose();
                        }}
                        className="flex-row items-center justify-between px-4 py-3.5 active:opacity-75"
                      >
                        <View className="flex-row items-center gap-3.5 flex-1">
                          <View className="w-11 h-9 items-center justify-center">
                            <BrandLogoMark brandId={brand.id} size={32} />
                          </View>
                          <View className="flex-1">
                            <Text
                              style={{ color: textPrimary }}
                              className="text-[15px] font-jakarta-semibold"
                            >
                              {brand.label}
                            </Text>
                            <Text
                              style={{ color: textMuted }}
                              className="text-[12px] font-jakarta capitalize"
                            >
                              {brand.category}
                            </Text>
                          </View>
                        </View>

                        {isSelected && (
                          <View className="w-6 h-6 rounded-full bg-[#007AFF] items-center justify-center">
                            <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
                          </View>
                        )}
                      </Pressable>
                    </React.Fragment>
                  );
                })
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
