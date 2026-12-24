import React, { useCallback, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { HapticsController as Haptics } from "@/utils/haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import {
  MAX_GLASS_BLUR_INTENSITY,
  MIN_GLASS_BLUR_INTENSITY,
  clampGlassBlurIntensity,
} from "@/lib/preferences";

const THUMB_SIZE = 26;
const ACCESSIBILITY_STEP = 5;

function positionToProgress(x: number, width: number): number {
  "worklet";
  const usable = Math.max(1, width - THUMB_SIZE);
  return Math.max(0, Math.min(1, (x - THUMB_SIZE / 2) / usable));
}

export interface BlurRangeSliderProps {
  value: number;
  isDark: boolean;
  accessibilityLabel?: string;
  onLiveChange: (nextValue: number) => void;
  onCommit: (nextValue: number) => void;
  onCancel?: () => void;
}

/** Interactive range slider for customizing Liquid Glass blur intensity. */
export function BlurRangeSlider({
  value,
  isDark,
  accessibilityLabel = "Liquid Glass blur intensity",
  onLiveChange,
  onCommit,
  onCancel,
}: BlurRangeSliderProps) {
  const trackWidth = useSharedValue(260);
  const progress = useSharedValue(
    (value - MIN_GLASS_BLUR_INTENSITY) /
      (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY),
  );
  const isDragging = useSharedValue(0);

  useEffect(() => {
    if (isDragging.get() === 1) return;
    const target =
      (value - MIN_GLASS_BLUR_INTENSITY) /
      (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY);
    progress.set(withSpring(target, { damping: 24, stiffness: 280 }));
  }, [isDragging, progress, value]);

  const emitLive = useCallback(
    (p: number) => {
      const next = clampGlassBlurIntensity(
        MIN_GLASS_BLUR_INTENSITY +
          p * (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY),
      );
      onLiveChange(next);
    },
    [onLiveChange],
  );

  const emitCommit = useCallback(
    (p: number) => {
      const next = clampGlassBlurIntensity(
        MIN_GLASS_BLUR_INTENSITY +
          p * (MAX_GLASS_BLUR_INTENSITY - MIN_GLASS_BLUR_INTENSITY),
      );
      Haptics.selectionAsync().catch(() => {});
      onCommit(next);
    },
    [onCommit],
  );

  const emitCancel = useCallback(() => {
    onCancel?.();
  }, [onCancel]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .hitSlop({ top: 10, bottom: 10 })
        .onBegin((e) => {
          isDragging.set(1);
          const p = positionToProgress(e.x, trackWidth.get());
          progress.set(p);
          runOnJS(emitLive)(p);
        })
        .onUpdate((e) => {
          const p = positionToProgress(e.x, trackWidth.get());
          progress.set(p);
          runOnJS(emitLive)(p);
        })
        .onEnd((e, success) => {
          isDragging.set(0);
          if (!success) return;
          const p = positionToProgress(e.x, trackWidth.get());
          progress.set(p);
          runOnJS(emitCommit)(p);
        })
        .onFinalize((_e, success) => {
          isDragging.set(0);
          if (!success) {
            runOnJS(emitCancel)();
          }
        }),
    [emitCancel, emitCommit, emitLive, isDragging, progress, trackWidth],
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap().onEnd((e, success) => {
        if (!success) return;
        const p = positionToProgress(e.x, trackWidth.get());
        progress.set(withSpring(p, { damping: 24, stiffness: 280 }));
        runOnJS(emitLive)(p);
        runOnJS(emitCommit)(p);
      }),
    [emitCommit, emitLive, progress, trackWidth],
  );

  const gesture = useMemo(
    () => Gesture.Race(panGesture, tapGesture),
    [panGesture, tapGesture],
  );

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(4, Math.min(100, progress.get() * 100))}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => {
    const usable = Math.max(0, trackWidth.get() - THUMB_SIZE);
    return {
      transform: [{ translateX: progress.get() * usable }],
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{
          min: MIN_GLASS_BLUR_INTENSITY,
          max: MAX_GLASS_BLUR_INTENSITY,
          now: value,
          text: `${value}%`,
        }}
        accessibilityActions={[
          { name: "increment" },
          { name: "decrement" },
        ]}
        onAccessibilityAction={(event) => {
          const delta =
            event.nativeEvent.actionName === "increment"
              ? ACCESSIBILITY_STEP
              : event.nativeEvent.actionName === "decrement"
                ? -ACCESSIBILITY_STEP
                : 0;
          if (delta === 0) return;
          const next = clampGlassBlurIntensity(value + delta);
          Haptics.selectionAsync().catch(() => {});
          onCommit(next);
        }}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) trackWidth.set(w);
        }}
        className="h-10 justify-center"
      >
        <View
          className="h-[10px] rounded-full overflow-hidden justify-center"
          style={{
            backgroundColor: isDark
              ? "rgba(255,255,255,0.12)"
              : "rgba(0,0,0,0.08)",
          }}
        >
          <Animated.View
            style={[
              styles.sliderFill,
              { backgroundColor: "#0094FF" },
              fillStyle,
            ]}
          />
        </View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.sliderThumb,
            {
              borderColor: isDark
                ? "rgba(255,255,255,0.22)"
                : "rgba(0,0,0,0.08)",
            },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  sliderFill: {
    height: "100%",
    borderRadius: 999,
  },
  sliderThumb: {
    position: "absolute",
    left: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 4,
  },
});
