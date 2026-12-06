import React, { useEffect } from "react";
import { View, useColorScheme } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

function TypingDot({
  delayMs,
  color,
  reducedMotion,
}: {
  delayMs: number;
  color: string;
  reducedMotion: boolean;
}) {
  const opacity = useSharedValue(0.35);
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      opacity.set(0.65);
      translateY.set(0);
      return;
    }

    opacity.set(
      withDelay(
        delayMs,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 280 }),
            withTiming(0.35, { duration: 360 }),
          ),
          -1,
          false,
        ),
      ),
    );
    translateY.set(
      withDelay(
        delayMs,
        withRepeat(
          withSequence(
            withTiming(-2.5, { duration: 280 }),
            withTiming(0, { duration: 360 }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [delayMs, opacity, reducedMotion, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: 7,
          height: 7,
          borderRadius: 999,
          backgroundColor: color,
        },
        animStyle,
      ]}
    />
  );
}

export function TypingIndicator() {
  const isDark = useColorScheme() === "dark";
  const reducedMotion = useReducedMotion();
  const dotColor = isDark ? "#A1A1AA" : "#6E6E73";

  return (
    <View style={{ opacity: 1 }} className="items-start">
      <View
        style={{
          borderCurve: "continuous",
          backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
          borderWidth: 1,
          borderColor: isDark
            ? "rgba(255,255,255,0.10)"
            : "rgba(0,0,0,0.06)",
        }}
        className="px-4 py-3.5 rounded-2xl rounded-tl-sm flex-row items-center gap-1.5"
      >
        <TypingDot delayMs={0} color={dotColor} reducedMotion={reducedMotion} />
        <TypingDot delayMs={140} color={dotColor} reducedMotion={reducedMotion} />
        <TypingDot delayMs={280} color={dotColor} reducedMotion={reducedMotion} />
      </View>
    </View>
  );
}
