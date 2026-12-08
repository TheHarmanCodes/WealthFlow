import React from "react";
import { Pressable, ScrollView, Text, useColorScheme } from "react-native";
import * as Haptics from "expo-haptics";
import {
  CreditCard,
  FileSpreadsheet,
  PieChart,
  Receipt,
  Sparkles,
} from "lucide-react-native";

export interface FinancialSuggestion {
  id: string;
  label: string;
  prompt: string;
  Icon: React.ComponentType<{
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
}

const SUGGESTIONS: FinancialSuggestion[] = [
  {
    id: "scan-receipt",
    label: "Scan Receipt",
    prompt: "How do I scan and categorize a receipt?",
    Icon: Receipt,
  },
  {
    id: "monthly-breakdown",
    label: "Monthly Breakdown",
    prompt: "Show my monthly spending breakdown",
    Icon: PieChart,
  },
  {
    id: "card-utilization",
    label: "Card Utilization",
    prompt: "What is my current credit card utilization?",
    Icon: CreditCard,
  },
  {
    id: "export-pdf",
    label: "Export PDF Report",
    prompt: "Export a PDF financial summary report",
    Icon: FileSpreadsheet,
  },
  {
    id: "savings-tips",
    label: "Savings Tips",
    prompt: "Give me personalized savings tips based on my spending",
    Icon: Sparkles,
  },
];

interface SuggestionChipsProps {
  onSelect: (suggestion: FinancialSuggestion) => void;
  disabled?: boolean;
}

export function SuggestionChips({
  onSelect,
  disabled = false,
}: SuggestionChipsProps) {
  const isDark = useColorScheme() === "dark";
  const iconColor = isDark ? "#60A5FA" : "#007AFF";

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 4 }}
      className="mb-2"
    >
      {SUGGESTIONS.map((item) => {
        const Icon = item.Icon;
        return (
          <Pressable
            key={item.id}
            disabled={disabled}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelect(item);
            }}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            style={{ borderCurve: "continuous" }}
            className="rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] px-3.5 py-2 flex-row items-center gap-2 active:opacity-75"
          >
            <Icon size={15} color={iconColor} strokeWidth={2.1} />
            <Text className="text-[13px] font-jakarta-semibold text-[#111827] dark:text-white">
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
