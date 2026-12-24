import React from "react";
import { Pressable, ScrollView, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { HapticsController as Haptics } from "@/utils/haptics";
import {
  FileSpreadsheet,
  ListFilter,
  PieChart,
  Receipt,
  TrendingUp,
} from "lucide-react-native";
import { AI_QUICK_PROMPTS, type AiQuickPrompt } from "@/lib/ai-greetings";

const ICON_MAP = {
  Receipt,
  FileSpreadsheet,
  TrendingUp,
  PieChart,
  ListFilter,
} as const;

interface SuggestionChipsProps {
  onSelect: (suggestion: AiQuickPrompt) => void;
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
      {AI_QUICK_PROMPTS.map((item) => {
        const Icon = ICON_MAP[item.iconName];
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
            style={{ borderCurve: "continuous", opacity: disabled ? 0.55 : 1 }}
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
