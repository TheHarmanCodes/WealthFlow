import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { BlurView } from "expo-blur";
import * as DocumentPicker from "expo-document-picker";
import { HapticsController as Haptics } from "@/utils/haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemBarOverride } from "@/components/navigation/system-bars-controller";
import {
  Camera,
  ChevronRight,
  FileText,
  Image as ImageIcon,
} from "lucide-react-native";
import {
  chatAttachmentSchema,
  copyAiAttachmentToUploads,
  normalizeMimeType,
  resolvePickerAssetSize,
  type ChatAttachment,
} from "@/lib/ai-chat-schema";

export type AttachmentPickResult =
  | {
      ok: true;
      attachment: ChatAttachment;
      userId: string | null;
      sessionId: string | null;
    }
  | {
      ok: false;
      error: string;
      userId: string | null;
      sessionId: string | null;
    };

interface AttachmentActionSheetProps {
  visible: boolean;
  userId: string | null;
  sessionId: string | null;
  onClose: () => void;
  onPicked: (result: AttachmentPickResult) => void;
}

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function buildAttachmentId(): string {
  return `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function extractNameFromUri(uri: string, fallback: string): string {
  const segment = uri.split("/").pop()?.split("?")[0];
  return segment && segment.trim().length > 0 ? segment : fallback;
}

export function AttachmentActionSheet(props: AttachmentActionSheetProps) {
  if (!props.visible) return null;
  return <AttachmentActionSheetBody {...props} />;
}

function AttachmentActionSheetBody({
  userId,
  sessionId,
  onClose,
  onPicked,
}: AttachmentActionSheetProps) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useSystemBarOverride({
    id: "attachment-action-sheet",
    active: true,
    statusBarStyle: "light",
  });
  const [busy, setBusy] = useState(false);

  const translateY = useSharedValue(340);
  const backdropOpacity = useSharedValue(0);
  const isClosing = useSharedValue(0);

  useEffect(() => {
    isClosing.set(0);
    translateY.set(340);
    backdropOpacity.set(0);
    backdropOpacity.set(withTiming(1, { duration: 190, easing: EASE_OUT }));
    translateY.set(
      withSpring(0, {
        duration: 280,
        dampingRatio: 0.9,
        overshootClamping: true,
      }),
    );
  }, [backdropOpacity, isClosing, translateY]);

  const requestClose = useCallback(
    (afterClose?: () => void) => {
      if (isClosing.get() === 1) return;
      isClosing.set(1);
      backdropOpacity.set(withTiming(0, { duration: 160, easing: EASE_OUT }));
      translateY.set(
        withTiming(
          340,
          { duration: 190, easing: EASE_OUT },
          (finished) => {
            if (finished) scheduleOnRN(onClose);
          },
        ),
      );
      if (afterClose) {
        setTimeout(afterClose, 200);
      }
    },
    [backdropOpacity, isClosing, onClose, translateY],
  );

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  const validateAndEmit = async (params: {
    kind: "image" | "file";
    uri: string;
    name?: string | null;
    mimeType?: string | null;
    reportedSize?: number | null;
    targetUserId: string | null;
    targetSessionId: string | null;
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
      onPicked({
        ok: false,
        error: msg,
        userId: params.targetUserId,
        sessionId: params.targetSessionId,
      });
      return;
    }

    try {
      const persisted = params.targetUserId
        ? await copyAiAttachmentToUploads(parsed.data, params.targetUserId)
        : parsed.data;
      onPicked({
        ok: true,
        attachment: persisted,
        userId: params.targetUserId,
        sessionId: params.targetSessionId,
      });
    } catch (err) {
      onPicked({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not save attached file into workspace.",
        userId: params.targetUserId,
        sessionId: params.targetSessionId,
      });
    }
  };

  const handlePickImage = async (source: "library" | "camera") => {
    if (busy) return;
    const targetUserId = userId;
    const targetSessionId = sessionId;
    setBusy(true);
    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          requestClose(() =>
            onPicked({
              ok: false,
              error:
                "Camera permission is required to capture a receipt photo.",
              userId: targetUserId,
              sessionId: targetSessionId,
            }),
          );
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
        await validateAndEmit({
          kind: "image",
          uri: asset.uri,
          name:
            asset.fileName ?? extractNameFromUri(asset.uri, "camera-receipt.jpg"),
          mimeType: asset.mimeType,
          reportedSize: asset.fileSize,
          targetUserId,
          targetSessionId,
        });
        requestClose();
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          requestClose(() =>
            onPicked({
              ok: false,
              error:
                "Photo library permission is required to select an image.",
              userId: targetUserId,
              sessionId: targetSessionId,
            }),
          );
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
        await validateAndEmit({
          kind: "image",
          uri: asset.uri,
          name: asset.fileName ?? extractNameFromUri(asset.uri, "photo.jpg"),
          mimeType: asset.mimeType,
          reportedSize: asset.fileSize,
          targetUserId,
          targetSessionId,
        });
        requestClose();
      }
    } catch {
      requestClose(() =>
        onPicked({
          ok: false,
          error: "Could not open photo picker. Please try again.",
          userId: targetUserId,
          sessionId: targetSessionId,
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePickDocument = async () => {
    if (busy) return;
    const targetUserId = userId;
    const targetSessionId = sessionId;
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
      await validateAndEmit({
        kind: "file",
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        reportedSize: asset.size,
        targetUserId,
        targetSessionId,
      });
      requestClose();
    } catch {
      requestClose(() =>
        onPicked({
          ok: false,
          error: "Could not open document picker. Please try again.",
          userId: targetUserId,
          sessionId: targetSessionId,
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";
  const sheetShadow = isDark
    ? "0 12px 32px rgba(0, 0, 0, 0.55)"
    : "0 12px 32px rgba(15, 23, 42, 0.16)";

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => requestClose()}
    >
      <View className="flex-1 justify-end">
        {/* Dimmed Backdrop */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.42)" },
            backdropAnimatedStyle,
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => requestClose()}
            accessibilityRole="button"
            accessibilityLabel="Dismiss attachment sheet"
          />
        </Animated.View>

        {/* iOS Floating Action Sheet (2 detached Liquid Glass cards) */}
        <Animated.View
          style={[
            {
              paddingBottom: Math.max(insets.bottom, 12),
            },
            sheetAnimatedStyle,
          ]}
          className="mx-3 mb-2"
        >
          {/* Card 1: Main Attachment Card */}
          <View
            style={{
              borderCurve: "continuous",
              boxShadow: sheetShadow,
            }}
            className="rounded-[26px] overflow-hidden border border-black/[0.08] dark:border-white/[0.12]"
          >
            <BlurView
              intensity={85}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
            <View
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
              className="bg-white/[0.92] dark:bg-[#1C1C1E]/[0.92]"
            />

            {/* Compact Centered Header */}
            <View
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: dividerColor,
              }}
              className="items-center justify-center px-4 py-3.5"
            >
              <View className="flex-row items-center gap-2">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-bold"
                >
                  Add Attachment
                </Text>
                {busy && <ActivityIndicator size="small" color="#007AFF" />}
              </View>
              <Text
                style={{ color: textMuted }}
                className="text-[12px] font-jakarta mt-0.5"
              >
                Up to 3 files · 5 MB max each
              </Text>
            </View>

            {/* Row 1: Take Photo */}
            <Pressable
              disabled={busy}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                void handlePickImage("camera");
              }}
              accessibilityRole="button"
              accessibilityLabel="Take Photo"
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: dividerColor,
              }}
              className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-black/[0.04] dark:active:bg-white/[0.06]"
            >
              <View
                style={{
                  backgroundColor: "rgba(0, 122, 255, 0.14)",
                  borderCurve: "continuous",
                }}
                className="w-10 h-10 rounded-[12px] items-center justify-center"
              >
                <Camera size={20} color="#007AFF" strokeWidth={2.1} />
              </View>
              <View className="flex-1">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-semibold"
                >
                  Take Photo
                </Text>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta mt-0.5"
                >
                  Capture a shopping bill or paper receipt
                </Text>
              </View>
              <ChevronRight size={17} color={textMuted} />
            </Pressable>

            {/* Row 2: Photo Library */}
            <Pressable
              disabled={busy}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                void handlePickImage("library");
              }}
              accessibilityRole="button"
              accessibilityLabel="Photo Library"
              style={{
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: dividerColor,
              }}
              className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-black/[0.04] dark:active:bg-white/[0.06]"
            >
              <View
                style={{
                  backgroundColor: "rgba(52, 199, 89, 0.15)",
                  borderCurve: "continuous",
                }}
                className="w-10 h-10 rounded-[12px] items-center justify-center"
              >
                <ImageIcon size={20} color="#34C759" strokeWidth={2.1} />
              </View>
              <View className="flex-1">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-semibold"
                >
                  Photo Library
                </Text>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta mt-0.5"
                >
                  JPG, PNG, WebP, or HEIC receipt screenshot
                </Text>
              </View>
              <ChevronRight size={17} color={textMuted} />
            </Pressable>

            {/* Row 3: Choose Document (PDF / CSV) */}
            <Pressable
              disabled={busy}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                void handlePickDocument();
              }}
              accessibilityRole="button"
              accessibilityLabel="Choose Document PDF or CSV"
              className="flex-row items-center gap-3.5 px-4 py-3.5 active:bg-black/[0.04] dark:active:bg-white/[0.06]"
            >
              <View
                style={{
                  backgroundColor: "rgba(175, 82, 222, 0.15)",
                  borderCurve: "continuous",
                }}
                className="w-10 h-10 rounded-[12px] items-center justify-center"
              >
                <FileText size={20} color="#AF52DE" strokeWidth={2.1} />
              </View>
              <View className="flex-1">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[15px] font-jakarta-semibold"
                >
                  Choose Document (PDF / CSV)
                </Text>
                <Text
                  style={{ color: textMuted }}
                  className="text-[12px] font-jakarta mt-0.5"
                >
                  Multi-page bank statements &amp; CSV exports
                </Text>
              </View>
              <ChevronRight size={17} color={textMuted} />
            </Pressable>
          </View>

          {/* Card 2: Detached Cancel Card */}
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              requestClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            style={{
              borderCurve: "continuous",
              boxShadow: sheetShadow,
            }}
            className="mt-2.5 rounded-[20px] h-14 overflow-hidden border border-black/[0.08] dark:border-white/[0.12] items-center justify-center active:scale-[0.98]"
          >
            <BlurView
              intensity={85}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
            />
            <View
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
              className="bg-white/[0.92] dark:bg-[#1C1C1E]/[0.92]"
            />
            <Text className="text-[16px] font-jakarta-bold text-[#007AFF]">
              Cancel
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}
