import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { Image } from "expo-image";
import { HapticsController as Haptics } from "@/utils/haptics";
import * as Sharing from "expo-sharing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarSyncOnVisibility } from "@/components/navigation/system-bars-controller";
import {
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Share2,
  X,
} from "lucide-react-native";
import {
  formatAttachmentSize,
  type TransactionAttachment,
} from "@/lib/transaction-schema";

export interface AttachmentPreviewModalProps {
  visible: boolean;
  attachment: TransactionAttachment | null;
  onClose: () => void;
}

export function AttachmentPreviewModal({
  visible,
  attachment,
  onClose,
}: AttachmentPreviewModalProps) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useSystemBarSyncOnVisibility(visible && Boolean(attachment));
  const [sharing, setSharing] = useState(false);
  const [sharedOk, setSharedOk] = useState(false);

  if (!attachment) return null;

  const isImage = attachment.kind === "image";
  const isCsv = attachment.mimeType === "text/csv";
  const bgColor = isDark ? "#000000" : "#F2F2F7";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      Haptics.selectionAsync().catch(() => {});
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(attachment.uri, {
          mimeType: attachment.mimeType,
          dialogTitle: attachment.name,
        });
        setSharedOk(true);
      }
    } catch {
      // Ignore user cancel or share failure
    } finally {
      setSharing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: bgColor }}>
        {/* Header */}
        <View
          style={{
            paddingTop: Platform.OS === "ios" ? 16 : Math.max(insets.top, 16) + 6,
            borderBottomWidth: 0.5,
            borderBottomColor: isDark
              ? "rgba(255,255,255,0.10)"
              : "rgba(0,0,0,0.08)",
          }}
          className="flex-row items-center justify-between px-5 pb-3.5 gap-3"
        >
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={{
              backgroundColor: isDark
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.06)",
            }}
            className="w-8 h-8 rounded-full items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Close attachment preview"
          >
            <X size={16} color={textPrimary} />
          </Pressable>

          <View className="flex-1 items-center">
            <Text
              numberOfLines={1}
              style={{ color: textPrimary }}
              className="text-[15px] font-jakarta-bold"
            >
              {attachment.name}
            </Text>
            <Text
              style={{ color: textMuted }}
              className="text-[11px] font-jakarta-medium"
            >
              {isImage ? "Receipt Image" : isCsv ? "CSV Document" : "PDF Document"} ·{" "}
              {formatAttachmentSize(attachment.size)}
            </Text>
          </View>

          <Pressable
            onPress={() => void handleShare()}
            disabled={sharing}
            hitSlop={10}
            className="w-8 h-8 rounded-full bg-[#007AFF]/15 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Share or open file"
          >
            {sharing ? (
              <ActivityIndicator size="small" color="#007AFF" />
            ) : sharedOk ? (
              <CheckCircle2 size={16} color="#30D158" />
            ) : (
              <Share2 size={16} color="#007AFF" />
            )}
          </Pressable>
        </View>

        {/* Body */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 20) }}
          className="flex-1 p-5 justify-center"
        >
          {isImage ? (
            <View
              style={{
                backgroundColor: cardBg,
                borderCurve: "continuous",
              }}
              className="flex-1 rounded-3xl overflow-hidden border border-black/[0.06] dark:border-white/[0.08] p-2"
            >
              <Image
                source={{ uri: attachment.uri }}
                style={{ width: "100%", height: "100%", borderRadius: 20 }}
                contentFit="contain"
              />
            </View>
          ) : (
            <View
              style={{
                backgroundColor: cardBg,
                borderCurve: "continuous",
              }}
              className="rounded-3xl p-6 border border-black/[0.06] dark:border-white/[0.08] items-center gap-4"
            >
              <View className="w-16 h-16 rounded-2xl bg-[#007AFF]/12 items-center justify-center">
                {isCsv ? (
                  <FileSpreadsheet size={32} color="#007AFF" />
                ) : (
                  <FileText size={32} color="#007AFF" />
                )}
              </View>
              <View className="items-center gap-1">
                <Text
                  selectable
                  style={{ color: textPrimary }}
                  className="text-[17px] font-jakarta-bold text-center"
                >
                  {attachment.name}
                </Text>
                <Text
                  style={{ color: textMuted }}
                  className="text-[13px] font-jakarta-medium"
                >
                  {isCsv ? "CSV Spreadsheet" : "PDF Document"} ·{" "}
                  {formatAttachmentSize(attachment.size)}
                </Text>
              </View>

              <Pressable
                onPress={() => void handleShare()}
                disabled={sharing}
                className="mt-2 px-6 h-12 rounded-full bg-[#007AFF] flex-row items-center justify-center gap-2 active:opacity-85"
              >
                <Share2 size={16} color="#FFFFFF" />
                <Text className="text-[15px] font-jakarta-bold text-white">
                  {sharing ? "Opening..." : "Open / Share Document"}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
