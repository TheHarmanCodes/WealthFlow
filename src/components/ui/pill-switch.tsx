import React, { useEffect } from "react";
import { Pressable, useColorScheme } from "react-native";
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const TRACK_WIDTH = 44;
const TRACK_HEIGHT = 28;

const OFF_THUMB_SIZE = 15;
const OFF_PADDING = 5;

const ON_THUMB_SIZE = 20;
const ON_PADDING = 3;
const ON_TRANSLATE_X = TRACK_WIDTH - ON_THUMB_SIZE - ON_PADDING; // 21

const OFF_TRACK_LIGHT = "#DCDCE2";
const OFF_TRACK_DARK = "#36363A";
const ON_TRACK = "#007AFF";

export interface PillSwitchProps {
  value: boolean;
  onValueChange: (nextValue: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

export function PillSwitch({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: PillSwitchProps) {
  const isDark = useColorScheme() === "dark";
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(value ? 1 : 0, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [value, progress]);

  const offTrackColor = isDark ? OFF_TRACK_DARK : OFF_TRACK_LIGHT;

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.get(),
      [0, 1],
      [offTrackColor, ON_TRACK],
    ),
  }), [offTrackColor]);

  const thumbStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const size = interpolate(p, [0, 1], [OFF_THUMB_SIZE, ON_THUMB_SIZE]);
    const translateX = interpolate(p, [0, 1], [OFF_PADDING, ON_TRANSLATE_X]);

    return {
      width: size,
      height: size,
      transform: [{ translateX }],
    };
  });

  return (
    <Pressable
      onPress={() => {
        if (!disabled) onValueChange(!value);
      }}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          {
            width: TRACK_WIDTH,
            height: TRACK_HEIGHT,
            borderRadius: 9999,
            justifyContent: "center",
          },
          trackStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              borderRadius: 9999,
              backgroundColor: "#FFFFFF",
              boxShadow: "0 1px 3px rgba(0, 0, 0, 0.16)",
            },
            thumbStyle,
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}
