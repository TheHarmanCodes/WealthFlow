import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { LinearGradient } from "expo-linear-gradient";
import { HapticsController as Haptics } from "@/utils/haptics";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  formatCompactMoney,
  formatMoney,
  isWholeAmount,
} from "@/utils/currency";
import {
  WALLET_THEMES,
  type WalletAsset,
} from "@/lib/wallet-store";
import { BrandLogoMark, EmvChipSvg, NfcWaveSvg } from "./brand-icons";
import { CardPatternOverlay } from "./card-patterns";

export interface WalletCardProps {
  asset: WalletAsset;
  balancesHidden?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  isPreview?: boolean;
  compact?: boolean;
}

function getTypeSubtitle(asset: WalletAsset): string {
  switch (asset.type) {
    case "bank":
      return "Bank / Debit";
    case "credit":
      return "Credit Card";
    case "cash":
      return "Cash";
    case "wallet":
      return "Digital Wallet";
  }
}

export function WalletCard({
  asset,
  balancesHidden = false,
  onPress,
  onLongPress,
  isPreview = false,
  compact = false,
}: WalletCardProps) {
  const theme = WALLET_THEMES[asset.themeId] ?? WALLET_THEMES.midnight;
  const [cardWidth, setCardWidth] = useState(340);

  const pressScale = useSharedValue(1);
  const shineProgress = useSharedValue(0);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.get() }],
  }));

  const shineAnimatedStyle = useAnimatedStyle(() => {
    const p = shineProgress.get();
    const travelStart = -130;
    const travelEnd = cardWidth + 130;
    return {
      opacity: interpolate(p, [0, 0.06, 0.88, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: interpolate(p, [0, 1], [travelStart, travelEnd]) },
        { rotate: "25deg" },
      ],
    };
  }, [cardWidth]);

  const isCredit = asset.type === "credit";
  const showChip = asset.type === "bank" || asset.type === "credit";
  const creditLimit = Math.max(0, asset.creditLimit ?? 0);
  const creditUsed = Math.max(0, asset.balance);
  const utilizationPct =
    creditLimit > 0 ? Math.min(100, (creditUsed / creditLimit) * 100) : 0;

  const cleanLast4 = asset.cardNumberLast4?.replace(/\D/g, "").slice(-4) ?? "";
  const cleanExpiry = asset.expiry?.trim() ?? "";
  const padding = compact ? 15 : 20;

  const isLightSurface = theme.foreground === "dark";
  const shineColors: readonly [string, string, string] = isLightSurface
    ? ["transparent", "rgba(255,255,255,0.65)", "transparent"]
    : ["transparent", "rgba(255,255,255,0.28)", "transparent"];

  const triggerShine = () => {
    shineProgress.set(0);
    shineProgress.set(
      withTiming(1, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      }),
    );
  };

  const handlePressIn = () => {
    if (isPreview) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    pressScale.set(
      withTiming(0.975, {
        duration: 110,
        easing: Easing.out(Easing.quad),
      }),
    );
    triggerShine();
  };

  const handlePressOut = () => {
    if (isPreview) return;
    pressScale.set(withSpring(1, { duration: 280, dampingRatio: 0.85 }));
  };

  const handleLongPress = () => {
    if (isPreview || !onLongPress) return;
    pressScale.set(
      withTiming(0.97, {
        duration: 120,
        easing: Easing.out(Easing.cubic),
      }),
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onLongPress();
  };

  return (
    <Animated.View
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - cardWidth) > 2) {
          setCardWidth(w);
        }
      }}
      style={[styles.cardShadow, animatedCardStyle]}
      className="w-full aspect-[1.68] rounded-[22px]"
    >
      <Pressable
        disabled={isPreview || (!onPress && !onLongPress)}
        onPress={onPress}
        onLongPress={onLongPress ? handleLongPress : undefined}
        delayLongPress={320}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole={isPreview ? undefined : "button"}
        accessibilityLabel={`${asset.name}, ${getTypeSubtitle(asset)}`}
        className="flex-1 rounded-[22px] overflow-hidden"
      >
        <LinearGradient
          key={theme.id}
          colors={theme.colors}
          locations={theme.locations}
          start={theme.start ?? { x: 0, y: 0 }}
          end={theme.end ?? { x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Subtle ambient radial highlight */}
        <View
          pointerEvents="none"
          style={[
            styles.glowOrb,
            {
              backgroundColor: theme.accentColor,
              opacity: isLightSurface ? 0.35 : 0.16,
            },
          ]}
        />

        {/* Optional GPU-cached SVG Card Surface Pattern */}
        <CardPatternOverlay
          patternId={asset.patternId}
          foreground={theme.foreground}
          isBrightOrGold={Boolean(theme.isBrightOrGold)}
        />

        {/* Soft dark readability scrim for bright metallic gold themes */}
        {theme.hasDarkScrim && (
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(0,0,0,0.16)",
              "rgba(0,0,0,0.22)",
              "rgba(0,0,0,0.34)",
            ]}
            locations={[0, 0.55, 1]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Diagonal Specular Shine Sweep (120fps Reanimated UI thread) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.shineBand, shineAnimatedStyle]}
        >
          <LinearGradient
            colors={shineColors}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {/* Metallic Rim / Specular Border */}
        <View
          pointerEvents="none"
          style={[styles.specularBorder, { borderColor: theme.rimColor }]}
        />

        <View style={{ padding }} className="flex-1 justify-between">
          {/* Top Row: Card Name + compact PRIMARY/UPI pills | Contactless + Brand icon */}
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5 flex-wrap">
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: compact ? 14 : 16,
                    color: theme.primaryTextColor,
                  }}
                  className="font-jakarta-bold tracking-[-0.2px]"
                >
                  {asset.name || "Untitled Asset"}
                </Text>

                {asset.isPrimary && (
                  <View
                    style={{
                      backgroundColor: theme.pillBg,
                      borderColor: theme.pillBorder,
                    }}
                    className="px-2 py-0.5 rounded-full border"
                  >
                    <Text
                      style={{ color: theme.primaryTextColor }}
                      className="text-[9px] font-jakarta-bold tracking-[0.4px]"
                    >
                      PRIMARY
                    </Text>
                  </View>
                )}

                {asset.isUpiLinked && (
                  <View
                    style={{
                      backgroundColor: theme.pillBg,
                      borderColor: theme.pillBorder,
                    }}
                    className="px-2 py-0.5 rounded-full border"
                  >
                    <Text
                      style={{ color: theme.primaryTextColor }}
                      className="text-[9px] font-jakarta-bold tracking-[0.4px]"
                    >
                      UPI
                    </Text>
                  </View>
                )}
              </View>

              <Text
                style={{
                  fontSize: compact ? 10 : 11,
                  color: theme.secondaryTextColor,
                }}
                className="font-jakarta-medium mt-0.5"
              >
                {getTypeSubtitle(asset)}
              </Text>
            </View>

            <View className="flex-row items-center gap-2">
              <NfcWaveSvg
                size={compact ? 14 : 17}
                color={theme.secondaryTextColor}
              />
              <BrandLogoMark
                brandId={asset.brandId}
                customLogoUri={asset.customLogoUri}
                size={compact ? 26 : 32}
                foreground={theme.foreground}
              />
            </View>
          </View>

          {/* Middle Row: EMV chip (bank/credit only) + right-aligned Balance / Credit Utilization */}
          <View className="justify-center gap-2">
            <View className="flex-row items-center justify-between gap-3">
              {showChip ? (
                <EmvChipSvg
                  size={compact ? 30 : 36}
                  tone={isCredit ? "gold" : "silver"}
                />
              ) : (
                <View
                  style={{
                    backgroundColor: theme.pillBg,
                    borderColor: theme.pillBorder,
                  }}
                  className="px-2.5 py-1 rounded-full border"
                >
                  <Text
                    style={{ color: theme.primaryTextColor }}
                    className="text-[10px] font-jakarta-semibold uppercase tracking-[0.6px]"
                  >
                    {asset.type === "cash" ? "Cash Pass" : "Wallet Pass"}
                  </Text>
                </View>
              )}

              <View className="items-end flex-1">
                <Text
                  style={{
                    fontSize: compact ? 10 : 11,
                    color: theme.secondaryTextColor,
                  }}
                  className="font-jakarta-medium"
                >
                  {isCredit ? "Current Bill" : "Available Balance"}
                </Text>

                {isCredit ? (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: compact ? 15 : 19,
                      color: theme.primaryTextColor,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="font-jakarta-bold tracking-[-0.4px]"
                  >
                    {balancesHidden
                      ? "••••••"
                      : formatMoney(creditUsed, asset.currency, {
                          decimals: isWholeAmount(creditUsed) ? 0 : undefined,
                        })}{" "}
                    <Text
                      style={{
                        fontSize: compact ? 11 : 13,
                        color: theme.secondaryTextColor,
                      }}
                      className="font-jakarta-medium"
                    >
                      /{" "}
                      {balancesHidden
                        ? "••••"
                        : formatCompactMoney(creditLimit, asset.currency)}
                    </Text>
                  </Text>
                ) : (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: compact ? 18 : 23,
                      color: theme.primaryTextColor,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="font-jakarta-bold tracking-[-0.5px]"
                  >
                    {balancesHidden
                      ? "••••••"
                      : formatMoney(asset.balance, asset.currency, {
                          decimals: isWholeAmount(asset.balance)
                            ? 0
                            : undefined,
                        })}
                  </Text>
                )}
              </View>
            </View>

            {isCredit && creditLimit > 0 && (
              <View
                style={{
                  backgroundColor: isLightSurface
                    ? "rgba(0,0,0,0.10)"
                    : "rgba(255,255,255,0.20)",
                }}
                className="w-full h-1.5 rounded-full overflow-hidden"
              >
                <View
                  style={{
                    width: `${utilizationPct}%`,
                    backgroundColor:
                      utilizationPct > 75
                        ? "#FF3B30"
                        : utilizationPct > 45
                          ? "#FF9500"
                          : "#34C759",
                  }}
                  className="h-full rounded-full"
                />
              </View>
            )}
          </View>

          {/* Bottom Row: Optional •••• XXXX + Holder Name on left | Optional EXPIRES MM/YY on right */}
          <View className="flex-row items-end justify-between gap-2">
            <View className="flex-1">
              {cleanLast4 ? (
                <Text
                  style={{
                    fontSize: compact ? 12 : 14,
                    color: theme.primaryTextColor,
                    fontVariant: ["tabular-nums"],
                  }}
                  className="font-jakarta-semibold tracking-[1.1px]"
                >
                  •••• {cleanLast4}
                </Text>
              ) : null}

              <Text
                numberOfLines={1}
                style={{
                  fontSize: compact ? 10 : 12,
                  color: theme.secondaryTextColor,
                }}
                className={`font-jakarta-semibold tracking-[0.4px] ${
                  cleanLast4 ? "mt-0.5" : ""
                }`}
              >
                {asset.holderName ||
                  (asset.type === "cash" ? "Physical Wallet" : "Account Holder")}
              </Text>
            </View>

            {cleanExpiry ? (
              <View className="items-end">
                <Text
                  style={{ color: theme.secondaryTextColor }}
                  className="text-[9px] font-jakarta-medium uppercase tracking-[0.6px]"
                >
                  EXPIRES
                </Text>
                <Text
                  style={{
                    fontSize: compact ? 11 : 13,
                    color: theme.primaryTextColor,
                    fontVariant: ["tabular-nums"],
                  }}
                  className="font-jakarta-semibold"
                >
                  {cleanExpiry}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardShadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 7,
  },
  glowOrb: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    top: -65,
    right: -45,
  },
  shineBand: {
    position: "absolute",
    top: "-50%",
    bottom: "-50%",
    left: 0,
    width: 96,
  },
  specularBorder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 22,
    borderWidth: 1,
  },
});
