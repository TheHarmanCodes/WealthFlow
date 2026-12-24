import { HapticsController as Haptics } from "@/utils/haptics";
import React, { useMemo } from "react";
import { Pressable, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { PieChart, type pieDataItem } from "react-native-gifted-charts";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import type { StatsCategoryItem } from "@/db/database";
import type { TransactionType } from "@/lib/categories";
import { formatCurrency } from "@/lib/currency";

export interface StatsCategoryCardProps {
  categories: StatsCategoryItem[];
  breakdownType: TransactionType;
  selectedCategoryId: string | "all";
  currency: string;
  balancesHidden?: boolean;
  onToggleCategory: (categoryId: string) => void;
}

export function StatsCategoryCard({
  categories,
  breakdownType,
  selectedCategoryId,
  currency,
  balancesHidden = false,
  onToggleCategory,
}: StatsCategoryCardProps) {
  const isDark = useColorScheme() === "dark";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const trackBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const grandTotal = useMemo(
    () => categories.reduce((sum, item) => sum + item.total, 0),
    [categories],
  );

  const selectedItem = useMemo(
    () =>
      selectedCategoryId !== "all"
        ? categories.find((c) => c.categoryId === selectedCategoryId) ?? null
        : null,
    [categories, selectedCategoryId],
  );

  const topCategory = selectedItem ?? categories[0] ?? null;

  const pieData = useMemo<pieDataItem[]>(() => {
    return categories.map((item) => {
      const isActive =
        selectedCategoryId === "all" || selectedCategoryId === item.categoryId;
      return {
        value: item.total > 0 ? item.total : 0.0001,
        color: isActive ? item.color : `${item.color}40`,
        focused: selectedCategoryId === item.categoryId,
        onPress: () => {
          Haptics.selectionAsync().catch(() => {});
          onToggleCategory(item.categoryId);
        },
      };
    });
  }, [categories, onToggleCategory, selectedCategoryId]);

  const title =
    breakdownType === "income"
      ? "Income by Category"
      : "Spending by Category";

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderColor,
        borderWidth: 1,
        borderCurve: "continuous",
      }}
      className="rounded-[24px] p-[18px] mb-4"
    >
      <View className="flex-row items-center justify-between gap-2 mb-3">
        <View className="flex-1">
          <Text
            style={{ color: textPrimary }}
            className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
          >
            {title}
          </Text>
          <Text
            style={{ color: textSecondary }}
            className="text-[12px] font-jakarta mt-0.5"
          >
            {selectedItem
              ? `Filtered: ${selectedItem.name} · Tap again to reset`
              : "Tap a slice or row to filter transactions"}
          </Text>
        </View>

        {selectedItem && (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onToggleCategory(selectedItem.categoryId);
            }}
            className="px-2.5 py-1 rounded-full bg-[#007AFF]/12"
          >
            <Text className="text-[11px] font-jakarta-bold text-[#007AFF]">
              Clear
            </Text>
          </Pressable>
        )}
      </View>

      {categories.length === 0 ? (
        <View className="py-8 items-center justify-center rounded-2xl bg-black/[0.02] dark:bg-white/[0.03]">
          <Text
            style={{ color: textSecondary }}
            className="text-[13px] font-jakarta-medium"
          >
            No {breakdownType === "income" ? "income" : "expense"} categories in
            this period.
          </Text>
        </View>
      ) : (
        <View className="gap-4">
          {/* Donut Chart */}
          <View className="items-center py-1">
            <PieChart
              data={pieData}
              donut
              radius={72}
              innerRadius={48}
              innerCircleColor={cardBg}
              focusOnPress
              centerLabelComponent={() => (
                <View className="items-center justify-center px-1.5">
                  <Text
                    numberOfLines={1}
                    style={{ color: textSecondary }}
                    className="text-[10px] font-jakarta-semibold uppercase tracking-[0.3px]"
                  >
                    {selectedItem ? selectedItem.name : "Total"}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{
                      color: textPrimary,
                      fontVariant: ["tabular-nums"],
                    }}
                    className="text-[13px] font-jakarta-bold mt-0.5"
                  >
                    {balancesHidden
                      ? "••••"
                      : formatCurrency(
                          selectedItem ? selectedItem.total : grandTotal,
                          currency,
                          { compact: true },
                        )}
                  </Text>
                  {topCategory && (
                    <Text
                      numberOfLines={1}
                      style={{ color: topCategory.color }}
                      className="text-[10px] font-jakarta-bold mt-0.5"
                    >
                      {selectedItem
                        ? `${selectedItem.percentage}% share`
                        : `Top ${topCategory.percentage}%`}
                    </Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Ranked Category Rows */}
          <View className="gap-2">
            {categories.map((item) => {
              const isSelected = selectedCategoryId === item.categoryId;
              const isDimmed = selectedCategoryId !== "all" && !isSelected;
              return (
                <Pressable
                  key={`${item.type}:${item.categoryId}`}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onToggleCategory(item.categoryId);
                  }}
                  style={{
                    borderCurve: "continuous",
                    backgroundColor: isSelected
                      ? isDark
                        ? "rgba(0,122,255,0.16)"
                        : "rgba(0,122,255,0.08)"
                      : "transparent",
                    borderColor: isSelected ? "#007AFF" : "transparent",
                    borderWidth: 1,
                    opacity: isDimmed ? 0.52 : 1,
                  }}
                  className="rounded-2xl px-2.5 py-2 active:opacity-80"
                  accessibilityRole="button"
                >
                  <View className="flex-row items-center gap-3">
                    <CategoryBadge
                      category={item.categoryMeta}
                      size={38}
                      selected={isSelected}
                      borderRadius={12}
                    />

                    <View className="flex-1">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text
                          numberOfLines={1}
                          style={{ color: textPrimary }}
                          className="text-[14px] font-jakarta-semibold flex-1"
                        >
                          {item.name}
                        </Text>
                        <Text
                          style={{
                            color: textPrimary,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[14px] font-jakarta-bold"
                        >
                          {balancesHidden
                            ? "••••"
                            : formatCurrency(item.total, currency)}
                        </Text>
                      </View>

                      <View className="flex-row items-center justify-between gap-2 mt-1">
                        <Text
                          style={{ color: textSecondary }}
                          className="text-[11px] font-jakarta-medium"
                        >
                          {item.count} {item.count === 1 ? "txn" : "txns"}
                        </Text>
                        <Text
                          style={{
                            color: item.color,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[11px] font-jakarta-bold"
                        >
                          {item.percentage}%
                        </Text>
                      </View>

                      {/* Percentage progress bar */}
                      <View
                        style={{ backgroundColor: trackBg }}
                        className="h-1.5 rounded-full overflow-hidden mt-1.5"
                      >
                        <View
                          style={{
                            width: `${Math.min(100, Math.max(3, item.percentage))}%`,
                            backgroundColor: item.color,
                          }}
                          className="h-full rounded-full"
                        />
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}
