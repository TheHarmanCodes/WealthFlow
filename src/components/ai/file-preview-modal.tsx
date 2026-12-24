import React, { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { Image } from "expo-image";
import { HapticsController as Haptics } from "@/utils/haptics";
import * as Sharing from "expo-sharing";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  X,
} from "lucide-react-native";
import { AnimatedBottomSheet } from "@/components/profile/animated-bottom-sheet";
import { formatFileSize, type ChatAttachment } from "@/lib/ai-chat-schema";

interface FilePreviewModalProps {
  visible: boolean;
  attachment: ChatAttachment | null;
  onClose: () => void;
  onSavedToast?: (message: string) => void;
}

export function FilePreviewModal({
  visible,
  attachment,
  onClose,
  onSavedToast,
}: FilePreviewModalProps) {
  const [saving, setSaving] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);

  if (!attachment) return null;

  const isImage = attachment.kind === "image";
  const isCsv = attachment.mimeType === "text/csv";

  const handleSaveOrShare = async () => {
    if (saving) return;
    setSaving(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(attachment.uri, {
          mimeType: attachment.mimeType,
          dialogTitle: attachment.name,
        });
      }
      setSavedLocally(true);
      onSavedToast?.(`Ready: ${attachment.name}`);
    } catch {
      onSavedToast?.(`Could not share ${attachment.name}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {(requestClose) => (
        <View className="px-5 pb-3">
          {/* Header */}
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-row items-center gap-3 flex-1 pr-2">
              <View className="w-10 h-10 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                {isCsv ? (
                  <FileSpreadsheet size={20} color="#007AFF" strokeWidth={2} />
                ) : (
                  <FileText size={20} color="#007AFF" strokeWidth={2} />
                )}
              </View>
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-[16px] font-jakarta-bold text-[#111827] dark:text-white"
                >
                  {attachment.name}
                </Text>
                <Text className="text-[12px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                  {isImage ? "IMAGE" : isCsv ? "CSV" : "PDF"} ·{" "}
                  {formatFileSize(attachment.size)}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => requestClose()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              className="w-8 h-8 rounded-full bg-black/[0.06] dark:bg-white/[0.10] items-center justify-center active:opacity-75"
            >
              <X size={16} color="#8E8E93" strokeWidth={2.3} />
            </Pressable>
          </View>

          {/* Body */}
          {isImage ? (
            <View
              style={{ borderCurve: "continuous" }}
              className="h-72 rounded-2xl overflow-hidden bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] p-2 mb-4"
            >
              <Image
                source={{ uri: attachment.uri }}
                style={{ width: "100%", height: "100%", borderRadius: 12 }}
                contentFit="contain"
              />
            </View>
          ) : (
            <View
              style={{ borderCurve: "continuous" }}
              className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] p-4 mb-4"
            >
              <Text className="text-[14px] font-jakarta-semibold text-[#111827] dark:text-white">
                Document Attached
              </Text>
              <Text className="text-[13px] font-jakarta-regular text-[#6E6E73] dark:text-[#9CA3AF] mt-1">
                {attachment.name} ({formatFileSize(attachment.size)}) is saved in
                your app workspace and ready to share or export.
              </Text>
            </View>
          )}

          {/* Action Button */}
          <Pressable
            disabled={saving}
            onPress={() => void handleSaveOrShare()}
            accessibilityRole="button"
            accessibilityLabel={
              isImage ? "Share Image" : "Share or Export Document"
            }
            style={{
              borderCurve: "continuous",
              backgroundColor: savedLocally ? "#30D158" : "#007AFF",
            }}
            className="h-12 rounded-2xl flex-row items-center justify-center gap-2 active:opacity-85"
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : savedLocally ? (
              <CheckCircle2 size={18} color="#FFFFFF" strokeWidth={2.2} />
            ) : (
              <Download size={18} color="#FFFFFF" strokeWidth={2.2} />
            )}
            <Text className="text-[15px] font-jakarta-bold text-white">
              {savedLocally
                ? "Ready"
                : isImage
                  ? "Share Image"
                  : isCsv
                    ? "Share / Export CSV"
                    : "Share / Export PDF"}
            </Text>
          </Pressable>
        </View>
      )}
    </AnimatedBottomSheet>
  );
}
