import { HapticsController as Haptics } from "@/utils/haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import {
  AlertCircle,
  Check,
  ImagePlus,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import {
  APPLE_CATEGORY_COLORS,
  CATEGORY_ICON_LIBRARY,
  getLucideIconByName,
  hexToSoftBg,
  type CategoryMeta,
  type CustomCategoryRecord,
  type TransactionType,
} from "@/lib/categories";
import { CategoryBadge } from "./CategoryBadge";
import {
  copyCategoryIconToDocuments,
  customCategoryFormSchema,
  deleteCategoryIconFile,
} from "@/lib/category-schema";
import { useFinanceStore } from "@/lib/finance-store";

export interface CategoryEditorModalProps {
  visible: boolean;
  initialType?: TransactionType;
  lockType?: boolean;
  editingCategory?: CustomCategoryRecord | null;
  onClose: () => void;
  onSaved?: (saved: CustomCategoryRecord) => void;
  onDeleted?: (deletedId: string) => void;
}

export function CategoryEditorModal({
  visible,
  initialType = "expense",
  lockType = false,
  editingCategory = null,
  onClose,
  onSaved,
  onDeleted,
}: CategoryEditorModalProps) {
  useSystemBarSyncOnVisibility(visible);
  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      {visible ? (
        <CategoryEditorBody
          key={editingCategory?.id ?? `new_${initialType}`}
          initialType={initialType}
          lockType={lockType}
          editingCategory={editingCategory}
          onClose={onClose}
          onSaved={onSaved}
          onDeleted={onDeleted}
        />
      ) : null}
    </Modal>
  );
}

function CategoryEditorBody({
  initialType,
  lockType = false,
  editingCategory,
  onClose,
  onSaved,
  onDeleted,
}: Omit<CategoryEditorModalProps, "visible">) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const {
    userId,
    createCustomCategory,
    updateCustomCategory,
    deleteCustomCategory,
  } = useFinanceStore();

  const isEditing = Boolean(editingCategory);
  const [type, setType] = useState<TransactionType>(
    editingCategory?.type ?? initialType ?? "expense",
  );
  const [name, setName] = useState(editingCategory?.name ?? "");
  const [color, setColor] = useState(
    editingCategory?.color ?? APPLE_CATEGORY_COLORS[0].hex,
  );
  const [iconSource, setIconSource] = useState<"lucide" | "image">(
    editingCategory?.iconSource ?? "lucide",
  );
  const [iconName, setIconName] = useState(
    editingCategory?.iconName ?? CATEGORY_ICON_LIBRARY[0].name,
  );
  const [customImageUri, setCustomImageUri] = useState<string | undefined>(
    editingCategory?.customImageUri,
  );
  const [sessionTempUri, setSessionTempUri] = useState<string | null>(null);
  const [iconQuery, setIconQuery] = useState("");
  const [imageBusy, setImageBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filteredIcons = useMemo(() => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) return CATEGORY_ICON_LIBRARY;
    return CATEGORY_ICON_LIBRARY.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [iconQuery]);

  const previewCategory: CategoryMeta = useMemo(
    () => ({
      id: editingCategory?.id ?? "preview_cat",
      label: name.trim() || "Category Name",
      type,
      icon: getLucideIconByName(iconName),
      iconName,
      color,
      softBgLight: hexToSoftBg(color, false),
      softBgDark: hexToSoftBg(color, true),
      iconSource,
      customImageUri,
      isCustom: true,
    }),
    [color, customImageUri, editingCategory?.id, iconName, iconSource, name, type],
  );

  const handlePickCustomIcon = async () => {
    if (imageBusy || !userId) return;
    setImageBusy(true);
    setErrorMessage(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMessage(
          "Photo library permission is required to upload a custom category icon.",
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const persistedUri = await copyCategoryIconToDocuments(
        res.assets[0].uri,
        userId,
        editingCategory?.id ?? "draft",
      );
      if (sessionTempUri && sessionTempUri !== persistedUri) {
        void deleteCategoryIconFile(sessionTempUri);
      }
      setSessionTempUri(persistedUri);
      setCustomImageUri(persistedUri);
      setIconSource("image");
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
    } catch {
      setErrorMessage("Could not pick custom icon image. Please try again.");
    } finally {
      setImageBusy(false);
    }
  };

  const handleCancel = () => {
    if (sessionTempUri && sessionTempUri !== editingCategory?.customImageUri) {
      void deleteCategoryIconFile(sessionTempUri);
    }
    onClose();
  };

  const handleSave = async () => {
    if (saving) return;
    setErrorMessage(null);

    const parsed = customCategoryFormSchema.safeParse({
      name,
      type,
      color,
      iconSource,
      iconName: iconSource === "lucide" ? iconName : undefined,
      customImageUri: iconSource === "image" ? customImageUri : undefined,
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Please complete all fields.",
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      return;
    }

    setSaving(true);
    try {
      const saved = editingCategory
        ? await updateCustomCategory(editingCategory.id, parsed.data)
        : await createCustomCategory(parsed.data);

      setSessionTempUri(null);
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      onSaved?.(saved);
      onClose();
    } catch (e) {
      setErrorMessage(
        e instanceof Error ? e.message : "Could not save category.",
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingCategory || deleting) return;
    setDeleting(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      await deleteCustomCategory(editingCategory.id);
      onDeleted?.(editingCategory.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const subtleBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: bgColor }}
    >
      {/* Header */}
      <View
        style={{
          paddingTop: Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
          borderBottomColor: dividerColor,
          borderBottomWidth: StyleSheet.hairlineWidth,
        }}
        className="flex-row items-center justify-between px-5 pb-3.5"
      >
        <Pressable
          onPress={handleCancel}
          hitSlop={10}
          className="py-1 pr-2 active:opacity-65"
        >
          <Text className="text-[16px] font-jakarta-medium text-[#007AFF]">
            Cancel
          </Text>
        </Pressable>

        <Text
          style={{ color: textPrimary }}
          className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
        >
          {isEditing ? "Edit Category" : "New Category"}
        </Text>

        <Pressable
          onPress={() => void handleSave()}
          disabled={saving}
          hitSlop={10}
          style={{ opacity: saving ? 0.5 : 1 }}
          className="py-1 pl-2 active:opacity-65"
        >
          <Text className="text-[16px] font-jakarta-bold text-[#007AFF]">
            {saving ? "Saving..." : "Save"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom, 24) + 32,
          gap: 16,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMessage && (
          <View
            style={{ borderCurve: "continuous" }}
            className="rounded-[22px] bg-[#FF3B30]/12 border border-[#FF3B30]/25 px-4 py-3 flex-row items-center gap-2.5"
          >
            <AlertCircle size={16} color="#FF3B30" strokeWidth={2.2} />
            <Text className="flex-1 text-[13px] font-jakarta-semibold text-[#D70015] dark:text-[#FF6961]">
              {errorMessage}
            </Text>
          </View>
        )}

        {/* Live Preview Card */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="rounded-[22px] p-5 items-center gap-3"
        >
          <CategoryBadge
            category={previewCategory}
            size={58}
            borderRadius={18}
          />
          <View className="items-center">
            <Text
              numberOfLines={1}
              style={{ color: textPrimary }}
              className="text-[17px] font-jakarta-bold"
            >
              {name.trim() || "Category Name"}
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-medium mt-0.5"
            >
              {type === "income" ? "Income Category" : "Expense Category"}
            </Text>
          </View>
        </View>

        {/* Expense | Income Segmented Switcher (hidden when locked to transaction direction) */}
        {!lockType && (
          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.08)"
                : "rgba(118,118,128,0.12)",
            }}
            className="flex-row p-1 rounded-2xl"
          >
            {(
              [
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
              ] as const
            ).map((opt) => {
              const selected = type === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setType(opt.value);
                  }}
                  style={{
                    backgroundColor: selected
                      ? isDark
                        ? "#2C2C2E"
                        : "#FFFFFF"
                      : "transparent",
                  }}
                  className="flex-1 py-2.5 rounded-xl items-center"
                >
                  <Text
                    style={{ color: selected ? textPrimary : textMuted }}
                    className={`text-[14px] ${
                      selected ? "font-jakarta-bold" : "font-jakarta-medium"
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Name Card */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="rounded-[22px] px-4 py-3.5 flex-row items-center justify-between gap-3"
        >
          <Text
            style={{ color: textPrimary }}
            className="text-[14px] font-jakarta-semibold w-24"
          >
            Name
          </Text>
          <TextInput
            value={name}
            onChangeText={(val) => {
              setName(val);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder={
              type === "income" ? "e.g. Side Hustle" : "e.g. Campus Mess"
            }
            placeholderTextColor={textMuted}
            maxLength={28}
            style={{ color: textPrimary }}
            className="flex-1 text-right text-[15px] font-jakarta-medium py-0.5"
          />
        </View>

        {/* Color Swatch Picker */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="rounded-[22px] p-4 gap-3"
        >
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px]"
          >
            Tint Color
          </Text>
          <View className="flex-row flex-wrap gap-3">
            {APPLE_CATEGORY_COLORS.map((swatch) => {
              const selected = color.toUpperCase() === swatch.hex.toUpperCase();
              return (
                <Pressable
                  key={swatch.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setColor(swatch.hex);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={swatch.label}
                  style={{
                    backgroundColor: swatch.hex,
                    borderWidth: selected ? 3 : 0,
                    borderColor: isDark ? "#FFFFFF" : "#1C1C1E",
                  }}
                  className="w-10 h-10 rounded-full items-center justify-center"
                >
                  {selected && (
                    <Check size={16} color="#FFFFFF" strokeWidth={2.8} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Icon Source Switcher + Picker */}
        <View
          style={{
            backgroundColor: cardBg,
            borderColor,
            borderWidth: 1,
            borderCurve: "continuous",
          }}
          className="rounded-[22px] p-4 gap-3.5"
        >
          <Text
            style={{ color: textMuted }}
            className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px]"
          >
            Icon Source
          </Text>

          <View
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.08)"
                : "rgba(118,118,128,0.12)",
            }}
            className="flex-row p-1 rounded-2xl"
          >
            {(
              [
                { value: "lucide", label: "Icon Library" },
                { value: "image", label: "Upload Custom Icon" },
              ] as const
            ).map((opt) => {
              const selected = iconSource === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setIconSource(opt.value);
                  }}
                  style={{
                    backgroundColor: selected
                      ? isDark
                        ? "#2C2C2E"
                        : "#FFFFFF"
                      : "transparent",
                  }}
                  className="flex-1 py-2 rounded-xl items-center"
                >
                  <Text
                    style={{ color: selected ? textPrimary : textMuted }}
                    className={`text-[13px] ${
                      selected ? "font-jakarta-bold" : "font-jakarta-medium"
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {iconSource === "lucide" ? (
            <View className="gap-3">
              {/* Searchable Lucide Library */}
              <View
                style={{ backgroundColor: subtleBg }}
                className="flex-row items-center gap-2 px-3 h-10 rounded-xl"
              >
                <Search size={15} color={textMuted} />
                <TextInput
                  value={iconQuery}
                  onChangeText={setIconQuery}
                  placeholder="Search 40+ icons (coffee, gym, bus...)"
                  placeholderTextColor={textMuted}
                  style={{ color: textPrimary }}
                  className="flex-1 text-[13px] font-jakarta-medium py-0"
                />
                {iconQuery.length > 0 && (
                  <Pressable onPress={() => setIconQuery("")} hitSlop={8}>
                    <X size={14} color={textMuted} />
                  </Pressable>
                )}
              </View>

              <View className="flex-row flex-wrap gap-2">
                {filteredIcons.map((entry) => {
                  const IconComp = entry.icon;
                  const selected = iconName === entry.name;
                  return (
                    <Pressable
                      key={entry.name}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setIconName(entry.name);
                        setIconSource("lucide");
                      }}
                      style={{
                        backgroundColor: selected
                          ? color
                          : isDark
                            ? "rgba(255,255,255,0.06)"
                            : "#F2F2F7",
                        borderWidth: selected ? 1.5 : 0,
                        borderColor: isDark ? "#FFFFFF" : "#1C1C1E",
                        borderCurve: "continuous",
                      }}
                      className="w-[46px] h-[46px] rounded-2xl items-center justify-center"
                    >
                      <IconComp
                        size={20}
                        color={selected ? "#FFFFFF" : textPrimary}
                        strokeWidth={2.1}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View className="items-center py-3 gap-3">
              {customImageUri ? (
                <Image
                  source={{ uri: customImageUri }}
                  style={{ width: 72, height: 72, borderRadius: 20 }}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={{ backgroundColor: subtleBg }}
                  className="w-18 h-18 rounded-[20px] items-center justify-center"
                >
                  <ImagePlus size={26} color="#007AFF" />
                </View>
              )}

              <Pressable
                disabled={imageBusy}
                onPress={() => void handlePickCustomIcon()}
                className="px-5 h-11 rounded-full bg-[#007AFF] flex-row items-center justify-center gap-2 active:opacity-85"
              >
                {imageBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <ImagePlus size={16} color="#FFFFFF" />
                )}
                <Text className="text-[14px] font-jakarta-bold text-white">
                  {customImageUri ? "Change Custom Icon" : "Choose Image"}
                </Text>
              </Pressable>
              <Text
                style={{ color: textMuted }}
                className="text-[11px] font-jakarta text-center"
              >
                Saved privately on this device inside rounded category badges.
              </Text>
            </View>
          )}
        </View>

        {/* Delete Custom Category */}
        {isEditing && editingCategory && (
          <View className="gap-2.5">
            <Pressable
              onPress={() => setConfirmDelete((v) => !v)}
              style={{
                backgroundColor: cardBg,
                borderColor: confirmDelete
                  ? "rgba(255,59,48,0.45)"
                  : borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="h-12 rounded-[22px] flex-row items-center justify-center gap-2 active:opacity-75"
            >
              <Trash2 size={16} color="#FF3B30" />
              <Text className="text-[14px] font-jakarta-bold text-[#FF3B30]">
                Delete Custom Category
              </Text>
            </Pressable>

            {confirmDelete && (
              <View
                style={{
                  backgroundColor: isDark
                    ? "rgba(255,59,48,0.14)"
                    : "#FFEAEA",
                  borderColor: "rgba(255,59,48,0.35)",
                  borderWidth: 1,
                  borderCurve: "continuous",
                }}
                className="rounded-[22px] p-4 gap-3"
              >
                <Text
                  style={{ color: textPrimary }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  Delete &ldquo;{editingCategory.name}&rdquo;?
                </Text>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta leading-[17px]"
                >
                  Any existing transactions in this category will be safely
                  reassigned to &ldquo;Other&rdquo;.
                </Text>
                <View className="flex-row gap-2.5">
                  <Pressable
                    onPress={() => setConfirmDelete(false)}
                    style={{
                      backgroundColor: cardBg,
                      borderColor,
                      borderWidth: 1,
                    }}
                    className="flex-1 h-10 rounded-xl items-center justify-center"
                  >
                    <Text
                      style={{ color: textPrimary }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={deleting}
                    onPress={() => void handleDelete()}
                    className="flex-1 h-10 rounded-xl bg-[#FF3B30] items-center justify-center"
                  >
                    <Text className="text-[13px] font-jakarta-bold text-white">
                      {deleting ? "Deleting..." : "Confirm Delete"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
