import React, { useEffect, useMemo, useState } from "react";
import { Dimensions, Pressable, View, useColorScheme } from "react-native";
import { HapticsController as Haptics } from "@/utils/haptics";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import type { WalletAsset } from "@/lib/wallet-store";
import { WalletCard } from "./wallet-card";

const STACK_PEEK = 50;
const SPRING_CONFIG = { duration: 380, dampingRatio: 0.88 };

interface DeckSlotProps {
  asset: WalletAsset;
  slotIndex: number;
  totalCount: number;
  isActive: boolean;
  balancesHidden: boolean;
  onSelect: () => void;
  onOpenDetails: () => void;
  onLongPress: () => void;
  onSwipeNext: () => void;
  onSwipePrev: () => void;
}

function DeckSlot({
  asset,
  slotIndex,
  totalCount,
  isActive,
  balancesHidden,
  onSelect,
  onOpenDetails,
  onLongPress,
  onSwipeNext,
  onSwipePrev,
}: DeckSlotProps) {
  const depthFromFront = totalCount - 1 - slotIndex;
  const targetY = slotIndex * STACK_PEEK;
  const targetScale = isActive
    ? 1
    : Math.max(0.9, 1 - depthFromFront * 0.032);

  const translateY = useSharedValue(targetY);
  const translateX = useSharedValue(0);
  const scale = useSharedValue(targetScale);

  useEffect(() => {
    translateY.set(withSpring(targetY, SPRING_CONFIG));
    scale.set(withSpring(targetScale, SPRING_CONFIG));
    translateX.set(withSpring(0, SPRING_CONFIG));
  }, [targetY, targetScale, translateY, scale, translateX]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isActive && totalCount > 1)
        .activeOffsetX([-24, 24])
        .failOffsetY([-14, 14])
        .onUpdate((e) => {
          translateX.set(e.translationX * 0.35);
        })
        .onEnd((e) => {
          if (e.translationX < -55 || e.velocityX < -450) {
            translateX.set(withSpring(0, SPRING_CONFIG));
            runOnJS(onSwipeNext)();
          } else if (e.translationX > 55 || e.velocityX > 450) {
            translateX.set(withSpring(0, SPRING_CONFIG));
            runOnJS(onSwipePrev)();
          } else {
            translateX.set(
              withSpring(0, {
                duration: 320,
                dampingRatio: 0.82,
                velocity: e.velocityX,
              }),
            );
          }
        }),
    [isActive, totalCount, translateX, onSwipeNext, onSwipePrev],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.get() },
      { translateX: translateX.get() },
      { scale: scale.get() },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: isActive ? 100 : slotIndex + 1,
        },
        animatedStyle,
      ]}
    >
      <GestureDetector gesture={panGesture}>
        <View>
          <WalletCard
            asset={asset}
            balancesHidden={balancesHidden}
            onPress={() => {
              if (isActive) {
                onOpenDetails();
              } else {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                onSelect();
              }
            }}
            onLongPress={onLongPress}
          />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

export interface CardDeckProps {
  assets: WalletAsset[];
  activeAssetId: string | null;
  onChangeActiveAsset: (id: string) => void;
  balancesHidden: boolean;
  onPressCardDetails: (asset: WalletAsset) => void;
  onLongPressCard: (asset: WalletAsset) => void;
}

export function CardDeck({
  assets,
  activeAssetId,
  onChangeActiveAsset,
  balancesHidden,
  onPressCardDetails,
  onLongPressCard,
}: CardDeckProps) {
  const isDark = useColorScheme() === "dark";
  const initialWidth = Math.max(260, Dimensions.get("window").width - 40);
  const [deckWidth, setDeckWidth] = useState(initialWidth);

  const activeIndex = Math.max(
    0,
    assets.findIndex((a) => a.id === activeAssetId),
  );
  const activeAsset = assets[activeIndex] ?? assets[0];

  if (!activeAsset || assets.length === 0) {
    return null;
  }

  const cardHeight = deckWidth / 1.68;
  const totalDeckHeight =
    cardHeight + Math.max(0, assets.length - 1) * STACK_PEEK;

  const backgroundAssets = assets.filter((a) => a.id !== activeAsset.id);
  const slotMap = new Map<string, number>();
  backgroundAssets.forEach((a, idx) => {
    slotMap.set(a.id, idx);
  });
  slotMap.set(activeAsset.id, assets.length - 1);

  const cycleCard = (delta: number) => {
    if (assets.length <= 1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const nextIdx = (activeIndex + delta + assets.length) % assets.length;
    onChangeActiveAsset(assets[nextIdx].id);
  };

  return (
    <View className="gap-3.5">
      {/* Overlapping Apple Wallet Stacked Deck */}
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - deckWidth) > 1) {
            setDeckWidth(w);
          }
        }}
        style={{ height: totalDeckHeight }}
        className="w-full relative"
      >
        {assets.map((asset) => {
          const slotIndex = slotMap.get(asset.id) ?? 0;
          const isActive = asset.id === activeAsset.id;
          return (
            <DeckSlot
              key={asset.id}
              asset={asset}
              slotIndex={slotIndex}
              totalCount={assets.length}
              isActive={isActive}
              balancesHidden={balancesHidden}
              onSelect={() => onChangeActiveAsset(asset.id)}
              onOpenDetails={() => onPressCardDetails(asset)}
              onLongPress={() => onLongPressCard(asset)}
              onSwipeNext={() => cycleCard(1)}
              onSwipePrev={() => cycleCard(-1)}
            />
          );
        })}
      </View>

      {/* Subtle Page Dots when > 1 card */}
      {assets.length > 1 && (
        <View className="flex-row items-center justify-center gap-1.5 pt-1">
          {assets.map((asset) => {
            const selected = asset.id === activeAsset.id;
            return (
              <Pressable
                key={asset.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChangeActiveAsset(asset.id);
                }}
                hitSlop={6}
                accessibilityLabel={`Select ${asset.name}`}
              >
                <View
                  style={{
                    width: selected ? 18 : 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: selected
                      ? "#007AFF"
                      : isDark
                        ? "rgba(255,255,255,0.24)"
                        : "rgba(0,0,0,0.16)",
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
