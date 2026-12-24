import React from "react";
import { Pressable, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { Image } from "expo-image";
import {
  ArrowDownToLine,
  FileSpreadsheet,
  FileText,
} from "lucide-react-native";
import type { CreateTransactionInput } from "@/db/database";
import {
  formatFileSize,
  type AiActionCard,
  type ChatAttachment,
  type ChatMessage,
  type SingleTransactionActionCard,
} from "@/lib/ai-chat-schema";
import { AiActionCardRenderer } from "./AiActionCards";
import { AiChartPlugin } from "./AiChartPlugin";
import { MarkdownText } from "./MarkdownText";

interface ChatMessageBubbleProps {
  message: ChatMessage;
  defaultCurrency?: string;
  onPressAttachment?: (message: ChatMessage, attachment: ChatAttachment) => void;
  onUpdateActionCard?: (messageId: string, nextCard: AiActionCard) => void;
  onOpenFullForm?: (
    draft: Partial<CreateTransactionInput>,
    messageId: string,
    card: SingleTransactionActionCard,
  ) => void;
  onToast?: (msg: string) => void;
}

export function ChatMessageBubble({
  message,
  defaultCurrency = "INR",
  onPressAttachment,
  onUpdateActionCard,
  onOpenFullForm,
  onToast,
}: ChatMessageBubbleProps) {
  const isDark = useColorScheme() === "dark";
  const isUser = message.role === "user";

  const imageAttachments = message.attachments.filter((a) => a.kind === "image");
  const fileAttachments = message.attachments.filter((a) => a.kind === "file");

  return (
    <View
      style={{ opacity: 1 }}
      className={isUser ? "items-end" : "items-start"}
    >
      {/* Image Attachments */}
      {imageAttachments.map((att) => (
        <Pressable
          key={att.id}
          onPress={() => onPressAttachment?.(message, att)}
          accessibilityRole="button"
          accessibilityLabel={`Preview ${att.name}`}
          style={{ borderCurve: "continuous" }}
          className="w-48 h-36 rounded-2xl overflow-hidden bg-white dark:bg-[#1C1C1E] p-1.5 border border-black/[0.08] dark:border-white/[0.12] mb-1.5 active:opacity-85"
        >
          <Image
            source={{ uri: att.uri }}
            style={{ width: "100%", height: "100%", borderRadius: 11 }}
            contentFit="cover"
            transition={150}
          />
        </Pressable>
      ))}

      {/* Text Bubble */}
      {message.text.length > 0 && (
        <View
          style={[
            {
              borderCurve: "continuous",
              maxWidth: isUser ? "84%" : "92%",
            },
            isUser
              ? { backgroundColor: "#007AFF" }
              : {
                  backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
                  borderWidth: 1,
                  borderColor: isDark
                    ? "rgba(255,255,255,0.10)"
                    : "rgba(0,0,0,0.06)",
                },
          ]}
          className={
            isUser
              ? "px-4 py-2.5 rounded-2xl rounded-br-sm"
              : "px-4 py-3 rounded-2xl rounded-tl-sm"
          }
        >
          {isUser ? (
            <Text
              selectable
              style={{ color: "#FFFFFF" }}
              className="text-[15px] leading-[21px] font-jakarta-regular"
            >
              {message.text}
            </Text>
          ) : (
            <MarkdownText baseColor={isDark ? "#FFFFFF" : "#111827"}>
              {message.text}
            </MarkdownText>
          )}
        </View>
      )}

      {/* File Attachment Cards */}
      {fileAttachments.map((att) => {
        const isCsv = att.mimeType === "text/csv";
        const extLabel = isCsv ? "CSV" : "PDF";

        return (
          <Pressable
            key={att.id}
            onPress={() => onPressAttachment?.(message, att)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${att.name}`}
            style={{ borderCurve: "continuous", maxWidth: "88%" }}
            className="mt-2 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.10] p-3 flex-row items-center gap-3 active:opacity-85"
          >
            <View className="w-10 h-10 rounded-xl bg-[#007AFF]/12 items-center justify-center">
              {isCsv ? (
                <FileSpreadsheet size={20} color="#007AFF" strokeWidth={2} />
              ) : (
                <FileText size={20} color="#007AFF" strokeWidth={2} />
              )}
            </View>

            <View className="flex-1 pr-1">
              <Text
                numberOfLines={1}
                className="text-[14px] font-jakarta-bold text-[#111827] dark:text-white"
              >
                {att.name}
              </Text>
              <Text className="text-[12px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                {extLabel} · {formatFileSize(att.size)}
              </Text>
            </View>

            <View className="w-9 h-9 rounded-full bg-[#007AFF]/12 items-center justify-center">
              <ArrowDownToLine size={17} color="#007AFF" strokeWidth={2.2} />
            </View>
          </Pressable>
        );
      })}

      {/* Native Charts & Comparison Tables */}
      {!isUser &&
        message.widgets.map((widget) => (
          <AiChartPlugin
            key={widget.id}
            widget={widget}
            defaultCurrency={defaultCurrency}
          />
        ))}

      {/* Human-in-the-Loop Interactive Action Card */}
      {!isUser && message.actionCard && onUpdateActionCard && onOpenFullForm && (
        <AiActionCardRenderer
          messageId={message.id}
          card={message.actionCard}
          onUpdateCard={onUpdateActionCard}
          onOpenFullForm={onOpenFullForm}
          onToast={onToast}
        />
      )}
    </View>
  );
}
