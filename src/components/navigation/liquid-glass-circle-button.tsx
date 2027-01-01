import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/cn";

// Navbar-matched ripple & glass constants
const BUTTON_RIPPLE_SIZE = 54;
const RIPPLE_SCALE_FROM = 0.55;
const FADE_IN_OPACITY_MS = 100;
const SCALE_IN_MS = 250;
const FADE_OUT_MS = 350;

const RIPPLE_GREY_LIGHT = "rgba(0, 0, 0, 0.08)";
const RIPPLE_GREY_DARK = "rgba(255, 255, 255, 0.12)";

export function useGlassRipple(isDark: boolean) {
  const rippleOpacity = useSharedValue(0);
  const rippleScale = useSharedValue(RIPPLE_SCALE_FROM);
  const pressInTime = useSharedValue(0);

  function handlePressIn() {
    rippleScale.set(RIPPLE_SCALE_FROM);
    pressInTime.set(Date.now());
    rippleOpacity.set(
      withTiming(1, {
        duration: FADE_IN_OPACITY_MS,
        easing: Easing.out(Easing.quad),
      }),
    );
    rippleScale.set(
      withTiming(1, {
        duration: SCALE_IN_MS,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }

  function handlePressOut() {
    const elapsed = Date.now() - pressInTime.get();
    const remaining = Math.max(0, SCALE_IN_MS - elapsed);
    rippleOpacity.set(
      withDelay(
        remaining,
        withTiming(0, {
          duration: FADE_OUT_MS,
          easing: Easing.out(Easing.ease),
        }),
      ),
    );
  }

  const rippleColor = isDark ? RIPPLE_GREY_DARK : RIPPLE_GREY_LIGHT;
  const rippleStyle = useAnimatedStyle(
    () => ({
      opacity: rippleOpacity.get(),
      transform: [{ scale: rippleScale.get() }],
      backgroundColor: rippleColor,
    }),
    [rippleColor],
  );

  return { handlePressIn, handlePressOut, rippleStyle };
}

export interface LiquidGlassSurfaceProps {
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  intensityOverride?: number;
  tintAlphaLight?: number;
  tintAlphaDark?: number;
  interactive?: boolean;
}

/**
 * Platform-aware Liquid Glass background layer:
 * - iOS (when native Liquid Glass is available): uses system GlassView controlled by device settings.
 * - Android / fallback: uses expo-blur BlurView driven by user's glassBlurIntensity preference.
 */
// 1. Inside LiquidGlassSurface
export function LiquidGlassSurface({
  blurTarget,
  intensityOverride,
  tintAlphaLight = 0.46,
  tintAlphaDark = 0.92, // ↑ was 0.48 — deepens the dark glass fill
  interactive = false,
}: LiquidGlassSurfaceProps) {
  const isDark = useColorScheme() === "dark";
  const { prefs } = usePreferences();
  const useNativeIosGlass = Platform.OS === "ios" && isLiquidGlassAvailable();
  const intensity = intensityOverride ?? prefs.glassBlurIntensity;

  if (useNativeIosGlass) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={isDark ? "dark" : "light"}
        isInteractive={interactive}
        style={StyleSheet.absoluteFill}
      />
    );
  }

  return (
    <>
      <BlurView
        intensity={intensity}
        tint={isDark ? "dark" : "systemMaterialLight"} // ← "dark" removes the grey material wash
        blurMethod={blurTarget ? "dimezisBlurView" : "none"}
        blurTarget={blurTarget}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: isDark
              ? `rgba(22, 22, 24, ${tintAlphaDark})` // ← deeper charcoal base
              : `rgba(255, 255, 255, ${tintAlphaLight})`,
          },
        ]}
      />
    </>
  );
}

export interface LiquidGlassCircleButtonProps {
  onPress: () => void;
  accessibilityLabel: string;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  intensityOverride?: number;
  buttonRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  disableRipple?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Reusable 40×40 circular Liquid Glass button with unclipped touch ripple,
 * adaptive platform blur/glass, and hairline border ring.
 */
export function LiquidGlassCircleButton({
  onPress,
  accessibilityLabel,
  blurTarget,
  intensityOverride,
  buttonRef,
  disableRipple = false,
  children,
  className,
}: LiquidGlassCircleButtonProps) {
  const isDark = useColorScheme() === "dark";
  const { handlePressIn, handlePressOut, rippleStyle } = useGlassRipple(isDark);
  const useNativeIosGlass = Platform.OS === "ios" && isLiquidGlassAvailable();

  return (
    <View
      ref={buttonRef}
      collapsable={false}
      className={cn(
        "w-10 h-10 rounded-full items-center justify-center",
        className,
      )}
    >
      {/* Unclipped circular touch ripple */}
      {!disableRipple && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              width: BUTTON_RIPPLE_SIZE,
              height: BUTTON_RIPPLE_SIZE,
              borderRadius: 9999,
            },
            rippleStyle,
          ]}
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPressIn={disableRipple ? undefined : handlePressIn}
        onPressOut={disableRipple ? undefined : handlePressOut}
        onPress={onPress}
        className="w-full h-full rounded-full items-center justify-center"
      >
        <View
          pointerEvents="none"
          className="absolute inset-0 rounded-full overflow-hidden"
        >
          <LiquidGlassSurface
            blurTarget={blurTarget}
            intensityOverride={intensityOverride}
            interactive={!disableRipple}
          />
        </View>

        {children}
      </Pressable>

      {/* Hairline border ring (iOS GlassView renders its own specular edge) */}
      {!useNativeIosGlass && (
        <View
          pointerEvents="none"
          style={{
            borderColor: isDark
              ? "rgba(255, 255, 255, 0.16)"
              : "rgba(0, 0, 0, 0.08)",
          }}
          className="absolute inset-0 rounded-full border"
        />
      )}
    </View>
  );
}
