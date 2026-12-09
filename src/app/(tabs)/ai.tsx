import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { BlurTargetView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, RotateCcw, Sparkles, Trash2 } from "lucide-react-native";
import {
  AttachmentActionSheet,
  type AttachmentPickResult,
} from "@/components/ai/attachment-action-sheet";
import { ChatComposer } from "@/components/ai/chat-composer";
import { ChatMessageBubble } from "@/components/ai/chat-message-bubble";
import { FilePreviewModal } from "@/components/ai/file-preview-modal";
import {
  SuggestionChips,
  type FinancialSuggestion,
} from "@/components/ai/suggestion-chips";
import { TypingIndicator } from "@/components/ai/typing-indicator";
import {
  DynamicScreenHeader,
  HEADER_TOP_MARGIN,
  type HeaderMenuItem,
} from "@/components/navigation/dynamic-screen-header";
import { useTabBlurTarget } from "@/components/navigation/tab-blur-target-context";
import {
  sendMessageSchema,
  type ChatAttachment,
  type ChatMessage,
  type ReportPreviewData,
} from "@/lib/ai-chat-schema";
import {
  clearChatMessages,
  generateAiReply,
  loadChatMessages,
  resetDemoChatMessages,
  saveChatMessages,
} from "@/lib/ai-chat-storage";
import { ENABLE_STATIC_AI_DEMO } from "@/lib/ai-demo-messages";

const TYPING_DELAY_MS = 700;

export default function AIScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;

  const blurTargetRef = useRef<View | null>(null);
  const { setTabBlurTarget } = useTabBlurTarget();
  const listRef = useRef<FlatList<ChatMessage> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [inputText, setInputText] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachment[]
  >([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{
    attachment: ChatAttachment;
    reportPreview?: ReportPreviewData;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (blurTargetRef.current) {
        setTabBlurTarget(blurTargetRef);
      }
    }, [setTabBlurTarget]),
  );

  // Hydrate persisted conversation
  useEffect(() => {
    let active = true;
    void loadChatMessages().then((loaded) => {
      if (!active) return;
      messagesRef.current = loaded;
      setMessages(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Track keyboard visibility for FloatingGlassTabBar vs keyboard clearance
  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () => {
      setKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const scrollToBottom = useCallback((animated = true) => {
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated });
    });
  }, []);

  const triggerError = useCallback((msg: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
      () => {},
    );
    setErrorMessage(msg);
  }, []);

  const submitPrompt = useCallback(
    (rawText: string, attachmentsToSend: ChatAttachment[]) => {
      const parsed = sendMessageSchema.safeParse({
        text: rawText,
        attachments: attachmentsToSend,
      });

      if (!parsed.success) {
        const issue =
          parsed.error.issues[0]?.message ??
          "Enter a message or attach a file";
        triggerError(issue);
        return;
      }

      if (replyTimerRef.current) {
        clearTimeout(replyTimerRef.current);
      }

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "user",
        text: parsed.data.text,
        attachments: parsed.data.attachments,
        createdAt: Date.now(),
      };

      const nextAfterUser = [...messagesRef.current, userMsg];
      messagesRef.current = nextAfterUser;

      setErrorMessage(null);
      setInputText("");
      setPendingAttachments([]);
      setMessages(nextAfterUser);
      void saveChatMessages(nextAfterUser);

      setIsTyping(true);
      scrollToBottom(true);

      replyTimerRef.current = setTimeout(() => {
        const reply = generateAiReply(
          parsed.data.text,
          parsed.data.attachments,
        );
        const nextAfterReply = [...messagesRef.current, reply];
        messagesRef.current = nextAfterReply;
        setMessages(nextAfterReply);
        void saveChatMessages(nextAfterReply);
        setIsTyping(false);
        Haptics.selectionAsync().catch(() => {});
        scrollToBottom(true);
      }, TYPING_DELAY_MS);
    },
    [scrollToBottom, triggerError],
  );

  const handleSend = useCallback(() => {
    submitPrompt(inputText, pendingAttachments);
  }, [inputText, pendingAttachments, submitPrompt]);

  const handleSelectSuggestion = useCallback(
    (suggestion: FinancialSuggestion) => {
      submitPrompt(suggestion.prompt, []);
    },
    [submitPrompt],
  );

  const handleAttachmentPicked = useCallback(
    (result: AttachmentPickResult) => {
      if (!result.ok) {
        triggerError(result.error);
        return;
      }

      setErrorMessage(null);
      setPendingAttachments((prev) => {
        if (prev.length >= 4) {
          triggerError("You can attach up to 4 files per message.");
          return prev;
        }
        return [...prev, result.attachment];
      });
    },
    [triggerError],
  );

  const handleRemoveAttachment = useCallback((id: string) => {
    setPendingAttachments((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleResetDemo = useCallback(async () => {
    if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
    setIsTyping(false);
    setErrorMessage(null);
    setPendingAttachments([]);
    setInputText("");
    const seeded = await resetDemoChatMessages();
    messagesRef.current = seeded;
    setMessages(seeded);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    showToast("Demo chat restored");
  }, [showToast]);

  const handleClearChat = useCallback(async () => {
    if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
    setIsTyping(false);
    setErrorMessage(null);
    setPendingAttachments([]);
    setInputText("");
    const cleared = await clearChatMessages();
    messagesRef.current = cleared;
    setMessages(cleared);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const aiMenuItems: HeaderMenuItem[] = [
    {
      id: "clear-chat",
      label: "Clear Chat",
      icon: (
        <Trash2
          size={15}
          color={isDark ? "#FF453A" : "#FF3B30"}
          strokeWidth={2}
        />
      ),
      destructive: true,
      onPress: () => void handleClearChat(),
    },
    ...(ENABLE_STATIC_AI_DEMO
      ? [
          {
            id: "reset-demo",
            label: "Restore Demo Chat",
            icon: (
              <RotateCcw
                size={15}
                color={isDark ? "#FFFFFF" : "#000000"}
                strokeWidth={2}
              />
            ),
            onPress: () => void handleResetDemo(),
          },
        ]
      : []),
  ];

  const composerBottomPadding = keyboardVisible ? 10 : insets.bottom + 84;

  return (
    <View className="flex-1 bg-[#F2F2F7] dark:bg-black">
      <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          {/* Chat Stream */}
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              if (messages.length > 0) {
                scrollToBottom(false);
              }
            }}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: headerTop + 12,
              paddingBottom: 16,
              gap: 12,
              flexGrow: 1,
            }}
            ListHeaderComponent={
              <View>
                {/* Scrollable screen title — moves with content while the three-dot ring stays fixed */}
                <View className="min-h-[40px] justify-center pl-1 pr-14 mb-4">
                  <Text
                    numberOfLines={1}
                    className="text-[28px] tracking-[-0.5px] font-jakarta-bold text-black dark:text-white"
                  >
                    AI
                  </Text>
                </View>

                {messages.length > 0 && messages.length <= 4 ? (
                  <View className="items-center mb-2">
                    <View className="flex-row items-center gap-1.5 rounded-full bg-[#007AFF]/10 px-3 py-1 mb-2">
                      <Sparkles size={13} color="#007AFF" strokeWidth={2.2} />
                      <Text className="text-[12px] font-jakarta-semibold text-[#007AFF]">
                        WealthFlow AI
                      </Text>
                    </View>
                    <Text
                      style={{ color: isDark ? "#FFFFFF" : "#111827" }}
                      className="text-[19px] font-jakarta-bold text-center tracking-[-0.3px]"
                    >
                      How can I help with your money?
                    </Text>
                  </View>
                ) : null}
              </View>
            }
            ListEmptyComponent={
              hydrated ? (
                <View className="flex-1 items-center justify-center px-6 py-10">
                  <View className="w-12 h-12 rounded-2xl bg-[#007AFF]/12 items-center justify-center mb-3.5">
                    <Sparkles size={24} color="#007AFF" strokeWidth={2.1} />
                  </View>
                  <View className="flex-row items-center gap-1.5 rounded-full bg-[#007AFF]/10 px-3 py-1 mb-2.5">
                    <Text className="text-[12px] font-jakarta-semibold text-[#007AFF]">
                      WealthFlow AI Assistant
                    </Text>
                  </View>
                  <Text
                    style={{ color: isDark ? "#FFFFFF" : "#111827" }}
                    className="text-[22px] font-jakarta-bold text-center tracking-[-0.4px]"
                  >
                    How can I help with your money?
                  </Text>
                  <Text className="text-[14px] leading-[20px] font-jakarta-regular text-[#6E6E73] dark:text-[#8E8E93] text-center mt-2">
                    Upload a receipt or statement, ask about card utilization, or
                    generate a categorized PDF report.
                  </Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => (
              <ChatMessageBubble
                message={item}
                onPressAttachment={(msg, att) =>
                  setPreviewTarget({
                    attachment: att,
                    reportPreview: msg.reportPreview,
                  })
                }
              />
            )}
            ListFooterComponent={isTyping ? <TypingIndicator /> : null}
          />

          {/* Bottom Docked Suggestions & Apple Composer */}
          <View
            style={{ paddingBottom: composerBottomPadding }}
            className="pt-1"
          >
            <SuggestionChips onSelect={handleSelectSuggestion} />

            <ChatComposer
              text={inputText}
              onChangeText={(val) => {
                setInputText(val);
                if (errorMessage) setErrorMessage(null);
              }}
              pendingAttachments={pendingAttachments}
              onRemoveAttachment={handleRemoveAttachment}
              onOpenAttachSheet={() => setAttachSheetOpen(true)}
              onSend={handleSend}
              errorMessage={errorMessage}
              onDismissError={() => setErrorMessage(null)}
            />
          </View>
        </KeyboardAvoidingView>
      </BlurTargetView>

      {/* Fixed Header with Liquid Glass ⋮ Menu */}
      <DynamicScreenHeader
        blurTarget={blurTargetRef}
        topOffset={headerTop}
        menuItems={aiMenuItems}
      />

      {/* Floating Confirmation Toast */}
      {toastMessage && (
        <View
          pointerEvents="none"
          style={{ top: headerTop + 64, zIndex: 1100 }}
          className="absolute left-0 right-0 items-center px-5"
        >
          <View
            style={{ borderCurve: "continuous" }}
            className="flex-row items-center gap-2 rounded-full bg-[#1C1C1E] dark:bg-white px-4 py-2 shadow-md"
          >
            <CheckCircle2 size={15} color="#30D158" strokeWidth={2.4} />
            <Text className="text-[13px] font-jakarta-semibold text-white dark:text-[#111827]">
              {toastMessage}
            </Text>
          </View>
        </View>
      )}

      {/* Attachment Picker Action Sheet */}
      <AttachmentActionSheet
        visible={attachSheetOpen}
        onClose={() => setAttachSheetOpen(false)}
        onPicked={handleAttachmentPicked}
      />

      {/* Interactive File / Receipt Preview Modal */}
      <FilePreviewModal
        visible={Boolean(previewTarget)}
        attachment={previewTarget?.attachment ?? null}
        reportPreview={previewTarget?.reportPreview}
        onClose={() => setPreviewTarget(null)}
        onSavedToast={showToast}
      />
    </View>
  );
}
