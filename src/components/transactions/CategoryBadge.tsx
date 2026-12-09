import { Image } from "expo-image";
import React from "react";
import { View, useColorScheme } from "react-native";
import type { CategoryMeta } from "@/lib/categories";

export interface CategoryBadgeProps {
  category: CategoryMeta;
  size?: number;
  selected?: boolean;
  borderRadius?: number;
}

export function CategoryBadge({
  category,
  size = 40,
  selected = false,
  borderRadius = 14,
}: CategoryBadgeProps) {
  const isDark = useColorScheme() === "dark";
  const Icon = category.icon;
  const iconSize = Math.max(14, Math.round(size * 0.46));

  const isCustomImage =
    category.iconSource === "image" && Boolean(category.customImageUri);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius,
        borderCurve: "continuous",
        backgroundColor: isCustomImage
          ? isDark
            ? "#2C2C2E"
            : "#F2F2F7"
          : selected
            ? category.color
            : isDark
              ? category.softBgDark
              : category.softBgLight,
        borderWidth: selected ? 2 : 0,
        borderColor: selected
          ? isDark
            ? "#FFFFFF"
            : "#1C1C1E"
          : "transparent",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {isCustomImage ? (
        <Image
          source={{ uri: category.customImageUri }}
          style={{ width: size, height: size }}
          contentFit="cover"
        />
      ) : (
        <Icon
          size={iconSize}
          color={selected ? "#FFFFFF" : category.color}
          strokeWidth={2.2}
        />
      )}
    </View>
  );
}
