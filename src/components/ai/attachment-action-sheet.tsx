import React, { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { Camera, FileText, Image as ImageIcon } from "lucide-react-native";
import { AnimatedBottomSheet } from "@/components/profile/animated-bottom-sheet";
import {
  chatAttachmentSchema,
  normalizeMimeType,
  resolvePickerAssetSize,
  type ChatAttachment,
} from "@/lib/ai-chat-schema";

export type AttachmentPickResult =
  | { ok: true; attachment: ChatAttachment }
  | { ok: false; error: string };

interface AttachmentActionSheetProps {
  visible: boolean;
  onClose: () => void;
  onPicked: (result: AttachmentPickResult) => void;
}

function buildAttachmentId(): string {
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function extractNameFromUri(uri: string, fallback: string): string {
  const segment = uri.split("/").pop()?.split("?")[0];
  return segment && segment.trim().length > 0 ? segment : fallback;
}

export function AttachmentActionSheet({
  visible,
  onClose,
  onPicked,
}: AttachmentActionSheetProps) {
  const [busy, setBusy] = useState(false);

  const validateAndEmit = async (params: {
    kind: "image" | "file";
    uri: string;
    name?: string | null;
    mimeType?: string | null;
    reportedSize?: number | null;
  }) => {
    const resolvedName =
      params.name?.trim() ||
      extractNameFromUri(
        params.uri,
        params.kind === "image" ? "receipt.jpg" : "document.pdf",
      );
    const resolvedMime = normalizeMimeType(
      params.mimeType,
      resolvedName,
      params.uri,
    );
    const resolvedSize = await resolvePickerAssetSize(
      params.uri,
      params.reportedSize,
    );

    const parsed = chatAttachmentSchema.safeParse({
      id: buildAttachmentId(),
      kind: params.kind,
      uri: params.uri,
      name: resolvedName,
      mimeType: resolvedMime,
      size: resolvedSize,
    });

    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ?? "Unable to attach selected file.";
      onPicked({ ok: false, error: msg });
      return;
    }

    onPicked({ ok: true, attachment: parsed.data });
  };

  const handlePickImage = async (
    source: "library" | "camera",
    requestClose: () => void,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          requestClose();
          onPicked({
            ok: false,
            error: "Camera permission is required to capture a receipt photo.",
          });
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.85,
        });
        if (res.canceled || !res.assets?.[0]) {
          return;
        }
        const asset = res.assets[0];
        requestClose();
        await validateAndEmit({
          kind: "image",
          uri: asset.uri,
          name: asset.fileName ?? extractNameFromUri(asset.uri, "camera-receipt.jpg"),
          mimeType: asset.mimeType,
          reportedSize: asset.fileSize,
        });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          requestClose();
          onPicked({
            ok: false,
            error: "Photo library permission is required to select an image.",
          });
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.85,
        });
        if (res.canceled || !res.assets?.[0]) {
          return;
        }
        const asset = res.assets[0];
        requestClose();
        await validateAndEmit({
          kind: "image",
          uri: asset.uri,
          name: asset.fileName ?? extractNameFromUri(asset.uri, "photo.jpg"),
          mimeType: asset.mimeType,
          reportedSize: asset.fileSize,
        });
      }
    } catch {
      requestClose();
      onPicked({
        ok: false,
        error: "Could not open photo picker. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePickDocument = async (requestClose: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "text/csv", "text/comma-separated-values"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) {
        return;
      }
      const asset = res.assets[0];
      requestClose();
      await validateAndEmit({
        kind: "file",
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        reportedSize: asset.size,
      });
    } catch {
      requestClose();
      onPicked({
        ok: false,
        error: "Could not open document picker. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {(requestClose) => (
        <View className="px-5 pb-3">
          <View className="flex-row items-center justify-between mb-3 px-1">
            <View>
              <Text className="text-[18px] font-jakarta-bold text-[#111827] dark:text-white">
                Add Attachment
              </Text>
              <Text className="text-[12px] font-jakarta-regular text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                Images, PDFs, or CSV statements up to 5 MB
              </Text>
            </View>
            {busy && <ActivityIndicator size="small" color="#007AFF" />}
          </View>

          <View
            style={{ borderCurve: "continuous" }}
            className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden"
          >
            {/* Option 1: Photo Library / Camera */}
            <Pressable
              disabled={busy}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                void handlePickImage("library", requestClose);
              }}
              accessibilityRole="button"
              accessibilityLabel="Photo Library or Camera"
              className="flex-row items-center justify-between px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] active:bg-black/[0.03] dark:active:bg-white/[0.05]"
            >
              <View className="flex-row items-center gap-3 flex-1 pr-2">
                <View className="w-10 h-10 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                  <ImageIcon size={20} color="#007AFF" strokeWidth={2} />
                </View>
                <View className="flex-1">
                  <Text className="text-[15px] font-jakarta-semibold text-[#111827] dark:text-white">
                    Photo Library / Camera
                  </Text>
                  <Text className="text-[12px] font-jakarta-regular text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                    JPG, PNG, WebP or HEIC receipt
                  </Text>
                </View>
              </View>

              <Pressable
                disabled={busy}
                onPress={(e) => {
                  e.stopPropagation();
                  Haptics.selectionAsync().catch(() => {});
                  void handlePickImage("camera", requestClose);
                }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Open Camera"
                className="flex-row items-center gap-1.5 rounded-full bg-[#007AFF]/12 px-3 py-1.5 active:opacity-75"
              >
                <Camera size={14} color="#007AFF" strokeWidth={2.2} />
                <Text className="text-[12px] font-jakarta-semibold text-[#007AFF]">
                  Camera
                </Text>
              </Pressable>
            </Pressable>

            {/* Option 2: Choose Document (PDF / CSV) */}
            <Pressable
              disabled={busy}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                void handlePickDocument(requestClose);
              }}
              accessibilityRole="button"
              accessibilityLabel="Choose Document PDF or CSV"
              className="flex-row items-center gap-3 px-4 py-3.5 active:bg-black/[0.03] dark:active:bg-white/[0.05]"
            >
              <View className="w-10 h-10 rounded-xl bg-[#30D158]/15 items-center justify-center">
                <FileText size={20} color="#30D158" strokeWidth={2} />
              </View>
              <View className="flex-1">
                <Text className="text-[15px] font-jakarta-semibold text-[#111827] dark:text-white">
                  Choose Document (PDF / CSV)
                </Text>
                <Text className="text-[12px] font-jakarta-regular text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
                  Bank statements or expense exports
                </Text>
              </View>
            </Pressable>
          </View>

          <Pressable
            onPress={() => requestClose()}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            style={{ borderCurve: "continuous" }}
            className="mt-3 h-12 rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] items-center justify-center active:opacity-80"
          >
            <Text className="text-[15px] font-jakarta-semibold text-[#007AFF]">
              Cancel
            </Text>
          </Pressable>
        </View>
      )}
    </AnimatedBottomSheet>
  );
}
