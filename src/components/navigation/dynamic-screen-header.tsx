import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Calendar,
  Download,
  MoreVertical,
  Settings,
} from "lucide-react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  LiquidGlassCircleButton,
  LiquidGlassSurface,
  useGlassRipple,
} from "./liquid-glass-circle-button";

// ─── Header top margin & status-bar scrim controls ────────────────────────────
export const HEADER_TOP_MARGIN = 12;

// Top status-bar scrim controls (covers signal/battery/notification area without covering the heading)
const TOP_SCRIM_EXTRA_HEIGHT = 18;
const TOP_SCRIM_LOCATIONS = [0, 0.4, 0.75, 1] as const;
const TOP_SCRIM_COLORS_DARK = [
  "rgba(0, 0, 0, 0.78)",
  "rgba(0, 0, 0, 0.42)",
  "rgba(0, 0, 0, 0.12)",
  "rgba(0, 0, 0, 0)",
] as const;
const TOP_SCRIM_COLORS_LIGHT = [
  "rgba(248, 250, 252, 0.80)",
  "rgba(248, 250, 252, 0.44)",
  "rgba(248, 250, 252, 0.14)",
  "rgba(248, 250, 252, 0)",
] as const;

const MENU_OPTIONS = [
  { id: "date-range", label: "Date Range Filter", Icon: Calendar },
  { id: "export", label: "Export Statement", Icon: Download },
  { id: "preferences", label: "App Preferences", Icon: Settings },
] as const;

export type HeaderMenuOptionId = (typeof MENU_OPTIONS)[number]["id"];

export interface HeaderExtraMenuOption {
  id: string;
  label: string;
  Icon: React.ComponentType<{
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
}

export interface DynamicScreenHeaderProps {
  title?: string;
  blurTarget?: React.RefObject<View | null>;
  topOffset?: number;
  onBackPress?: () => void;
  onMenuPress?: () => void;
  menuOptionIds?: readonly HeaderMenuOptionId[];
  onSelectOption?: (optionId: HeaderMenuOptionId) => void;
  extraMenuOptions?: HeaderExtraMenuOption[];
  onSelectExtraOption?: (optionId: string) => void;
}

interface MenuOptionRowProps {
  label: string;
  Icon: React.ComponentType<{
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
  isDark: boolean;
  onPress: () => void;
}

function MenuOptionRow({ label, Icon, isDark, onPress }: MenuOptionRowProps) {
  const { handlePressIn, handlePressOut, rippleStyle } = useGlassRipple(isDark);
  const contentColor = isDark ? "#FFFFFF" : "#000000";

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="button"
      className="relative flex-row items-center gap-2 px-4 py-3 overflow-hidden"
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, rippleStyle]}
      />
      <Icon size={15} color={contentColor} strokeWidth={2} />
      <Text
        style={{ color: contentColor }}
        className="text-[14px] leading-[20px] font-jakarta-medium"
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function DynamicScreenHeader({
  title,
  blurTarget,
  topOffset,
  onBackPress,
  onMenuPress,
  menuOptionIds,
  onSelectOption,
  extraMenuOptions,
  onSelectExtraOption,
}: DynamicScreenHeaderProps) {
  const visibleMenuOptions = menuOptionIds
    ? MENU_OPTIONS.filter((opt) => menuOptionIds.includes(opt.id))
    : MENU_OPTIONS;
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const useNativeIosGlass = Platform.OS === "ios" && isLiquidGlassAvailable();
  const router = useRouter();
  const resolvedTopOffset =
    topOffset ?? Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuTop, setMenuTop] = useState(resolvedTopOffset + 64);
  const buttonRef = useRef<View | null>(null);
  const isClosing = useRef(false);
  const pendingAfterCloseRef = useRef<(() => void) | undefined>(undefined);

  // Origin-anchored popover animation state (expands from / collapses to the 40×40 ring)
  const menuScale = useSharedValue(0.15);
  const menuOpacity = useSharedValue(0);
  const menuWidth = useSharedValue(200);
  const menuHeight = useSharedValue(148);

  useEffect(() => {
    if (!menuVisible) return;
    isClosing.current = false;
    menuScale.set(0.15);
    menuOpacity.set(0);
    menuScale.set(
      withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic) }),
    );
    menuOpacity.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }),
    );
  }, [menuVisible, menuScale, menuOpacity]);

  const finishClose = useCallback(() => {
    const afterClose = pendingAfterCloseRef.current;
    pendingAfterCloseRef.current = undefined;
    isClosing.current = false;
    setMenuVisible(false);
    afterClose?.();
  }, []);

  const closeMenu = useCallback(
    (onAfterClose?: () => void) => {
      if (isClosing.current || !menuVisible) return;
      isClosing.current = true;
      pendingAfterCloseRef.current = onAfterClose;

      menuOpacity.set(
        withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
      );
      menuScale.set(
        withTiming(
          0.15,
          { duration: 160, easing: Easing.in(Easing.cubic) },
          (finished) => {
            if (finished) {
              runOnJS(finishClose)();
            }
          },
        ),
      );
    },
    [finishClose, menuOpacity, menuScale, menuVisible],
  );

  const menuAnimatedStyle = useAnimatedStyle(() => {
    const originOffsetX = menuWidth.get() / 2 - 20;
    const originOffsetY = -menuHeight.get() / 2;
    const transform = [
      { translateX: originOffsetX },
      { translateY: originOffsetY },
      { scale: menuScale.get() },
      { translateX: -originOffsetX },
      { translateY: -originOffsetY },
    ];
    if (useNativeIosGlass) {
      return { transform };
    }
    return {
      opacity: menuOpacity.get(),
      transform,
    };
  }, [useNativeIosGlass]);

  // Close popover on Android hardware back button
  useEffect(() => {
    if (!menuVisible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeMenu();
      return true;
    });
    return () => sub.remove();
  }, [menuVisible, closeMenu]);

  const handleButtonPress = () => {
    if (onMenuPress) {
      onMenuPress();
      return;
    }

    setMenuTop(resolvedTopOffset + 60);
    setMenuVisible(true);
  };

  const handleOptionSelect = (id: (typeof MENU_OPTIONS)[number]["id"]) => {
    closeMenu(() => {
      if (id === "preferences") {
        router.push("/app-preferences");
      }
      onSelectOption?.(id);
    });
  };

  const handleExtraOptionSelect = (id: string) => {
    closeMenu(() => {
      onSelectExtraOption?.(id);
    });
  };

  const topScrimColors = isDark
    ? TOP_SCRIM_COLORS_DARK
    : TOP_SCRIM_COLORS_LIGHT;
  const iconColor = isDark ? "#FFFFFF" : "#000000";

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 1000 }]}
    >
      {/* Full-width top-0 downward-fading gradient scrim behind status bar */}
      <LinearGradient
        pointerEvents="none"
        colors={topScrimColors}
        locations={TOP_SCRIM_LOCATIONS}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: resolvedTopOffset + TOP_SCRIM_EXTRA_HEIGHT,
        }}
      />

      <View
        pointerEvents="box-none"
        style={{ paddingTop: resolvedTopOffset + 12, paddingBottom: 12 }}
        className={`flex-row items-center px-5 ${
          onBackPress || title ? "justify-between" : "justify-end"
        }`}
      >
        {/* Optional Top-Left: Reusable 40×40 Circular Liquid-Glass Back Button */}
        {onBackPress ? (
          <LiquidGlassCircleButton
            onPress={onBackPress}
            accessibilityLabel="Go back to dashboard"
            blurTarget={blurTarget}
          >
            <ArrowLeft size={18} color={iconColor} strokeWidth={2.2} />
          </LiquidGlassCircleButton>
        ) : title ? (
          <View className="min-h-[40px] justify-center pr-4">
            <Text
              numberOfLines={1}
              style={{ color: iconColor }}
              className="text-[28px] tracking-[-0.5px] font-jakarta-bold"
            >
              {title}
            </Text>
          </View>
        ) : null}

        {/* Fixed Top-Right: 40×40 Circular Liquid-Glass Three-Dots Button */}
        <LiquidGlassCircleButton
          buttonRef={buttonRef}
          onPress={handleButtonPress}
          accessibilityLabel="Open options menu"
          blurTarget={blurTarget}
        >
          <MoreVertical size={18} color={iconColor} strokeWidth={2.2} />
        </LiquidGlassCircleButton>
      </View>

      {/* Same-window transparent-backdrop popover menu so BlurView blurs BlurTargetView live */}
      {menuVisible && (
        <Pressable style={StyleSheet.absoluteFill} onPress={() => closeMenu()}>
          <Animated.View
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              if (width > 0) menuWidth.set(width);
              if (height > 0) menuHeight.set(height);
            }}
            className="absolute right-5 w-[206px] rounded-[24px]"
            style={[{ top: menuTop }, menuAnimatedStyle]}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              className="rounded-[24px]"
            >
              {/* Full-bleed clipping container (borderless so Android clips flush) */}
              <View className="rounded-[24px] overflow-hidden py-1.5">
                <LiquidGlassSurface
                  blurTarget={blurTarget}
                  tintAlphaLight={0.48}
                  tintAlphaDark={0.5}
                />

                {/* Layer 3 — extra + default menu options */}
                {extraMenuOptions && extraMenuOptions.length > 0 && (
                  <>
                    {extraMenuOptions.map(({ id, label, Icon }) => (
                      <MenuOptionRow
                        key={id}
                        label={label}
                        Icon={Icon}
                        isDark={isDark}
                        onPress={() => handleExtraOptionSelect(id)}
                      />
                    ))}
                    {visibleMenuOptions.length > 0 && (
                      <View
                        style={{
                          backgroundColor: isDark
                            ? "rgba(255, 255, 255, 0.10)"
                            : "rgba(0, 0, 0, 0.08)",
                        }}
                        className="h-px mx-3 my-1"
                      />
                    )}
                  </>
                )}

                {visibleMenuOptions.map(({ id, label, Icon }) => (
                  <MenuOptionRow
                    key={id}
                    label={label}
                    Icon={Icon}
                    isDark={isDark}
                    onPress={() => handleOptionSelect(id)}
                  />
                ))}
              </View>

              {/* Hairline Liquid Glass border overlaid */}
              <View
                pointerEvents="none"
                style={{
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.16)"
                    : "rgba(0, 0, 0, 0.08)",
                }}
                className="absolute inset-0 rounded-[24px] border"
              />
            </Pressable>
          </Animated.View>
        </Pressable>
      )}
    </View>
  );
}
