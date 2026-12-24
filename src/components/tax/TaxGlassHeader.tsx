import { BlurView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { LinearGradient } from "expo-linear-gradient";
import { ChevronLeft } from "lucide-react-native";
import React from "react";
import {
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface TaxGlassHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  rightSlot?: React.ReactNode;
}

/**
 * Floating BlurView glass top header for Tax Studio screens with circular back button
 * (ChevronLeft), centered title pill, and optional right badge/action slot.
 */
export function TaxGlassHeader({
  title,
  subtitle,
  onBack,
  blurTarget,
  rightSlot,
}: TaxGlassHeaderProps) {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const topPad = Math.max(insets.top, 12) + 8;

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const borderColor = isDark
    ? "rgba(255, 255, 255, 0.14)"
    : "rgba(0, 0, 0, 0.08)";
  const glassTintOverlay = isDark
    ? "rgba(28, 28, 30, 0.72)"
    : "rgba(255, 255, 255, 0.76)";
  const floatingShadow = isDark
    ? "0 4px 16px rgba(0, 0, 0, 0.45)"
    : "0 4px 16px rgba(15, 23, 42, 0.08)";

  const scrimColors = isDark
    ? ([
        "rgba(0,0,0,0.94)",
        "rgba(0,0,0,0.72)",
        "rgba(0,0,0,0.20)",
        "rgba(0,0,0,0)",
      ] as const)
    : ([
        "rgba(242,242,247,0.95)",
        "rgba(242,242,247,0.72)",
        "rgba(242,242,247,0.22)",
        "rgba(242,242,247,0)",
      ] as const);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
      }}
    >
      <LinearGradient
        pointerEvents="none"
        colors={scrimColors}
        locations={[0, 0.45, 0.78, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: topPad + 64,
        }}
      />

      <View
        pointerEvents="box-none"
        style={{ paddingTop: topPad, paddingBottom: 10 }}
        className="flex-row items-center justify-between px-5 gap-2"
      >
        {/* Left: Circular BlurView Back Button */}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
              () => {},
            );
            onBack();
          }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={{
            borderColor,
            borderWidth: StyleSheet.hairlineWidth,
            boxShadow: floatingShadow,
          }}
          className="w-11 h-11 rounded-full overflow-hidden items-center justify-center active:scale-95"
        >
          <BlurView
            intensity={75}
            tint={isDark ? "dark" : "light"}
            blurMethod={blurTarget ? "dimezisBlurView" : "none"}
            blurTarget={blurTarget}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: glassTintOverlay },
            ]}
          />
          <ChevronLeft size={21} color={textPrimary} strokeWidth={2.3} />
        </Pressable>

        {/* Center: Centered BlurView Title Pill */}
        <View
          style={{
            borderColor,
            borderWidth: StyleSheet.hairlineWidth,
            boxShadow: floatingShadow,
          }}
          className="h-11 px-4 rounded-full overflow-hidden items-center justify-center max-w-[58%]"
        >
          <BlurView
            intensity={75}
            tint={isDark ? "dark" : "light"}
            blurMethod={blurTarget ? "dimezisBlurView" : "none"}
            blurTarget={blurTarget}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: glassTintOverlay },
            ]}
          />
          <Text
            textRole="chrome"
            numberOfLines={1}
            style={{ color: textPrimary }}
            className="text-[15px] font-jakarta-bold tracking-[-0.2px]"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              textRole="chrome"
              numberOfLines={1}
              style={{ color: textSecondary }}
              className="text-[10px] font-jakarta-medium -mt-0.5"
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {/* Right: Badge or Action Slot (balanced width if omitted) */}
        <View className="min-w-[44px] items-end justify-center">
          {rightSlot ?? <View className="w-11 h-11" />}
        </View>
      </View>
    </View>
  );
}
