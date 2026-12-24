import { HapticsController as Haptics } from "@/utils/haptics";
import { CreditCard, Smartphone, Wallet } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import type {
  StatsAssetBreakdownItem,
  StatsPaymentBreakdownItem,
  StatsTypeFilter,
} from "@/db/database";
import { formatCurrency } from "@/lib/currency";

type BreakdownTab = "asset" | "payment";

export interface StatsAssetBreakdownProps {
  assetBreakdown: StatsAssetBreakdownItem[];
  paymentBreakdown: StatsPaymentBreakdownItem[];
  selectedAssetId: string | "all";
  typeFilter?: StatsTypeFilter;
  currency: string;
  balancesHidden?: boolean;
  onToggleAsset: (assetId: string) => void;
}

const PAYMENT_MODE_COLORS: Record<string, string> = {
  upi: "#007AFF",
  card: "#5856D6",
  cash: "#34C759",
  netbanking: "#FF9500",
  autodebit: "#AF52DE",
  unspecified: "#8E8E93",
};

export function StatsAssetBreakdown({
  assetBreakdown,
  paymentBreakdown,
  selectedAssetId,
  typeFilter = "all",
  currency,
  balancesHidden = false,
  onToggleAsset,
}: StatsAssetBreakdownProps) {
  const isDark = useColorScheme() === "dark";
  const [activeTab, setActiveTab] = useState<BreakdownTab>("asset");

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const segBg = isDark ? "rgba(255,255,255,0.08)" : "#F2F2F7";
  const segActiveBg = isDark ? "#2C2C2E" : "#FFFFFF";
  const trackBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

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
      {/* Header & Sub-Toggle */}
      <View className="flex-row items-center justify-between gap-2 mb-3.5">
        <View className="flex-1">
          <Text
            style={{ color: textPrimary }}
            className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
          >
            Accounts & Modes
          </Text>
          <Text
            style={{ color: textSecondary }}
            className="text-[12px] font-jakarta mt-0.5"
          >
            {activeTab === "asset"
              ? typeFilter === "all"
                ? "Volume (spent + income) · Tap to filter"
                : typeFilter === "income"
                  ? "Income by card · Tap to filter"
                  : "Spent by card · Tap to filter"
              : typeFilter === "all"
                ? "Volume (spent + income) by payment mode"
                : typeFilter === "income"
                  ? "Income by payment mode"
                  : "Spent by payment mode"}
          </Text>
        </View>

        <View
          style={{ backgroundColor: segBg, borderCurve: "continuous" }}
          className="flex-row items-center p-[3px] rounded-xl"
        >
          {(
            [
              { key: "asset", label: "By Card" },
              { key: "payment", label: "By Mode" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setActiveTab(tab.key);
                }}
                style={
                  active
                    ? { backgroundColor: segActiveBg, borderCurve: "continuous" }
                    : undefined
                }
                className="px-2.5 py-1.5 rounded-[9px]"
                accessibilityRole="button"
              >
                <Text
                  style={{ color: active ? textPrimary : textSecondary }}
                  className="text-[11px] font-jakarta-semibold"
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {activeTab === "asset" ? (
        assetBreakdown.length === 0 ? (
          <View className="py-7 items-center justify-center rounded-2xl bg-black/[0.02] dark:bg-white/[0.03]">
            <Text
              style={{ color: textSecondary }}
              className="text-[13px] font-jakarta-medium"
            >
              No card or account activity in this period.
            </Text>
          </View>
        ) : (
          <View className="gap-2.5">
            {assetBreakdown.map((item) => {
              const isSelected = selectedAssetId === item.assetId;
              const isDimmed = selectedAssetId !== "all" && !isSelected;
              const Icon =
                item.assetType === "cash"
                  ? Wallet
                  : CreditCard;

              return (
                <Pressable
                  key={item.assetId}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onToggleAsset(item.assetId);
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
                    <View
                      style={{ backgroundColor: `${item.color}1C`, borderCurve: "continuous" }}
                      className="w-9 h-9 rounded-xl items-center justify-center"
                    >
                      <Icon size={16} color={item.color} strokeWidth={2.2} />
                    </View>

                    <View className="flex-1">
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-1.5 flex-1">
                          <View
                            style={{ backgroundColor: item.color }}
                            className="w-2 h-2 rounded-full"
                          />
                          <Text
                            numberOfLines={1}
                            style={{ color: textPrimary }}
                            className="text-[14px] font-jakarta-semibold flex-1"
                          >
                            {item.assetName}
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: textPrimary,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[14px] font-jakarta-bold"
                        >
                          {balancesHidden
                            ? "••••"
                            : formatCurrency(item.activeAmount, currency)}
                        </Text>
                      </View>

                      <View className="flex-row items-center justify-between gap-2 mt-1">
                        <Text
                          style={{ color: textSecondary }}
                          className="text-[11px] font-jakarta-medium"
                        >
                          {item.count} {item.count === 1 ? "txn" : "txns"}
                          {item.spent > 0 && item.income > 0
                            ? ` · In ${balancesHidden ? "••" : formatCurrency(item.income, currency, { compact: true })}`
                            : ""}
                        </Text>
                        <Text
                          style={{
                            color: item.color,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[11px] font-jakarta-bold"
                        >
                          {item.sharePct}%
                        </Text>
                      </View>

                      <View
                        style={{ backgroundColor: trackBg }}
                        className="h-1.5 rounded-full overflow-hidden mt-1.5"
                      >
                        <View
                          style={{
                            width: `${Math.min(100, Math.max(3, item.sharePct))}%`,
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
        )
      ) : paymentBreakdown.length === 0 ? (
        <View className="py-7 items-center justify-center rounded-2xl bg-black/[0.02] dark:bg-white/[0.03]">
          <Text
            style={{ color: textSecondary }}
            className="text-[13px] font-jakarta-medium"
          >
            No payment mode data in this period.
          </Text>
        </View>
      ) : (
        <View className="gap-2.5">
          {paymentBreakdown.map((item) => {
            const color = PAYMENT_MODE_COLORS[item.method] ?? "#007AFF";
            return (
              <View key={item.method} className="px-1 py-1">
                <View className="flex-row items-center gap-3">
                  <View
                    style={{ backgroundColor: `${color}1C`, borderCurve: "continuous" }}
                    className="w-9 h-9 rounded-xl items-center justify-center"
                  >
                    <Smartphone size={16} color={color} strokeWidth={2.2} />
                  </View>

                  <View className="flex-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        numberOfLines={1}
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-semibold flex-1"
                      >
                        {item.label}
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
                          : formatCurrency(item.activeAmount, currency)}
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
                        style={{ color, fontVariant: ["tabular-nums"] }}
                        className="text-[11px] font-jakarta-bold"
                      >
                        {item.sharePct}%
                      </Text>
                    </View>

                    <View
                      style={{ backgroundColor: trackBg }}
                      className="h-1.5 rounded-full overflow-hidden mt-1.5"
                    >
                      <View
                        style={{
                          width: `${Math.min(100, Math.max(3, item.sharePct))}%`,
                          backgroundColor: color,
                        }}
                        className="h-full rounded-full"
                      />
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
