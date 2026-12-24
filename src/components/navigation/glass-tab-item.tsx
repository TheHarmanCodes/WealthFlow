import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { AppText } from "@/components/ui/app-text";
import { cn } from "@/lib/cn";

const RIPPLE_RADIUS = 45; // ~96px diameter circular ripple
const RIPPLE_GREY_LIGHT = "rgba(0, 0, 0, 0.12)";
const RIPPLE_GREY_DARK = "rgba(255, 255, 255, 0.28)";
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
  onPressStart?: () => void;
  onLongPress: () => void;
  renderIcon: (props: { color: string; size: number }) => React.ReactNode;
}

export function GlassTabItem({
  label,
  isFocused,
  isDark,
  onPress,
  onPressStart,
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
    onPressStart?.();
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
        <AppText
          variant="tabLabel"
          weight={isFocused ? "bold" : "medium"}
          numberOfLines={1}
          className={cn(
            "text-center",
            isFocused
              ? "text-[#007AFF]"
              : "text-black dark:text-white",
          )}
        >
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}
