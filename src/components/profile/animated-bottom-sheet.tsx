import React, { useCallback, useEffect, useMemo } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarOverride } from "@/components/navigation/system-bars-controller";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

interface AnimatedBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  height?: number;
  withKeyboardAvoidance?: boolean;
  children: (requestClose: () => void) => React.ReactNode;
}

const DISMISS_DISTANCE_THRESHOLD = 95;
const DISMISS_VELOCITY_THRESHOLD = 550;

function SheetBody({
  onClose,
  height,
  withKeyboardAvoidance,
  children,
}: Omit<AnimatedBottomSheetProps, "visible">) {
  const insets = useSafeAreaInsets();
  useSystemBarOverride({
    id: "animated-bottom-sheet",
    active: true,
    statusBarStyle: "light",
  });
  const offscreenY = height ?? 560;
  const translateY = useSharedValue(offscreenY);
  const backdropOpacity = useSharedValue(0);
  const isClosing = useSharedValue(0);

  useEffect(() => {
    isClosing.set(0);
    translateY.set(offscreenY);
    backdropOpacity.set(0);
    translateY.set(
      withTiming(0, { duration: 290, easing: Easing.out(Easing.cubic) }),
    );
    backdropOpacity.set(
      withTiming(1, { duration: 210, easing: Easing.out(Easing.quad) }),
    );
  }, [offscreenY, translateY, backdropOpacity, isClosing]);

  const requestClose = useCallback(() => {
    if (isClosing.get() === 1) return;
    isClosing.set(1);

    backdropOpacity.set(
      withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) }),
    );
    translateY.set(
      withTiming(
        offscreenY,
        { duration: 210, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(onClose)();
        },
      ),
    );
  }, [backdropOpacity, isClosing, offscreenY, onClose, translateY]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(12)
        .failOffsetY(-10)
        .onUpdate((e) => {
          if (isClosing.get() === 1) return;
          // Rubber-band slightly if dragged upward, follow 1:1 when dragged top-to-down
          const nextY =
            e.translationY < 0
              ? Math.max(-24, e.translationY * 0.18)
              : e.translationY;
          translateY.set(nextY);
          const progress = Math.max(0, Math.min(1, 1 - nextY / offscreenY));
          backdropOpacity.set(progress);
        })
        .onEnd((e) => {
          if (isClosing.get() === 1) return;
          const shouldClose =
            e.translationY > DISMISS_DISTANCE_THRESHOLD ||
            e.velocityY > DISMISS_VELOCITY_THRESHOLD;

          if (shouldClose) {
            isClosing.set(1);
            backdropOpacity.set(
              withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) }),
            );
            translateY.set(
              withTiming(
                offscreenY,
                { duration: 190, easing: Easing.in(Easing.cubic) },
                (finished) => {
                  if (finished) runOnJS(onClose)();
                },
              ),
            );
          } else {
            backdropOpacity.set(
              withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) }),
            );
            translateY.set(
              withSpring(0, { damping: 24, stiffness: 280, mass: 0.8 }),
            );
          }
        }),
    [backdropOpacity, isClosing, offscreenY, onClose, translateY],
  );

  const sheetAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  const content = (
    <>
      <Animated.View
        style={[StyleSheet.absoluteFill, backdropAnimStyle]}
        className="bg-black/45"
      >
        <Pressable className="flex-1" onPress={() => requestClose()} />
      </Animated.View>

      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            height
              ? {
                  height,
                  paddingBottom: Math.max(insets.bottom, 16),
                  borderCurve: "continuous",
                }
              : {
                  paddingBottom: Math.max(insets.bottom, 20) + 8,
                  borderCurve: "continuous",
                },
            sheetAnimStyle,
          ]}
          className="w-full rounded-t-[28px] overflow-hidden bg-[#F2F2F7] dark:bg-[#1C1C1E]"
        >
          {/* Generous drag-handle hit zone for top-to-down swipe */}
          <View className="w-full items-center pt-2.5 pb-3">
            <View className="w-9 h-1 rounded-full bg-black/20 dark:bg-white/25" />
          </View>
          {children(requestClose)}
        </Animated.View>
      </GestureDetector>
    </>
  );

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => requestClose()}
    >
      <GestureHandlerRootView style={styles.gestureRoot}>
        {withKeyboardAvoidance ? (
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            className="flex-1 justify-end"
          >
            {content}
          </KeyboardAvoidingView>
        ) : (
          <View className="flex-1 justify-end">{content}</View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

export function AnimatedBottomSheet({
  visible,
  onClose,
  height,
  withKeyboardAvoidance = false,
  children,
}: AnimatedBottomSheetProps) {
  if (!visible) return null;

  return (
    <SheetBody
      onClose={onClose}
      height={height}
      withKeyboardAvoidance={withKeyboardAvoidance}
    >
      {children}
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
});
