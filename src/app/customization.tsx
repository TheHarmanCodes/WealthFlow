import { BlurTargetView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useRouter } from "expo-router";
import React, { useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  ChevronRight,
  Lock,
  Plus,
} from "lucide-react-native";
import { HEADER_TOP_MARGIN } from "@/components/navigation/dynamic-screen-header";
import { LiquidGlassCircleButton } from "@/components/navigation/liquid-glass-circle-button";
import { TopStatusBarScrim } from "@/components/navigation/top-status-bar-scrim";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import { CategoryEditorModal } from "@/components/transactions/CategoryEditorModal";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  customRecordToCategoryMeta,
  type CustomCategoryRecord,
  type TransactionType,
} from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";

export default function CustomizationScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pageBlurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;

  const { customCategories } = useFinanceStore();

  const [activeType, setActiveType] = useState<TransactionType>("expense");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCustom, setEditingCustom] =
    useState<CustomCategoryRecord | null>(null);

  const builtInList =
    activeType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const customList = useMemo(
    () => customCategories.filter((c) => c.type === activeType),
    [activeType, customCategories],
  );

  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const dividerColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.07)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";
  const iconColor = isDark ? "#FFFFFF" : "#000000";

  return (
    <View style={{ flex: 1, backgroundColor: bgColor }}>
      <BlurTargetView ref={pageBlurTargetRef} style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingTop: headerTop + 68,
            paddingHorizontal: 16,
            paddingBottom: Math.max(insets.bottom, 24) + 32,
            gap: 18,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Segmented Switcher: Expense Categories | Income Categories */}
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
                { value: "expense", label: "Expense Categories" },
                { value: "income", label: "Income Categories" },
              ] as const
            ).map((opt) => {
              const selected = activeType === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setActiveType(opt.value);
                  }}
                  style={{
                    backgroundColor: selected
                      ? isDark
                        ? "#2C2C2E"
                        : "#FFFFFF"
                      : "transparent",
                  }}
                  className="flex-1 py-2.5 rounded-xl items-center justify-center"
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

          {/* User Custom Categories Section */}
          <View>
            <View className="flex-row items-center justify-between mb-2 px-1">
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px]"
              >
                Your Custom Categories ({customList.length})
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setEditingCustom(null);
                  setEditorOpen(true);
                }}
                className="flex-row items-center gap-1 active:opacity-75"
              >
                <Plus size={14} color="#007AFF" strokeWidth={2.5} />
                <Text className="text-[13px] font-jakarta-bold text-[#007AFF]">
                  Add Custom
                </Text>
              </Pressable>
            </View>

            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-[22px] overflow-hidden"
            >
              {customList.length === 0 ? (
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setEditingCustom(null);
                    setEditorOpen(true);
                  }}
                  className="py-6 px-5 items-center gap-2.5 active:opacity-80"
                >
                  <View className="w-11 h-11 rounded-2xl bg-[#007AFF]/12 items-center justify-center">
                    <Plus size={20} color="#007AFF" strokeWidth={2.4} />
                  </View>
                  <Text
                    style={{ color: textPrimary }}
                    className="text-[15px] font-jakarta-bold"
                  >
                    Create a Custom Category
                  </Text>
                  <Text
                    style={{ color: textMuted }}
                    className="text-[12px] font-jakarta text-center leading-[17px]"
                  >
                    Pick from 40+ icons or upload a custom photo badge for{" "}
                    {activeType === "income" ? "income" : "expense"} tracking.
                  </Text>
                </Pressable>
              ) : (
                customList.map((rec, idx) => {
                  const meta = customRecordToCategoryMeta(rec);
                  return (
                    <React.Fragment key={rec.id}>
                      {idx > 0 && (
                        <View
                          style={{
                            height: StyleSheet.hairlineWidth,
                            backgroundColor: dividerColor,
                          }}
                          className="ml-16"
                        />
                      )}
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setEditingCustom(rec);
                          setEditorOpen(true);
                        }}
                        className="flex-row items-center justify-between px-4 py-3 gap-3 active:opacity-75"
                      >
                        <View className="flex-row items-center gap-3 flex-1">
                          <CategoryBadge
                            category={meta}
                            size={40}
                            borderRadius={14}
                          />
                          <View className="flex-1">
                            <Text
                              numberOfLines={1}
                              style={{ color: textPrimary }}
                              className="text-[15px] font-jakarta-semibold"
                            >
                              {meta.label}
                            </Text>
                            <Text
                              style={{ color: textMuted }}
                              className="text-[11px] font-jakarta-medium mt-0.5"
                            >
                              {rec.iconSource === "image"
                                ? "Custom Image Badge"
                                : "Custom Icon"}{" "}
                              · Tap to edit
                            </Text>
                          </View>
                        </View>
                        <ChevronRight size={16} color={textMuted} />
                      </Pressable>
                    </React.Fragment>
                  );
                })
              )}
            </View>
          </View>

          {/* Built-In Categories Section */}
          <View>
            <Text
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-semibold uppercase tracking-[0.6px] mb-2 pl-1"
            >
              Built-in Categories ({builtInList.length})
            </Text>

            <View
              style={{
                backgroundColor: cardBg,
                borderColor,
                borderWidth: 1,
                borderCurve: "continuous",
              }}
              className="rounded-[22px] overflow-hidden"
            >
              {builtInList.map((cat, idx) => (
                <React.Fragment key={cat.id}>
                  {idx > 0 && (
                    <View
                      style={{
                        height: StyleSheet.hairlineWidth,
                        backgroundColor: dividerColor,
                      }}
                      className="ml-16"
                    />
                  )}
                  <View className="flex-row items-center justify-between px-4 py-3 gap-3">
                    <View className="flex-row items-center gap-3 flex-1">
                      <CategoryBadge
                        category={cat}
                        size={40}
                        borderRadius={14}
                      />
                      <Text
                        numberOfLines={1}
                        style={{ color: textPrimary }}
                        className="text-[15px] font-jakarta-semibold flex-1"
                      >
                        {cat.label}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
                      <Lock size={11} color={textMuted} />
                      <Text
                        style={{ color: textMuted }}
                        className="text-[10px] font-jakarta-semibold"
                      >
                        Default
                      </Text>
                    </View>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        </ScrollView>
      </BlurTargetView>

      {/* Fixed Top Bar Overlay */}
      <TopStatusBarScrim
        height={headerTop + 56}
        isDark={isDark}
        lightSurfaceRgb="242, 242, 247"
      />
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          paddingTop: headerTop,
          zIndex: 1000,
        }}
        className="flex-row items-center justify-between px-5 py-3"
      >
        <LiquidGlassCircleButton
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          blurTarget={pageBlurTargetRef}
        >
          <ArrowLeft size={18} color={iconColor} strokeWidth={2.2} />
        </LiquidGlassCircleButton>

        <Text
          style={{ color: textPrimary }}
          className="text-[17px] font-jakarta-bold tracking-[-0.3px]"
        >
          Customization
        </Text>

        <LiquidGlassCircleButton
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setEditingCustom(null);
            setEditorOpen(true);
          }}
          accessibilityLabel="Add custom category"
          blurTarget={pageBlurTargetRef}
        >
          <Plus size={18} color={iconColor} strokeWidth={2.3} />
        </LiquidGlassCircleButton>
      </View>

      <CategoryEditorModal
        visible={editorOpen}
        initialType={activeType}
        editingCategory={editingCustom}
        onClose={() => {
          setEditorOpen(false);
          setEditingCustom(null);
        }}
      />
    </View>
  );
}
