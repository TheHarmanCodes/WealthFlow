import React from "react";
import { Platform, Pressable, View, useColorScheme } from "react-native";
import { HapticsController as Haptics } from "@/utils/haptics";
import { Check, Smartphone, Type, X } from "lucide-react-native";
import { AppText } from "@/components/ui/app-text";
import { formatMoney } from "@/utils/currency";
import { type AndroidFontPreference } from "@/lib/preferences";
import { INTER_FONT_FAMILIES } from "@/theme/typography";
import { AnimatedBottomSheet } from "./animated-bottom-sheet";

interface FontPickerSheetProps {
  visible: boolean;
  selectedFont: AndroidFontPreference;
  onSelect: (font: AndroidFontPreference) => void;
  onClose: () => void;
}

const FONT_OPTIONS: {
  id: AndroidFontPreference;
  title: string;
  subtitle: string;
  previewFamily: string | undefined;
  Icon: React.ComponentType<{ size?: number; color?: string }>;
}[] = [
  {
    id: "inter",
    title: "Inter",
    subtitle: "Crisp modern typeface.",
    previewFamily: INTER_FONT_FAMILIES.semibold,
    Icon: Type,
  },
  {
    id: "system",
    title: "System Default",
    subtitle: "Use your Android device's default fonts.",
    previewFamily: undefined,
    Icon: Smartphone,
  },
];

export function FontPickerSheet({
  visible,
  selectedFont,
  onSelect,
  onClose,
}: FontPickerSheetProps) {
  const isDark = useColorScheme() === "dark";

  if (Platform.OS !== "android") {
    return null;
  }

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {(requestClose) => (
        <View className="px-5">
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-1 pr-3">
              <AppText
                variant="title"
                weight="bold"
                className="text-black dark:text-white"
              >
                App Font
              </AppText>
              <AppText
                variant="caption"
                className="text-[#6B7280] dark:text-[#98989D] mt-0.5"
              >
                Choose how numbers and text render across WealthFlow
              </AppText>
            </View>

            <Pressable
              onPress={() => requestClose()}
              accessibilityLabel="Close font picker"
              android_ripple={{
                color: "rgba(120,120,128,0.2)",
                borderless: true,
              }}
              className="w-8 h-8 rounded-full bg-black/[0.07] dark:bg-white/[0.12] items-center justify-center"
            >
              <X size={16} color={isDark ? "#FFFFFF" : "#000000"} />
            </Pressable>
          </View>

          <View className="rounded-[18px] overflow-hidden bg-white dark:bg-[#2C2C2E]">
            {FONT_OPTIONS.map((option, idx) => {
              const isSelected = option.id === selectedFont;
              const Icon = option.Icon;
              const isLast = idx === FONT_OPTIONS.length - 1;

              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelect(option.id);
                    requestClose();
                  }}
                  android_ripple={{
                    color: isDark
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(0,0,0,0.06)",
                  }}
                  className={`flex-row items-center px-4 py-4 ${
                    !isLast
                      ? "border-b border-black/[0.05] dark:border-white/[0.07]"
                      : ""
                  }`}
                >
                  <View
                    className={`w-10 h-10 rounded-[12px] items-center justify-center mr-3.5 ${
                      isSelected
                        ? "bg-[#007AFF]/15"
                        : "bg-black/[0.05] dark:bg-white/[0.08]"
                    }`}
                  >
                    <Icon
                      size={19}
                      color={
                        isSelected ? "#007AFF" : isDark ? "#FFFFFF" : "#000000"
                      }
                    />
                  </View>

                  <View className="flex-1 pr-2">
                    <View className="flex-row items-center gap-2">
                      <AppText
                        variant="body"
                        weight="semibold"
                        preserveFontFamily
                        className="text-black dark:text-white"
                        style={{
                          fontFamily: option.previewFamily,
                          fontWeight: option.id === "inter" ? "400" : "600",
                        }}
                      >
                        {option.title}
                      </AppText>
                      <AppText
                        variant="caption"
                        tabularNums
                        preserveFontFamily
                        className="text-[#007AFF]"
                        style={{
                          fontFamily: option.previewFamily,
                          fontWeight: option.id === "inter" ? "400" : "600",
                        }}
                      >
                        {formatMoney(48924.5, "INR")}
                      </AppText>
                    </View>
                    <AppText
                      variant="caption"
                      className="text-[#6B7280] dark:text-[#98989D] mt-0.5"
                    >
                      {option.subtitle}
                    </AppText>
                  </View>

                  {isSelected && (
                    <View className="w-6 h-6 rounded-full bg-[#007AFF] items-center justify-center">
                      <Check size={14} color="#FFFFFF" strokeWidth={2.8} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </AnimatedBottomSheet>
  );
}
