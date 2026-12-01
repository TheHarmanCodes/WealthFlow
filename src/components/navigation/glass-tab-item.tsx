import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { cn } from "@/lib/cn";

// ─── Tunable constants (unchanged) ────────────────────────────────────────────
const RIPPLE_SIZE = 95;
const RIPPLE_SCALE_FROM = 0.75;
const FADE_IN_OPACITY_MS = 100;
const SCALE_IN_MS = 200;
const FADE_OUT_MS = 350;

const RIPPLE_GREY_LIGHT = "rgba(0, 0, 0, 0.08)";
const RIPPLE_GREY_DARK = "rgba(255, 255, 255, 0.12)";
const RIPPLE_BLUE = "rgba(0, 122, 255, 0.14)";

// ─── Microscopic stardust sprinkles (computed once at module load) ────────────
const CENTER = RIPPLE_SIZE / 2;
const MAX_R = CENTER - 2;
const SPRINKLE_COUNT = 580; // Dense, fine micro-glitter

const SPRINKLES = (() => {
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  return Array.from({ length: SPRINKLE_COUNT }, () => {
    const angle = rand() * Math.PI * 2;
    const distRatio = Math.sqrt(rand());
    const dist = distRatio * MAX_R;
    return {
      cx: Number((CENTER + Math.cos(angle) * dist).toFixed(2)),
      cy: Number((CENTER + Math.sin(angle) * dist).toFixed(2)),
      r: Number((0.14 + rand() * 0.16).toFixed(2)), // Microscopic pinpoint dots
      opacity: Number(
        ((1 - distRatio * 0.55) * (0.35 + rand() * 0.55)).toFixed(3),
      ),
    };
  });
})();
// ─────────────────────────────────────────────────────────────────────────────

export interface GlassTabItemProps {
  name: string;
  label: string;
  isFocused: boolean;
  isDark: boolean;
  onPress: () => void;
  onLongPress: () => void;
  renderIcon: (props: { color: string; size: number }) => React.ReactNode;
}

export function GlassTabItem({
  label,
  isFocused,
  isDark,
  onPress,
  onLongPress,
  renderIcon,
}: GlassTabItemProps) {
  const iconColor = isFocused ? "#007AFF" : isDark ? "#FFFFFF" : "#000000";

  // Tracks whether the current press started on an active (blue) or inactive (grey) tab
  const [sprinkleBlue, setSprinkleBlue] = useState(false);

  // ─── Base ripple shared values (unchanged) ───────────────────────────────
  const rippleOpacity = useSharedValue(0);
  const rippleScale = useSharedValue(RIPPLE_SCALE_FROM);
  const rippleIsBlue = useSharedValue(0);
  const pressInTime = useSharedValue(0);

  // ─── Independent self-vanishing sparkle burst shared values ──────────────
  const sprinkleOpacity = useSharedValue(0);
  const sprinkleScale = useSharedValue(0.82);

  function handlePressIn() {
    rippleIsBlue.set(isFocused ? 1 : 0);
    setSprinkleBlue(isFocused);

    rippleScale.set(RIPPLE_SCALE_FROM);
    pressInTime.set(Date.now());

    // 1. Base circular ripple (stays lit while held, fades on release)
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

    // 2. Fleeting sprinkle burst (flashes in and vanishes on its own, even if held)
    sprinkleOpacity.set(0);
    sprinkleScale.set(0.82);
    sprinkleOpacity.set(
      withSequence(
        withTiming(1, { duration: 75, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) }),
      ),
    );
    sprinkleScale.set(
      withTiming(1.06, { duration: 295, easing: Easing.out(Easing.cubic) }),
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

  const greyColor = isDark ? RIPPLE_GREY_DARK : RIPPLE_GREY_LIGHT;

  const rippleStyle = useAnimatedStyle(() => {
    const blue = rippleIsBlue.get() === 1;
    return {
      opacity: rippleOpacity.get(),
      transform: [{ scale: rippleScale.get() }],
      backgroundColor: blue ? RIPPLE_BLUE : greyColor,
    };
  }, [greyColor]);

  const sprinkleStyle = useAnimatedStyle(() => ({
    opacity: sprinkleOpacity.get(),
    transform: [{ scale: sprinkleScale.get() }],
  }));

  const sprinkleColor = sprinkleBlue
    ? "#5AC8FA"
    : isDark
      ? "#FFFFFF"
      : "#000000";
  const sprinkleAlphaMultiplier = !sprinkleBlue && !isDark ? 0.65 : 1;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      className="flex-1 h-full items-center justify-center"
    >
      {/* Existing circular touch ripple */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            width: RIPPLE_SIZE,
            height: RIPPLE_SIZE,
            borderRadius: 9999,
            overflow: "hidden",
          },
          rippleStyle,
        ]}
      >
        {/* GPU-cached micro-sprinkles that bloom and vanish on their own */}
        <Animated.View
          pointerEvents="none"
          renderToHardwareTextureAndroid
          style={[StyleSheet.absoluteFill, sprinkleStyle]}
        >
          <Svg
            width={RIPPLE_SIZE}
            height={RIPPLE_SIZE}
            viewBox={`0 0 ${RIPPLE_SIZE} ${RIPPLE_SIZE}`}
          >
            {SPRINKLES.map((dot, idx) => (
              <Circle
                key={idx}
                cx={dot.cx}
                cy={dot.cy}
                r={dot.r}
                fill={sprinkleColor}
                fillOpacity={dot.opacity * sprinkleAlphaMultiplier}
              />
            ))}
          </Svg>
        </Animated.View>
      </Animated.View>

      {/* Icon + label (unchanged) */}
      <View className="items-center justify-center gap-0.5">
        <View className="h-5 items-center justify-center">
          {renderIcon({ color: iconColor, size: 26 })}
        </View>
        <Text
          numberOfLines={1}
          className={cn(
            "text-[10px] leading-[13px] text-center",
            isFocused
              ? "font-jakarta-bold text-[#007AFF]"
              : "font-jakarta-medium text-black dark:text-white",
          )}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
