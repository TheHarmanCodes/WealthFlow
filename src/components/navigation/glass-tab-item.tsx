import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { cn } from "@/lib/cn";

const RIPPLE_RADIUS = 45; // ~96px diameter circular ripple
const RIPPLE_GREY_LIGHT = "rgba(0, 0, 0, 0.28)";
const RIPPLE_GREY_DARK = "rgba(255, 255, 255, 0.32)";
const RIPPLE_BLUE = "rgba(0, 122, 255, 0.36)";
const NAV_DELAY_MS = 65; // Lets the ripple bloom before switching screens
const RIPPLE_SETTLE_MS = 380; // Lets the incoming grey ripple finish before swapping to blue

let sharedNavTimer: ReturnType<typeof setTimeout> | null = null;

function clearSharedNavTimer() {
  if (sharedNavTimer) {
    clearTimeout(sharedNavTimer);
    sharedNavTimer = null;
  }
}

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
  const ownedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [useBlueRipple, setUseBlueRipple] = useState(isFocused);
  const [prevFocused, setPrevFocused] = useState(isFocused);

  if (prevFocused !== isFocused) {
    setPrevFocused(isFocused);
    setUseBlueRipple(false);
  }

  useEffect(() => {
    if (!isFocused) return;

    const timer = setTimeout(() => {
      setUseBlueRipple(true);
    }, RIPPLE_SETTLE_MS);

    return () => clearTimeout(timer);
  }, [isFocused]);

  useEffect(() => {
    return () => {
      if (ownedTimerRef.current && sharedNavTimer === ownedTimerRef.current) {
        clearSharedNavTimer();
      }
    };
  }, []);

  const rippleConfig = useMemo(
    () => ({
      color: useBlueRipple
        ? RIPPLE_BLUE
        : isDark
          ? RIPPLE_GREY_DARK
          : RIPPLE_GREY_LIGHT,
      borderless: true,
      foreground: true,
      radius: RIPPLE_RADIUS,
    }),
    [useBlueRipple, isDark],
  );

  const handlePress = () => {
    clearSharedNavTimer();
    ownedTimerRef.current = null;
    if (isFocused) {
      onPress();
      return;
    }
    const timer = setTimeout(() => {
      if (sharedNavTimer === timer) {
        sharedNavTimer = null;
      }
      if (ownedTimerRef.current === timer) {
        ownedTimerRef.current = null;
      }
      onPress();
    }, NAV_DELAY_MS);
    sharedNavTimer = timer;
    ownedTimerRef.current = timer;
  };

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      onPress={handlePress}
      onLongPress={onLongPress}
      android_ripple={rippleConfig}
      className={cn(
        "flex-1 h-full items-center justify-center",
        Platform.OS === "ios" && "active:opacity-75",
      )}
    >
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
