import { HapticsController as Haptics } from "@/utils/haptics";
import {
  Briefcase,
  ChevronRight,
  Landmark,
  Receipt,
  Trash2,
  TrendingUp,
} from "lucide-react-native";
import React, { useRef } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import type { TaxCalculationRecord } from "@/db/database";
import { formatCompactMoney, formatMoney } from "@/utils/currency";

export interface TaxScenarioRowProps {
  scenario: TaxCalculationRecord;
  currency: string;
  onPress: (scenario: TaxCalculationRecord) => void;
  onDelete: (id: string) => void;
}

function getScenarioMeta(type: TaxCalculationRecord["calculatorType"]) {
  switch (type) {
    case "gst":
      return {
        label: "GST",
        color: "#34C759",
        icon: Receipt,
      };
    case "freelance":
      return {
        label: "44ADA",
        color: "#AF52DE",
        icon: TrendingUp,
      };
    case "capital_gains":
      return {
        label: "Cap Gains",
        color: "#FF9500",
        icon: Landmark,
      };
    case "salary":
    default:
      return {
        label: "Salary",
        color: "#007AFF",
        icon: Briefcase,
      };
  }
}

function formatSavedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

/**
 * User-scoped saved tax simulation row supporting tap to reload and swipe/long-press to delete.
 */
export function TaxScenarioRow({
  scenario,
  currency,
  onPress,
  onDelete,
}: TaxScenarioRowProps) {
  const isDark = useColorScheme() === "dark";
  const swipeableRef = useRef<SwipeableMethods | null>(null);

  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const borderColor = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(0, 0, 0, 0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";

  const meta = getScenarioMeta(scenario.calculatorType);
  const IconComp = meta.icon;

  const primaryTax =
    scenario.recommendedRegime === "old"
      ? scenario.oldRegimeTax
      : scenario.newRegimeTax;

  const confirmDelete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      "Delete Saved Scenario",
      `Remove "${scenario.title}" from your saved tax simulations?`,
      [
        {
          text: "Cancel",
          style: "cancel",
          onPress: () => swipeableRef.current?.close(),
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            swipeableRef.current?.close();
            onDelete(scenario.id);
          },
        },
      ],
    );
  };

  const renderRightActions = () => (
    <Pressable
      onPress={confirmDelete}
      accessibilityRole="button"
      accessibilityLabel={`Delete ${scenario.title}`}
      style={{ borderCurve: "continuous" }}
      className="ml-2 w-20 rounded-[22px] bg-[#FF3B30] items-center justify-center active:opacity-85"
    >
      <Trash2 size={18} color="#FFFFFF" strokeWidth={2.2} />
      <Text className="text-[11px] font-jakarta-bold text-white mt-1">
        Delete
      </Text>
    </Pressable>
  );

  return (
    <ReanimatedSwipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
    >
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress(scenario);
        }}
        onLongPress={confirmDelete}
        delayLongPress={360}
        accessibilityRole="button"
        accessibilityLabel={`Open saved scenario ${scenario.title}`}
        style={{
          backgroundColor: cardBg,
          borderColor,
          borderWidth: StyleSheet.hairlineWidth,
          borderCurve: "continuous",
        }}
        className="rounded-[22px] p-4 flex-row items-center gap-3 active:opacity-85"
      >
        <View
          style={{
            backgroundColor: `${meta.color}1E`,
            borderCurve: "continuous",
          }}
          className="w-11 h-11 rounded-[14px] items-center justify-center"
        >
          <IconComp size={20} color={meta.color} strokeWidth={2.1} />
        </View>

        <View className="flex-1 min-w-0">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              style={{ color: textPrimary }}
              className="text-[14px] font-jakarta-bold flex-1"
            >
              {scenario.title}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={{ color: textSecondary, fontVariant: ["tabular-nums"] }}
            className="text-[12px] font-jakarta mt-0.5"
          >
            {meta.label} · Gross{" "}
            {formatCompactMoney(scenario.grossAmount, currency)}
            {scenario.createdAt ? ` · ${formatSavedDate(scenario.createdAt)}` : ""}
          </Text>
        </View>

        <View className="items-end mr-1">
          <Text
            selectable
            style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
            className="text-[14px] font-jakarta-bold"
          >
            {formatMoney(primaryTax, currency, { decimals: 0 })}
          </Text>
          {scenario.recommendedRegime ? (
            <Text
              style={{ color: meta.color }}
              className="text-[10px] font-jakarta-bold uppercase"
            >
              {scenario.recommendedRegime}
            </Text>
          ) : null}
        </View>

        <ChevronRight size={16} color={textSecondary} strokeWidth={2.2} />
      </Pressable>
    </ReanimatedSwipeable>
  );
}
