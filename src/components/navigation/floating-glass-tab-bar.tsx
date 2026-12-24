/**
 * FloatingGlassTabBar — Android / cross-platform bottom nav bar.
 *
 * Visual design:
 *  • Floating pill, horizontally centred, above safe-area inset
 *  • Liquid-glass surface: BlurView + semi-transparent colour tint
 *  • Hairline border + drop shadow for depth
 *  • h-16 rounded-full overflow-hidden clips per-tab ripples at the pill edges
 *
 * Android icons (via react-native-svg wrappers in android-tab-icons.tsx):
 *  Home   → home-alt-2-filled (boxicons)
 *  Stats  → graph-bar (uis)
 *  AI     → quill-pen-ai-line (remixicon)
 *  Wallet → wallet (fa-solid)
 *  Profile → User (lucide — unchanged)
 */

import React, { useState } from "react";
import { Platform, View, useColorScheme } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { Tabs } from "expo-router";
import { User } from "lucide-react-native";
import {
  HomeAlt2FilledIcon,
  GraphBarIcon,
  QuillPenAiIcon,
  WalletSolidIcon,
} from "./android-tab-icons";
import { GlassTabItem } from "./glass-tab-item";
import { LiquidGlassSurface } from "./liquid-glass-circle-button";
import { useTabBlurTarget } from "./tab-blur-target-context";
import { usePreferences } from "@/lib/preferences";

// ─── Type ─────────────────────────────────────────────────────────────────────
export type BottomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

// ─── Icons ────────────────────────────────────────────────────────────────────
function TabIcon({
  route,
  color,
  size,
}: {
  route: string;
  color: string;
  size: number;
}) {
  switch (route) {
    case "index":
      return <HomeAlt2FilledIcon color={color} size={size} />;
    case "stats":
      return <GraphBarIcon color={color} size={size} />;
    case "ai":
      return <QuillPenAiIcon color={color} size={size} />;
    case "wallet":
      return <WalletSolidIcon color={color} size={size} />;
    case "profile":
      return <User size={size} color={color} fill={color} strokeWidth={2} />;
    default:
      return <HomeAlt2FilledIcon color={color} size={size} />;
  }
}

// ─── Labels ───────────────────────────────────────────────────────────────────
const ROUTE_LABELS: Record<string, string> = {
  index: "Home",
  stats: "Stats",
  ai: "AI",
  wallet: "Wallet",
  profile: "Profile",
};

function getLabel(route: string, override?: string) {
  return override ?? ROUTE_LABELS[route] ?? route;
}

interface TabBarPillItem {
  key: string;
  name: string;
  label: string;
  isFocused: boolean;
  onPress: () => boolean | void;
  onLongPress?: () => void;
}

interface FloatingGlassTabBarPillProps {
  items: TabBarPillItem[];
  isDark: boolean;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  intensityOverride?: number;
}

function FloatingGlassTabBarPill({
  items,
  isDark,
  blurTarget,
  intensityOverride,
}: FloatingGlassTabBarPillProps) {
  const useNativeIosGlass = Platform.OS === "ios" && isLiquidGlassAvailable();
  const actualFocusedKey = items.find((item) => item.isFocused)?.key ?? null;
  const [optimisticKey, setOptimisticKey] = useState<string | null>(null);
  const [prevFocusedKey, setPrevFocusedKey] = useState<string | null>(
    actualFocusedKey,
  );

  if (prevFocusedKey !== actualFocusedKey) {
    setPrevFocusedKey(actualFocusedKey);
    setOptimisticKey(null);
  }

  const effectiveFocusedKey = optimisticKey ?? actualFocusedKey;

  return (
    <View className="w-full max-w-[420px] h-16 rounded-full">
      {/* Full-bleed clipping container (borderless so Android clips flush to edge) */}
      <View className="flex-1 rounded-full overflow-hidden">
        <LiquidGlassSurface
          blurTarget={blurTarget}
          intensityOverride={intensityOverride}
          tintAlphaLight={0.48}
          tintAlphaDark={0.64}
          interactive
        />

        {/* Tab items */}
        <View className="flex-1 flex-row items-center px-3">
          {items.map((item) => {
            const isItemFocused = item.key === effectiveFocusedKey;
            return (
              <GlassTabItem
                key={item.key}
                name={item.name}
                label={item.label}
                isFocused={isItemFocused}
                isDark={isDark}
                onPressStart={() => setOptimisticKey(item.key)}
                onPress={() => {
                  const result = item.onPress();
                  if (result === false) {
                    setOptimisticKey(null);
                  }
                }}
                onLongPress={item.onLongPress ?? (() => {})}
                renderIcon={({ color, size }) => (
                  <TabIcon route={item.name} color={color} size={size} />
                )}
              />
            );
          })}
        </View>
      </View>

      {/* Hairline border overlaid on top (iOS GlassView renders its own specular edge) */}
      {!useNativeIosGlass && (
        <View
          pointerEvents="none"
          className="absolute inset-0 rounded-full border border-black/8 dark:border-white/12"
        />
      )}
    </View>
  );
}

const PREVIEW_ROUTES = ["index", "stats", "ai", "wallet", "profile"] as const;

export interface FloatingGlassTabBarPreviewProps {
  activeTab?: string;
  onSelectTab?: (routeName: string) => void;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  intensityOverride?: number;
}

/**
 * Standalone live preview of the FloatingGlassTabBar pill for App Preferences.
 */
export function FloatingGlassTabBarPreview({
  activeTab = "index",
  onSelectTab,
  blurTarget,
  intensityOverride,
}: FloatingGlassTabBarPreviewProps) {
  const isDark = useColorScheme() === "dark";

  const items: TabBarPillItem[] = PREVIEW_ROUTES.map((routeName) => ({
    key: routeName,
    name: routeName,
    label: ROUTE_LABELS[routeName],
    isFocused: activeTab === routeName,
    onPress: () => onSelectTab?.(routeName),
  }));

  return (
    <FloatingGlassTabBarPill
      items={items}
      isDark={isDark}
      blurTarget={blurTarget}
      intensityOverride={intensityOverride}
    />
  );
}

// ─── Component ────────────────────────────────────────────────────────────────
export function FloatingGlassTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const { prefs } = usePreferences();
  const { blurTarget } = useTabBlurTarget();
  const bottom = Math.max(insets.bottom, 12);

  const scrimColors = isDark
    ? ([
        "rgba(0, 0, 0, 0.90)",
        "rgba(0, 0, 0, 0.65)",
        "rgba(0, 0, 0, 0.24)",
        "rgba(0, 0, 0, 0)",
      ] as const)
    : ([
        "rgba(255, 255, 255, 0.92)",
        "rgba(255, 255, 255, 0.72)",
        "rgba(255, 255, 255, 0.28)",
        "rgba(255, 255, 255, 0)",
      ] as const);

  const items: TabBarPillItem[] = state.routes.map((route, index) => {
    const { options } = descriptors[route.key];
    const isFocused = state.index === index;
    const label = getLabel(
      route.name,
      typeof options.tabBarLabel === "string"
        ? options.tabBarLabel
        : options.title,
    );

    return {
      key: route.key,
      name: route.name,
      label,
      isFocused,
      onPress: () => {
        const event = emitter.emit({
          type: "tabPress",
          target: route.key,
          canPreventDefault: true,
        });
        if (event.defaultPrevented) {
          return false;
        }
        if (!isFocused) {
          navigateToTab(route.key);
        }
      },
      onLongPress: () =>
        emitter.emit({ type: "tabLongPress", target: route.key }),
    };
  });

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 bottom-0 items-center px-5 z-[999]"
      style={{ paddingBottom: bottom }}
    >
      {/* Full-width bottom-0 upward-fading gradient scrim behind the pill */}
      <LinearGradient
        pointerEvents="none"
        colors={scrimColors}
        locations={[0, 0.35, 0.72, 1]}
        start={{ x: 0.5, y: 1 }}
        end={{ x: 0.5, y: 0 }}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: insets.bottom + 128,
        }}
      />

      <FloatingGlassTabBarPill
        items={items}
        isDark={isDark}
        blurTarget={blurTarget}
        intensityOverride={prefs.navbarBlurIntensity}
      />
    </View>
  );
}
