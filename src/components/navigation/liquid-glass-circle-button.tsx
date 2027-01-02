import React from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { SymbolView } from "expo-symbols";
import { X } from "lucide-react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { usePreferences } from "@/lib/preferences";
import { useResolvedColorScheme } from "@/components/navigation/system-bars-controller";
import { cn } from "@/lib/cn";
import { hapticSelection } from "@/utils/haptics";

// Navbar-matched ripple & glass constants
const BUTTON_RIPPLE_SIZE = 54;
const RIPPLE_SCALE_FROM = 0.55;
const FADE_IN_OPACITY_MS = 100;
const SCALE_IN_MS = 250;
const FADE_OUT_MS = 350;

const RIPPLE_GREY_LIGHT = "rgba(0, 0, 0, 0.08)";
const RIPPLE_GREY_DARK = "rgba(255, 255, 255, 0.12)";

function canUseNativeIosLiquidGlass(): boolean {
  if (Platform.OS !== "ios") return false;
  try {
    return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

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
 * - iOS 26+ (when native Liquid Glass API is available): uses system GlassView.
 * - iOS 18 and earlier / Android: uses expo-blur BlurView with dimezisBlurViewSdk31Plus.
 *   When no `blurTarget` is supplied on Android (e.g., modal headers), uses a crisp
 *   elevated translucent fallback fill so icons remain sharp with zero #55960 issue.
 */
export function LiquidGlassSurface({
  blurTarget,
  intensityOverride,
  tintAlphaLight = 0.46,
  tintAlphaDark = 0.92,
  interactive = false,
}: LiquidGlassSurfaceProps) {
  const isDark = useResolvedColorScheme() === "dark";
  const { prefs } = usePreferences();
  const useNativeIosGlass = canUseNativeIosLiquidGlass();
  const intensity = intensityOverride ?? prefs.glassBlurIntensity;
  const isLegacyAndroidBlurFallback =
    Platform.OS === "android" &&
    typeof Platform.Version === "number" &&
    Platform.Version < 31;
  const hasNoAndroidBlurTarget = Platform.OS === "android" && !blurTarget;
  const effectiveTintLight =
    isLegacyAndroidBlurFallback || hasNoAndroidBlurTarget
      ? Math.max(tintAlphaLight, 0.90)
      : tintAlphaLight;
  const effectiveTintDark =
    isLegacyAndroidBlurFallback || hasNoAndroidBlurTarget
      ? Math.max(tintAlphaDark, 0.86)
      : tintAlphaDark;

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
        tint={isDark ? "dark" : "systemMaterialLight"}
        blurMethod={blurTarget ? "dimezisBlurViewSdk31Plus" : "none"}
        blurTarget={blurTarget}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: isDark
              ? `rgba(28, 28, 32, ${effectiveTintDark})`
              : `rgba(255, 255, 255, ${effectiveTintLight})`,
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
  /** Built-in close icon ("xmark" SF Symbol on iOS Liquid Glass, Lucide X elsewhere). */
  icon?: "close";
  iconSize?: number;
  /** Button diameter in dp/pt (defaults to 40 when omitted and no className override). */
  size?: number;
  hitSlop?: number;
  testID?: string;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Reusable circular Liquid Glass button with:
 * - iOS 26+: genuine native Apple Liquid Glass (GlassView + SF Symbol xmark when icon="close")
 * - iOS <=18: UIVisualEffectView BlurView fallback
 * - Android: frosted circle with hairline border + pure native android_ripple
 *   (or existing unclipped ripple when children/custom header ring are used).
 */
export function LiquidGlassCircleButton({
  onPress,
  accessibilityLabel,
  blurTarget,
  intensityOverride,
  buttonRef,
  disableRipple = false,
  icon,
  iconSize,
  size,
  hitSlop = 8,
  testID,
  children,
  className,
}: LiquidGlassCircleButtonProps) {
  const isDark = useResolvedColorScheme() === "dark";
  const { handlePressIn, handlePressOut, rippleStyle } = useGlassRipple(isDark);
  const useNativeIosGlass = canUseNativeIosLiquidGlass();
  const isAndroid = Platform.OS === "android";
  const iconColor = isDark ? "#FFFFFF" : "#000000";
  const resolvedIconSize = iconSize ?? (size && size <= 36 ? 16 : 18);
  const useAndroidNativeRipple = isAndroid && Boolean(icon) && !disableRipple;
  const androidRippleColor = isDark ? RIPPLE_GREY_DARK : RIPPLE_GREY_LIGHT;

  const visualSize = size ?? 40;
  const resolvedSlop = Math.max(0, hitSlop);
  const expandCloseTarget = icon === "close" && resolvedSlop > 0;
  const touchSize = visualSize + resolvedSlop * 2;

  const sizeStyle = size ? { width: size, height: size } : undefined;

  const handlePress = () => {
    if (icon === "close") {
      hapticSelection();
    }
    onPress();
  };

  const content =
    children ??
    (icon === "close" ? (
      Platform.OS === "ios" ? (
        <SymbolView
          name="xmark"
          size={resolvedIconSize - 1}
          tintColor={iconColor}
          weight="semibold"
        />
      ) : (
        <X size={resolvedIconSize} color={iconColor} strokeWidth={2.3} />
      )
    ) : null);

  if (expandCloseTarget) {
    return (
      <View
        collapsable={false}
        style={{
          width: touchSize,
          height: touchSize,
          margin: -resolvedSlop,
        }}
        className={cn("items-center justify-center", className)}
      >
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          android_ripple={
            useAndroidNativeRipple
              ? {
                  color: androidRippleColor,
                  borderless: true,
                  radius: Math.round(visualSize / 2),
                  foreground: true,
                }
              : undefined
          }
          onPressIn={
            disableRipple || useAndroidNativeRipple ? undefined : handlePressIn
          }
          onPressOut={
            disableRipple || useAndroidNativeRipple ? undefined : handlePressOut
          }
          onPress={handlePress}
          className="w-full h-full items-center justify-center"
        >
          <View
            ref={buttonRef}
            collapsable={false}
            style={{ width: visualSize, height: visualSize }}
            className="rounded-full items-center justify-center"
          >
            {!disableRipple && !useAndroidNativeRipple && (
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

            {content}

            {/* Hairline border ring (iOS GlassView renders its own specular edge) */}
            {!useNativeIosGlass && (
              <View
                pointerEvents="none"
                style={{
                  borderColor: isDark
                    ? "rgba(255, 255, 255, 0.18)"
                    : "rgba(0, 0, 0, 0.10)",
                }}
                className="absolute inset-0 rounded-full border"
              />
            )}
          </View>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      ref={buttonRef}
      collapsable={false}
      style={sizeStyle}
      className={cn(
        !size && "w-10 h-10",
        "rounded-full items-center justify-center",
        className,
      )}
    >
      {/* Unclipped circular touch ripple (used for existing header/ring buttons) */}
      {!disableRipple && !useAndroidNativeRipple && (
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
        testID={testID}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        android_ripple={
          useAndroidNativeRipple
            ? {
                color: androidRippleColor,
                borderless: false,
                foreground: true,
              }
            : undefined
        }
        onPressIn={
          disableRipple || useAndroidNativeRipple ? undefined : handlePressIn
        }
        onPressOut={
          disableRipple || useAndroidNativeRipple ? undefined : handlePressOut
        }
        onPress={handlePress}
        style={
          useAndroidNativeRipple
            ? { overflow: "hidden" }
            : undefined
        }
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

        {content}
      </Pressable>

      {/* Hairline border ring (iOS GlassView renders its own specular edge) */}
      {!useNativeIosGlass && (
        <View
          pointerEvents="none"
          style={{
            borderColor: isDark
              ? "rgba(255, 255, 255, 0.18)"
              : "rgba(0, 0, 0, 0.10)",
          }}
          className="absolute inset-0 rounded-full border"
        />
      )}
    </View>
  );
}
