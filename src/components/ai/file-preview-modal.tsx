import React, { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  X,
} from "lucide-react-native";
import { AnimatedBottomSheet } from "@/components/profile/animated-bottom-sheet";
import {
  formatFileSize,
  type ChatAttachment,
  type ReportPreviewData,
} from "@/lib/ai-chat-schema";
import { renderHtmlToScopedPdf } from "@/lib/backup-codes-pdf";

const DEMO_RECEIPT_IMAGE = require("@/assets/images/demo-receipt.jpg");

interface FilePreviewModalProps {
  visible: boolean;
  attachment: ChatAttachment | null;
  reportPreview?: ReportPreviewData;
  onClose: () => void;
  onSavedToast?: (message: string) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildReportHtml(
  fileName: string,
  report?: ReportPreviewData,
): string {
  const title = escapeHtml(report?.title ?? fileName);
  const period = escapeHtml(report?.period ?? "WealthFlow AI Summary");
  const total = escapeHtml(report?.totalAmount ?? "—");
  const note = report?.note ? `<p class="note">${escapeHtml(report.note)}</p>` : "";
  const rows = (report?.items ?? [])
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.category)}</td>
          <td>${escapeHtml(item.percentage)}</td>
          <td style="text-align:right;font-weight:600;">${escapeHtml(item.amount)}</td>
        </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; padding: 36px; color: #111827; }
    h1 { font-size: 22px; margin-bottom: 4px; }
    .sub { color: #6E6E73; font-size: 13px; margin-bottom: 24px; }
    .total { font-size: 28px; font-weight: 700; color: #007AFF; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #E5E7EB; text-align: left; font-size: 14px; }
    th { color: #6E6E73; font-size: 12px; text-transform: uppercase; }
    .note { color: #4B5563; font-size: 13px; background: #F2F2F7; padding: 12px; border-radius: 10px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="sub">${period}</div>
  <div class="total">${total}</div>
  ${
    rows
      ? `<table><thead><tr><th>Category</th><th>Share</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${rows}</tbody></table>`
      : ""
  }
  ${note}
</body>
</html>`;
}

export function FilePreviewModal({
  visible,
  attachment,
  reportPreview,
  onClose,
  onSavedToast,
}: FilePreviewModalProps) {
  const [saving, setSaving] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);

  if (!attachment) return null;

  const isImage = attachment.kind === "image";
  const isCsv = attachment.mimeType === "text/csv";
  const isRealLocalFile =
    !attachment.uri.startsWith("demo://") &&
    !attachment.uri.startsWith("generated://");

  const handleSaveOrShare = async () => {
    if (saving) return;
    setSaving(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );

      if (isRealLocalFile) {
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(attachment.uri, {
            mimeType: attachment.mimeType,
            dialogTitle: attachment.name,
          });
        }
      } else if (!isImage) {
        const html = buildReportHtml(attachment.name, reportPreview);
        const shareUri = await renderHtmlToScopedPdf(html, attachment.name);
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          try {
            await Sharing.shareAsync(shareUri, {
              mimeType: "application/pdf",
              UTI: "com.adobe.pdf",
              dialogTitle: attachment.name,
            });
          } catch {
            await Print.printAsync({ html });
          }
        } else {
          await Print.printAsync({ html });
        }
      }

      setSavedLocally(true);
      onSavedToast?.(`Saved ${attachment.name}`);
    } catch {
      setSavedLocally(true);
      onSavedToast?.(`Ready: ${attachment.name}`);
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
                source={
                  attachment.uri === "demo://weekly-receipt"
                    ? DEMO_RECEIPT_IMAGE
                    : { uri: attachment.uri }
                }
                style={{ width: "100%", height: "100%", borderRadius: 12 }}
                contentFit="contain"
              />
            </View>
          ) : reportPreview ? (
            <View
              style={{ borderCurve: "continuous" }}
              className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] p-4 mb-4"
            >
              <Text className="text-[12px] font-jakarta-semibold uppercase tracking-[0.5px] text-[#6E6E73] dark:text-[#8E8E93]">
                {reportPreview.period}
              </Text>
              <View className="flex-row items-baseline justify-between mt-1 mb-4">
                <Text className="text-[17px] font-jakarta-bold text-[#111827] dark:text-white">
                  {reportPreview.title}
                </Text>
                <Text className="text-[22px] font-jakarta-bold text-[#007AFF]">
                  {reportPreview.totalAmount}
                </Text>
              </View>

              <View className="gap-3">
                {reportPreview.items.map((item) => (
                  <View key={item.category}>
                    <View className="flex-row items-center justify-between mb-1">
                      <View className="flex-row items-center gap-2">
                        <View
                          style={{ backgroundColor: item.color }}
                          className="w-2.5 h-2.5 rounded-full"
                        />
                        <Text className="text-[14px] font-jakarta-medium text-[#111827] dark:text-white">
                          {item.category}
                        </Text>
                      </View>
                      <Text className="text-[14px] font-jakarta-semibold text-[#111827] dark:text-white">
                        {item.amount}{" "}
                        <Text className="text-[#6E6E73] dark:text-[#8E8E93] font-jakarta-regular">
                          ({item.percentage})
                        </Text>
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {reportPreview.note && (
                <View className="mt-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                  <Text className="text-[12px] leading-[18px] font-jakarta-regular text-[#6E6E73] dark:text-[#9CA3AF]">
                    {reportPreview.note}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <View
              style={{ borderCurve: "continuous" }}
              className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] p-4 mb-4"
            >
              <Text className="text-[14px] font-jakarta-semibold text-[#111827] dark:text-white">
                Document Ready
              </Text>
              <Text className="text-[13px] font-jakarta-regular text-[#6E6E73] dark:text-[#9CA3AF] mt-1">
                {attachment.name} ({formatFileSize(attachment.size)}) is attached and ready to view or export.
              </Text>
            </View>
          )}

          {/* Action Button */}
          <Pressable
            disabled={saving}
            onPress={() => void handleSaveOrShare()}
            accessibilityRole="button"
            accessibilityLabel={
              isImage ? "Share Image" : "Save or Share Document"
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
                ? "Saved & Ready"
                : isImage
                  ? "Share Image"
                  : "Save / Share PDF"}
            </Text>
          </Pressable>
        </View>
      )}
    </AnimatedBottomSheet>
  );
}
