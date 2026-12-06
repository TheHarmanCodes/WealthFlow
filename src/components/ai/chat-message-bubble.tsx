import React from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Image } from "expo-image";
import {
  ArrowDownToLine,
  FileSpreadsheet,
  FileText,
} from "lucide-react-native";
import {
  formatFileSize,
  type ChatAttachment,
  type ChatMessage,
} from "@/lib/ai-chat-schema";

const DEMO_RECEIPT_IMAGE = require("@/assets/images/demo-receipt.jpg");

interface ChatMessageBubbleProps {
  message: ChatMessage;
  onPressAttachment?: (message: ChatMessage, attachment: ChatAttachment) => void;
}

export function ChatMessageBubble({
  message,
  onPressAttachment,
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
            source={
              att.uri === "demo://weekly-receipt"
                ? DEMO_RECEIPT_IMAGE
                : { uri: att.uri }
            }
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
            { borderCurve: "continuous", maxWidth: "82%" },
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
          <Text
            selectable
            style={{ color: isUser ? "#FFFFFF" : isDark ? "#FFFFFF" : "#111827" }}
            className="text-[15px] leading-[21px] font-jakarta-regular"
          >
            {message.text}
          </Text>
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
            style={{ borderCurve: "continuous", maxWidth: "86%" }}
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
    </View>
  );
}
