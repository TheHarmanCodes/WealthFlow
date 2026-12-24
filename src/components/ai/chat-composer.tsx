import React from "react";
import {
  Pressable,
  ScrollView,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { Image } from "expo-image";
import { HapticsController as Haptics } from "@/utils/haptics";
import {
  AlertCircle,
  ArrowUp,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Square,
  X,
} from "lucide-react-native";
import {
  MAX_MESSAGE_LENGTH,
  formatFileSize,
  type ChatAttachment,
} from "@/lib/ai-chat-schema";

interface ChatComposerProps {
  text: string;
  onChangeText: (value: string) => void;
  pendingAttachments: ChatAttachment[];
  onRemoveAttachment: (attachment: ChatAttachment) => void;
  onOpenAttachSheet: () => void;
  onSend: () => void;
  onStop?: () => void;
  sending?: boolean;
  disabled?: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
}

export function ChatComposer({
  text,
  onChangeText,
  pendingAttachments,
  onRemoveAttachment,
  onOpenAttachSheet,
  onSend,
  onStop,
  sending = false,
  disabled = false,
  errorMessage,
  onDismissError,
}: ChatComposerProps) {
  const isDark = useColorScheme() === "dark";
  const canSend =
    !sending &&
    !disabled &&
    (text.trim().length > 0 || pendingAttachments.length > 0);

  const triggerSend = () => {
    if (!canSend) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onSend();
  };

  return (
    <View className="px-4">
      {/* Dismissible Inline Validation Error Pill */}
      {errorMessage && (
        <View
          style={{ borderCurve: "continuous" }}
          className="mb-2.5 rounded-2xl bg-[#FF3B30]/12 border border-[#FF3B30]/25 px-3.5 py-2.5 flex-row items-center gap-2.5"
        >
          <AlertCircle size={16} color="#FF3B30" strokeWidth={2.2} />
          <Text className="flex-1 text-[13px] leading-[18px] font-jakarta-medium text-[#D70015] dark:text-[#FF6961]">
            {errorMessage}
          </Text>
          <Pressable
            onPress={onDismissError}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss error"
            className="w-6 h-6 rounded-full items-center justify-center bg-[#FF3B30]/15 active:opacity-75"
          >
            <X size={13} color="#FF3B30" strokeWidth={2.5} />
          </Pressable>
        </View>
      )}

      {/* Multi-Line Apple Composer Box */}
      <View
        style={{
          borderCurve: "continuous",
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.25 : 0.06,
          shadowRadius: 8,
          elevation: 2,
        }}
        className="rounded-[26px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.12] p-3"
      >
        {/* Pending Attachment Strip */}
        {pendingAttachments.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
          >
            {pendingAttachments.map((att) => {
              const isImage = att.kind === "image";
              const isCsv = att.mimeType === "text/csv";
              return (
                <View
                  key={att.id}
                  style={{ borderCurve: "continuous" }}
                  className="flex-row items-center gap-2 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] pl-1.5 pr-2 py-1.5 max-w-[220px]"
                >
                  {isImage ? (
                    <Image
                      source={{ uri: att.uri }}
                      style={{ width: 34, height: 34, borderRadius: 10 }}
                      contentFit="cover"
                    />
                  ) : (
                    <View className="w-[34px] h-[34px] rounded-[10px] bg-[#007AFF]/12 items-center justify-center">
                      {isCsv ? (
                        <FileSpreadsheet
                          size={16}
                          color="#007AFF"
                          strokeWidth={2}
                        />
                      ) : (
                        <FileText size={16} color="#007AFF" strokeWidth={2} />
                      )}
                    </View>
                  )}

                  <View className="flex-1 min-w-[70px]">
                    <Text
                      numberOfLines={1}
                      className="text-[12px] font-jakarta-semibold text-[#111827] dark:text-white"
                    >
                      {att.name}
                    </Text>
                    <Text className="text-[11px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
                      {formatFileSize(att.size)}
                    </Text>
                  </View>

                  <Pressable
                    disabled={sending || disabled}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onRemoveAttachment(att);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${att.name}`}
                    className="w-5 h-5 rounded-full bg-black/15 dark:bg-white/20 items-center justify-center active:opacity-75"
                  >
                    <X size={11} color="#FFFFFF" strokeWidth={2.5} />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* Auto-Growing TextInput */}
        <TextInput
          value={text}
          onChangeText={onChangeText}
          editable={!disabled && !sending}
          placeholder="Ask Leo"
          placeholderTextColor="#8E8E93"
          multiline
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={triggerSend}
          maxLength={MAX_MESSAGE_LENGTH + 50}
          textAlignVertical="top"
          style={{
            maxHeight: 110,
            minHeight: 38,
            color: isDark ? "#FFFFFF" : "#111827",
          }}
          className="px-1.5 pt-1 pb-2 text-[15px] leading-[21px] font-jakarta-regular"
        />

        {/* Bottom Toolbar Inside Composer */}
        <View className="flex-row items-center justify-between pt-1">
          <Pressable
            disabled={disabled || sending}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenAttachSheet();
            }}
            accessibilityRole="button"
            accessibilityLabel="Attach photo or document"
            className="w-9 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.08] items-center justify-center active:opacity-75"
          >
            <Paperclip
              size={18}
              color={isDark ? "#E5E7EB" : "#374151"}
              strokeWidth={2.1}
            />
          </Pressable>

          {sending && onStop ? (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                onStop();
              }}
              accessibilityRole="button"
              accessibilityLabel="Stop response"
              style={{
                backgroundColor: isDark ? "#FFFFFF" : "#111827",
              }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-80"
            >
              <Square
                size={13}
                color={isDark ? "#111827" : "#FFFFFF"}
                fill={isDark ? "#111827" : "#FFFFFF"}
                strokeWidth={2}
              />
            </Pressable>
          ) : (
            <Pressable
              disabled={!canSend}
              onPress={triggerSend}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              style={{
                backgroundColor: canSend
                  ? "#007AFF"
                  : isDark
                    ? "rgba(255,255,255,0.12)"
                    : "rgba(0,0,0,0.08)",
              }}
              className="w-9 h-9 rounded-full items-center justify-center active:opacity-85"
            >
              <ArrowUp
                size={18}
                color={
                  canSend
                    ? "#FFFFFF"
                    : isDark
                      ? "rgba(255,255,255,0.35)"
                      : "rgba(0,0,0,0.30)"
                }
                strokeWidth={2.5}
              />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
