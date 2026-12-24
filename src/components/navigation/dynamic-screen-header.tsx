import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, MoreVertical, Settings } from "lucide-react-native";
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

export interface HeaderMenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
  destructive?: boolean;
}

export interface HeaderLeftAction {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
}

export interface DynamicScreenHeaderProps {
  title?: string;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  topOffset?: number;
  onBackPress?: () => void;
  leftAction?: HeaderLeftAction;
  centerPill?: React.ReactNode;
  onMenuPress?: () => void;
  menuItems?: HeaderMenuItem[];
}

interface MenuOptionRowProps {
  label: string;
  icon: React.ReactNode;
  isDark: boolean;
  destructive?: boolean;
  onPress: () => void;
}

function MenuOptionRow({
  label,
  icon,
  isDark,
  destructive = false,
  onPress,
}: MenuOptionRowProps) {
  const contentColor = destructive
    ? isDark
      ? "#FF453A"
      : "#FF3B30"
    : isDark
      ? "#FFFFFF"
      : "#000000";
  const rippleColor = isDark
    ? "rgba(255, 255, 255, 0.16)"
    : "rgba(0, 0, 0, 0.12)";
  const iosPressedBg = isDark
    ? "rgba(255, 255, 255, 0.10)"
    : "rgba(0, 0, 0, 0.06)";

  return (
    <Pressable
      onPress={onPress}
      android_ripple={{
        color: rippleColor,
        borderless: false,
        foreground: true,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) =>
        Platform.OS === "ios" && pressed
          ? { backgroundColor: iosPressedBg }
          : undefined
      }
      className="flex-row items-center gap-2.5 px-4 py-3"
    >
      <View className="w-4 items-center justify-center">{icon}</View>
      <Text
        numberOfLines={1}
        style={{ color: contentColor }}
        className="text-[14px] leading-[20px] font-jakarta-medium flex-1"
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
  leftAction,
  centerPill,
  onMenuPress,
  menuItems = [],
}: DynamicScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const useNativeIosGlass = Platform.OS === "ios" && isLiquidGlassAvailable();
  const router = useRouter();
  const resolvedTopOffset =
    topOffset ?? Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuTop, setMenuTop] = useState(resolvedTopOffset + 64);
  const buttonRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const isClosing = useRef(false);
  const pendingAfterCloseRef = useRef<(() => void) | undefined>(undefined);
  const rippleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (rippleTimerRef.current !== null) {
        clearTimeout(rippleTimerRef.current);
        rippleTimerRef.current = null;
      }
    };
  }, []);

  // Origin-anchored popover animation state (expands from / collapses to the 40×40 ring)
  const menuScale = useSharedValue(0.15);
  const menuOpacity = useSharedValue(0);
  const menuWidth = useSharedValue(206);
  const menuHeight = useSharedValue(64);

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
      if (rippleTimerRef.current !== null) {
        clearTimeout(rippleTimerRef.current);
        rippleTimerRef.current = null;
      }
      if (isClosing.current || !menuVisible) return;
      isClosing.current = true;
      if (onAfterClose !== undefined) {
        pendingAfterCloseRef.current = onAfterClose;
      }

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

    setMenuTop(centerPill ? insets.top + 56 : resolvedTopOffset + 60);
    setMenuVisible(true);
  };

  const handleItemPress = (action: () => void) => {
    if (
      isClosing.current ||
      rippleTimerRef.current !== null ||
      pendingAfterCloseRef.current !== undefined
    ) {
      return;
    }
    pendingAfterCloseRef.current = action;
    if (Platform.OS === "android") {
      // Allow native android_ripple to visibly play before collapsing/unmounting the menu
      rippleTimerRef.current = setTimeout(() => {
        rippleTimerRef.current = null;
        closeMenu();
      }, 100);
      return;
    }
    closeMenu();
  };

  const topScrimColors = centerPill
    ? isDark
      ? (["rgba(0,0,0,0.96)", "rgba(0,0,0,0.72)", "rgba(0,0,0,0.22)", "rgba(0,0,0,0)"] as const)
      : (["rgba(242,242,247,0.96)", "rgba(242,242,247,0.74)", "rgba(242,242,247,0.24)", "rgba(242,242,247,0)"] as const)
    : isDark
      ? TOP_SCRIM_COLORS_DARK
      : TOP_SCRIM_COLORS_LIGHT;
  const iconColor = isDark ? "#FFFFFF" : "#000000";
  const floatingGlassShadow = isDark
    ? "0 4px 16px rgba(0, 0, 0, 0.42)"
    : "0 4px 16px rgba(15, 23, 42, 0.08)";

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 1000 }]}
    >
      {/* Full-width top-0 downward-fading gradient scrim behind status bar / floating header */}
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
          height: centerPill
            ? resolvedTopOffset + 66
            : resolvedTopOffset + TOP_SCRIM_EXTRA_HEIGHT,
        }}
      />

      {centerPill ? (
        <View
          pointerEvents="box-none"
          style={{ paddingTop: insets.top + 6, paddingBottom: 10 }}
          className="flex-row items-center justify-between px-4"
        >
          {/* Left: w-11 h-11 Circular Liquid Glass Button */}
          {leftAction ? (
            <Pressable
              onPress={leftAction.onPress}
              accessibilityRole="button"
              accessibilityLabel={leftAction.accessibilityLabel}
              style={{ boxShadow: floatingGlassShadow }}
              className="w-11 h-11 rounded-full overflow-hidden border border-black/[0.08] dark:border-white/[0.12] items-center justify-center active:scale-95"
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
                style={StyleSheet.absoluteFill}
                className="bg-[#F6F6F6]/[0.82] dark:bg-[#202020]/[0.82]"
              />
              {leftAction.icon}
            </Pressable>
          ) : (
            <View className="w-11 h-11" />
          )}

          {/* Center: Static Liquid Glass Title Pill */}
          <View
            style={{ boxShadow: floatingGlassShadow }}
            className="h-11 px-5 rounded-full overflow-hidden border border-black/[0.08] dark:border-white/[0.12] flex-row items-center justify-center"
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
              style={StyleSheet.absoluteFill}
              className="bg-[#F6F6F6]/[0.82] dark:bg-[#202020]/[0.82]"
            />
            {centerPill}
          </View>

          {/* Right: Matching Circular Liquid Glass ⋮ Button */}
          <View ref={buttonRef} collapsable={false}>
            <Pressable
              onPress={handleButtonPress}
              accessibilityRole="button"
              accessibilityLabel="Open options menu"
              style={{ boxShadow: floatingGlassShadow }}
              className="w-11 h-11 rounded-full overflow-hidden border border-black/[0.08] dark:border-white/[0.12] items-center justify-center active:scale-95"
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
                style={StyleSheet.absoluteFill}
                className="bg-[#F6F6F6]/[0.82] dark:bg-[#202020]/[0.82]"
              />
              <MoreVertical size={18} color={iconColor} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>
      ) : (
        <View
          pointerEvents="box-none"
          style={{ paddingTop: resolvedTopOffset + 12, paddingBottom: 12 }}
          className={`flex-row items-center px-5 ${
            onBackPress || leftAction || title ? "justify-between" : "justify-end"
          }`}
        >
          {/* Optional Top-Left: Back Button or Custom Left Action + Optional Title */}
          {onBackPress ? (
            <LiquidGlassCircleButton
              onPress={onBackPress}
              accessibilityLabel="Go back to dashboard"
              blurTarget={blurTarget}
            >
              <ArrowLeft size={18} color={iconColor} strokeWidth={2.2} />
            </LiquidGlassCircleButton>
          ) : leftAction ? (
            <View className="flex-row items-center gap-3 flex-1 pr-3">
              <LiquidGlassCircleButton
                onPress={leftAction.onPress}
                accessibilityLabel={leftAction.accessibilityLabel}
                blurTarget={blurTarget}
              >
                {leftAction.icon}
              </LiquidGlassCircleButton>
              {title ? (
                <Text
                  numberOfLines={1}
                  style={{ color: iconColor }}
                  className="text-[22px] tracking-[-0.4px] font-jakarta-bold flex-1"
                >
                  {title}
                </Text>
              ) : null}
            </View>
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
      )}

      {/* Same-window transparent-backdrop popover menu so BlurView blurs BlurTargetView live */}
      {menuVisible && (
        <Pressable style={StyleSheet.absoluteFill} onPress={() => closeMenu()}>
          <Animated.View
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              if (width > 0) menuWidth.set(width);
              if (height > 0) menuHeight.set(height);
            }}
            className="absolute right-5 w-[212px] rounded-[24px]"
            style={[{ top: menuTop }, menuAnimatedStyle]}
          >
            <Pressable
              onPress={(e) => e.stopPropagation()}
              className="rounded-[24px]"
            >
              {/* Full-bleed clipping container (borderless so Android clips ripples flush) */}
              <View
                style={{ borderRadius: 24, overflow: "hidden" }}
                className="rounded-[24px] overflow-hidden py-1"
              >
                <LiquidGlassSurface
                  blurTarget={blurTarget}
                  tintAlphaLight={0.48}
                  tintAlphaDark={0.5}
                />

                {/* Screen-specific menu items */}
                {menuItems.length > 0 && (
                  <>
                    {menuItems.map((item) => (
                      <MenuOptionRow
                        key={item.id}
                        label={item.label}
                        icon={item.icon}
                        destructive={item.destructive}
                        isDark={isDark}
                        onPress={() => handleItemPress(item.onPress)}
                      />
                    ))}
                    <View
                      style={{
                        height: StyleSheet.hairlineWidth,
                        backgroundColor: isDark
                          ? "rgba(255, 255, 255, 0.14)"
                          : "rgba(0, 0, 0, 0.10)",
                      }}
                      className="mx-3.5 my-1"
                    />
                  </>
                )}

                {/* Universal App Preferences item */}
                <MenuOptionRow
                  label="App Preferences"
                  icon={<Settings size={15} color={iconColor} strokeWidth={2} />}
                  isDark={isDark}
                  onPress={() =>
                    handleItemPress(() => router.push("/app-preferences"))
                  }
                />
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
