import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  View,
  useColorScheme,
} from "react-native";
import {
  KeyboardAvoidingView,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller";
import { AppText as Text } from "@/components/ui/app-text";
import { useConfirmDelete } from "@/components/ui/confirm-delete-provider";
import { useAuth } from "@clerk/expo";
import { BlurTargetView } from "expo-blur";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useFocusEffect } from "expo-router";
import Animated, {
  FadeOut,
  interpolate,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CheckCircle2,
  KeyRound,
  PanelLeft,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react-native";
import {
  AttachmentActionSheet,
  type AttachmentPickResult,
} from "@/components/ai/attachment-action-sheet";
import { ChatComposer } from "@/components/ai/chat-composer";
import { ChatHistoryDrawer } from "@/components/ai/ChatHistoryDrawer";
import { ChatMessageBubble } from "@/components/ai/chat-message-bubble";
import { FilePreviewModal } from "@/components/ai/file-preview-modal";
import { SuggestionChips } from "@/components/ai/suggestion-chips";
import { TypingIndicator } from "@/components/ai/typing-indicator";
import {
  DynamicScreenHeader,
  HEADER_TOP_MARGIN,
  type HeaderMenuItem,
} from "@/components/navigation/dynamic-screen-header";
import { useTabBlurTarget } from "@/components/navigation/tab-blur-target-context";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import {
  cleanupPendingAiUploadFiles,
  clearAiChatSessionMessages,
  createAiChatSession,
  deleteAiChatSession,
  getAiChatMessages,
  getAiChatSessions,
  getOrCreateDailyAiSession,
  insertAiChatMessage,
  updateAiChatMessage,
  updateAiChatSessionTitle,
  type CreateTransactionInput,
  type TransactionRecord,
} from "@/db/database";
import {
  MAX_AI_ATTACHMENTS,
  deleteAiUploadFiles,
  sendMessageSchema,
  type AiActionCard,
  type AiChatSessionRecord,
  type ChatAttachment,
  type ChatMessage,
  type SingleTransactionActionCard,
} from "@/lib/ai-chat-schema";
import {
  AI_ASSISTANT_NAME,
  pickInitialAiGreeting,
  type AiQuickPrompt,
} from "@/lib/ai-greetings";
import {
  consumePendingAiHandoff,
  usePendingAiHandoff,
} from "@/lib/ai-handoff-store";
import { useFinanceStore } from "@/lib/finance-store";
import { runGeminiCopilotTurn } from "@/lib/gemini-agent";
import { AiBackendError, GEMINI_MODEL } from "@/lib/gemini-client";

export default function AIScreen() {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;
  const { getToken } = useAuth();

  const {
    userId,
    userLoaded,
    hydrated: financeHydrated,
    displayCurrency,
  } = useFinanceStore();

  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const { setTabBlurTarget } = useTabBlurTarget();
  const listRef = useRef<FlatList<ChatMessage> | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const activeUserIdRef = useRef<string | null>(userId);
  const activeSessionIdRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const activeRequestIdRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sessions, setSessions] = useState<AiChatSessionRecord[]>([]);
  const [activeSession, setActiveSession] =
    useState<AiChatSessionRecord | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hydratedForUserId, setHydratedForUserId] = useState<string | null>(
    null,
  );

  const [inputText, setInputText] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<
    ChatAttachment[]
  >([]);
  const [handoffQuickSuggestions, setHandoffQuickSuggestions] = useState<
    string[]
  >([]);
  const pendingAiHandoff = usePendingAiHandoff();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const { progress: keyboardProgress } = useReanimatedKeyboardAnimation();
  const closedComposerPadding = insets.bottom + 84;
  const composerAnimatedStyle = useAnimatedStyle(() => ({
    paddingBottom: interpolate(
      keyboardProgress.value,
      [0, 1],
      [closedComposerPadding, 10],
    ),
  }));
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dismissedSuggestions, setDismissedSuggestions] = useState(false);
  const [backendConfigError, setBackendConfigError] = useState<string | null>(
    null,
  );
  const [previewAttachment, setPreviewAttachment] =
    useState<ChatAttachment | null>(null);

  const [fullFormTarget, setFullFormTarget] = useState<{
    draft: Partial<CreateTransactionInput>;
    messageId: string;
    card: SingleTransactionActionCard;
  } | null>(null);

  useEffect(() => {
    activeUserIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    activeSessionIdRef.current = activeSession?.id ?? null;
  }, [activeSession?.id]);

  // Hydrate daily session + history for active Clerk user
  useEffect(() => {
    let active = true;

    if (!userLoaded || !userId || !financeHydrated) {
      messagesRef.current = [];
      return () => {
        active = false;
      };
    }

    void Promise.resolve().then(() => {
      if (!active || activeUserIdRef.current !== userId) return;
      try {
        const daily = getOrCreateDailyAiSession(userId);
        const allSessions = getAiChatSessions(userId);
        const sessionMessages = getAiChatMessages(userId, daily.id);
        if (!active || activeUserIdRef.current !== userId) return;

        messagesRef.current = sessionMessages;
        setActiveSession(daily);
        setSessions(allSessions);
        setMessages(sessionMessages);
        setDismissedSuggestions(false);
        setErrorMessage(null);
        setHydratedForUserId(userId);
        void cleanupPendingAiUploadFiles(userId);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not load AI chat history.",
        );
        setHydratedForUserId(userId);
      }
    });

    return () => {
      active = false;
    };
  }, [financeHydrated, userId, userLoaded]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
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

  const refreshSessionsList = useCallback((uid: string) => {
    try {
      setSessions(getAiChatSessions(uid));
    } catch {
      // Ignore secondary refresh error
    }
  }, []);

  const handleSelectSession = useCallback(
    (sessionId: string) => {
      if (!userId || isSending) return;
      const all = getAiChatSessions(userId);
      const target = all.find((s) => s.id === sessionId);
      if (!target) return;
      const loaded = getAiChatMessages(userId, target.id);
      messagesRef.current = loaded;
      setSessions(all);
      setActiveSession(target);
      setMessages(loaded);
      setDismissedSuggestions(false);
      setErrorMessage(null);
      setPendingAttachments([]);
      setHandoffQuickSuggestions([]);
      setInputText("");
    },
    [isSending, userId],
  );

  const handleCreateNewChat = useCallback(() => {
    if (!userId || isSending) return;
    const created = createAiChatSession(userId, "New Financial Chat");
    messagesRef.current = [];
    setActiveSession(created);
    setMessages([]);
    setDismissedSuggestions(false);
    setSessions(getAiChatSessions(userId));
    setErrorMessage(null);
    setPendingAttachments([]);
    setHandoffQuickSuggestions([]);
    setInputText("");
    Haptics.selectionAsync().catch(() => {});
  }, [isSending, userId]);

  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      if (!userId) return;
      const result = await deleteAiChatSession(userId, sessionId);
      const remaining = getAiChatSessions(userId);
      if (activeSession?.id === sessionId) {
        const nextActive = remaining[0] ?? getOrCreateDailyAiSession(userId);
        const refreshed = getAiChatSessions(userId);
        const loadedMsgs = getAiChatMessages(userId, nextActive.id);
        messagesRef.current = loadedMsgs;
        setActiveSession(nextActive);
        setSessions(refreshed);
        setMessages(loadedMsgs);
        setDismissedSuggestions(false);
      } else {
        setSessions(remaining);
      }
      if (result.pendingCleanupCount > 0) {
        triggerError(
          `Conversation removed, but ${result.pendingCleanupCount} uploaded file(s) could not be deleted yet and will be retried.`,
        );
      } else {
        showToast("Conversation deleted");
      }
    },
    [activeSession?.id, showToast, triggerError, userId],
  );

  const { confirmDelete } = useConfirmDelete();

  const handleClearCurrentChat = useCallback(async () => {
    if (!userId || !activeSession || isSending) return;
    const targetUserId = userId;
    const targetSessionId = activeSession.id;

    setErrorMessage(null);
    if (pendingAttachments.length > 0) {
      void deleteAiUploadFiles(pendingAttachments);
    }
    setPendingAttachments([]);
    setHandoffQuickSuggestions([]);
    setInputText("");

    const result = await clearAiChatSessionMessages(
      targetUserId,
      targetSessionId,
    );

    if (activeUserIdRef.current === targetUserId) {
      refreshSessionsList(targetUserId);
    }

    if (
      activeUserIdRef.current !== targetUserId ||
      activeSessionIdRef.current !== targetSessionId
    ) {
      return;
    }

    messagesRef.current = [];
    setMessages([]);
    setDismissedSuggestions(false);
    Haptics.selectionAsync().catch(() => {});
    if (result.pendingCleanupCount > 0) {
      triggerError(
        `Messages cleared, but ${result.pendingCleanupCount} uploaded file(s) could not be deleted yet and will be retried.`,
      );
    } else {
      showToast("Chat cleared");
    }
  }, [
    activeSession,
    isSending,
    pendingAttachments,
    refreshSessionsList,
    showToast,
    triggerError,
    userId,
  ]);

  const submitPrompt = useCallback(
    async (rawText: string, attachmentsToSend: ChatAttachment[]) => {
      if (!userId || !activeSession || isSending) return;

      const parsed = sendMessageSchema.safeParse({
        text: rawText,
        attachments: attachmentsToSend,
      });

      if (!parsed.success) {
        const issue =
          parsed.error.issues[0]?.message ?? "Enter a message or attach a file";
        triggerError(issue);
        return;
      }

      const requestUserId = userId;
      const requestSessionId = activeSession.id;
      const priorHistory = messagesRef.current;

      let userMsg: ChatMessage;
      try {
        userMsg = insertAiChatMessage(requestUserId, {
          sessionId: requestSessionId,
          role: "user",
          text: parsed.data.text,
          attachments: parsed.data.attachments,
        });
      } catch (err) {
        triggerError(
          err instanceof Error
            ? err.message
            : "Could not save your message. Please try again.",
        );
        return;
      }

      const nextAfterUser = [...priorHistory, userMsg];
      messagesRef.current = nextAfterUser;

      setErrorMessage(null);
      setDismissedSuggestions(true);
      setHandoffQuickSuggestions([]);
      setInputText("");
      setPendingAttachments([]);
      setMessages(nextAfterUser);

      if (priorHistory.length === 0) {
        const derivedTitle =
          parsed.data.text ||
          parsed.data.attachments[0]?.name ||
          "Financial Copilot";
        try {
          updateAiChatSessionTitle(
            requestUserId,
            requestSessionId,
            derivedTitle,
          );
          setActiveSession((prev) =>
            prev && prev.id === requestSessionId
              ? { ...prev, title: derivedTitle.slice(0, 72) }
              : prev,
          );
        } catch {
          // Optional title update failure should not block the saved message
        }
      }

      refreshSessionsList(requestUserId);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const requestId = activeRequestIdRef.current + 1;
      activeRequestIdRef.current = requestId;

      setIsSending(true);
      scrollToBottom(true);

      try {
        const replyResult = await runGeminiCopilotTurn({
          userId: requestUserId,
          getAuthToken: () => getToken(),
          sessionHistory: priorHistory,
          userText: parsed.data.text,
          attachments: parsed.data.attachments,
          signal: controller.signal,
        });

        if (
          controller.signal.aborted ||
          activeRequestIdRef.current !== requestId
        ) {
          return;
        }

        setBackendConfigError(null);

        const assistantMsg = insertAiChatMessage(requestUserId, {
          sessionId: requestSessionId,
          role: "assistant",
          text: replyResult.text,
          attachments: [],
          actionCard: replyResult.actionCard,
          widgets: replyResult.widgets,
        });

        if (
          activeUserIdRef.current !== requestUserId ||
          activeSessionIdRef.current !== requestSessionId
        ) {
          refreshSessionsList(requestUserId);
          return;
        }

        const nextAfterReply = [...messagesRef.current, assistantMsg];
        messagesRef.current = nextAfterReply;
        setMessages(nextAfterReply);
        refreshSessionsList(requestUserId);
        Haptics.selectionAsync().catch(() => {});
        scrollToBottom(true);
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof Error && err.name === "AbortError")
        ) {
          return;
        }
        if (
          activeUserIdRef.current === requestUserId &&
          activeSessionIdRef.current === requestSessionId &&
          activeRequestIdRef.current === requestId
        ) {
          if (
            err instanceof AiBackendError &&
            (err.code === "GEMINI_NOT_CONFIGURED" ||
              err.code === "BACKEND_URL_NOT_CONFIGURED")
          ) {
            setBackendConfigError(err.message);
          }
          const message =
            err instanceof Error
              ? err.message
              : "WealthFlow AI could not reach the server. Please try again.";
          triggerError(message);
        }
      } finally {
        if (activeRequestIdRef.current === requestId) {
          abortControllerRef.current = null;
          setIsSending(false);
        }
      }
    },
    [
      activeSession,
      getToken,
      isSending,
      refreshSessionsList,
      scrollToBottom,
      triggerError,
      userId,
    ],
  );

  const handleSend = useCallback(() => {
    void submitPrompt(inputText, pendingAttachments);
  }, [inputText, pendingAttachments, submitPrompt]);

  const handleStopResponse = useCallback(() => {
    activeRequestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsSending(false);
  }, []);

  const handleSelectSuggestion = useCallback(
    (suggestion: AiQuickPrompt) => {
      setDismissedSuggestions(true);
      if (suggestion.requiresAttachment) {
        setInputText(suggestion.prompt);
        setAttachSheetOpen(true);
        return;
      }
      void submitPrompt(suggestion.prompt, []);
    },
    [submitPrompt],
  );

  const handleAttachmentPicked = useCallback(
    (result: AttachmentPickResult) => {
      if (
        result.userId !== activeUserIdRef.current ||
        result.sessionId !== activeSessionIdRef.current
      ) {
        if (result.ok) {
          void deleteAiUploadFiles([result.attachment]);
        }
        return;
      }

      if (!result.ok) {
        triggerError(result.error);
        return;
      }

      setErrorMessage(null);
      setPendingAttachments((prev) => {
        if (prev.length >= MAX_AI_ATTACHMENTS) {
          void deleteAiUploadFiles([result.attachment]);
          triggerError(
            `You can attach up to ${MAX_AI_ATTACHMENTS} files per message.`,
          );
          return prev;
        }
        return [...prev, result.attachment];
      });
    },
    [triggerError],
  );

  const handleRemoveAttachment = useCallback((att: ChatAttachment) => {
    setPendingAttachments((prev) => {
      const next = prev.filter((item) => item.id !== att.id);
      if (next.length === 0) {
        setHandoffQuickSuggestions([]);
      }
      return next;
    });
    void deleteAiUploadFiles([att]);
  }, []);

  const applyPendingHandoff = useCallback(() => {
    if (
      !userLoaded ||
      !userId ||
      !financeHydrated ||
      hydratedForUserId !== userId ||
      isSending
    ) {
      return;
    }

    const handoff = consumePendingAiHandoff();
    if (!handoff) return;

    try {
      const daily = getOrCreateDailyAiSession(userId);
      const allSessions = getAiChatSessions(userId);
      const dailyMessages = getAiChatMessages(userId, daily.id);
      messagesRef.current = dailyMessages;
      setActiveSession(daily);
      setSessions(allSessions);
      setMessages(dailyMessages);
    } catch {
      // Keep active session if reload fails
    }

    setPendingAttachments((prev) => {
      const deduped = prev.filter((item) => item.id !== handoff.attachment.id);
      if (deduped.length >= MAX_AI_ATTACHMENTS) {
        const overflow = deduped.slice(MAX_AI_ATTACHMENTS - 1);
        void deleteAiUploadFiles(overflow);
      }
      return [handoff.attachment, ...deduped].slice(0, MAX_AI_ATTACHMENTS);
    });
    setInputText(handoff.suggestedPrompt);
    setHandoffQuickSuggestions(handoff.quickSuggestions);
    setDismissedSuggestions(false);
    setErrorMessage(null);
    Haptics.selectionAsync().catch(() => {});
    scrollToBottom(true);
  }, [
    financeHydrated,
    hydratedForUserId,
    isSending,
    scrollToBottom,
    userId,
    userLoaded,
  ]);

  useEffect(() => {
    if (!pendingAiHandoff || hydratedForUserId !== userId) return;
    const raf = requestAnimationFrame(() => {
      applyPendingHandoff();
    });
    return () => cancelAnimationFrame(raf);
  }, [applyPendingHandoff, hydratedForUserId, pendingAiHandoff, userId]);

  useFocusEffect(
    useCallback(() => {
      if (blurTargetRef.current) {
        setTabBlurTarget(blurTargetRef);
      }
      if (hydratedForUserId !== userId) return;
      const raf = requestAnimationFrame(() => {
        applyPendingHandoff();
      });
      return () => cancelAnimationFrame(raf);
    }, [applyPendingHandoff, hydratedForUserId, setTabBlurTarget, userId]),
  );

  const handleUpdateActionCard = useCallback(
    (messageId: string, nextCard: AiActionCard) => {
      if (!userId) return;
      updateAiChatMessage(userId, messageId, { actionCard: nextCard });
      setMessages((prev) => {
        const next = prev.map((msg) =>
          msg.id === messageId ? { ...msg, actionCard: nextCard } : msg,
        );
        messagesRef.current = next;
        return next;
      });
    },
    [userId],
  );

  const handleOpenFullForm = useCallback(
    (
      draft: Partial<CreateTransactionInput>,
      messageId: string,
      card: SingleTransactionActionCard,
    ) => {
      setFullFormTarget({ draft, messageId, card });
    },
    [],
  );

  const handleFullFormSaved = useCallback(
    (savedTx: TransactionRecord) => {
      if (!fullFormTarget) return;
      const { messageId, card } = fullFormTarget;
      handleUpdateActionCard(messageId, {
        ...card,
        status: "saved",
        savedTransactionId: savedTx.id,
        draft: {
          ...card.draft,
          type: savedTx.type,
          title: savedTx.title,
          amount: savedTx.amount,
          categoryId: savedTx.categoryId,
          assetId: savedTx.assetId,
        },
      });
      showToast("Transaction saved");
    },
    [fullFormTarget, handleUpdateActionCard, showToast],
  );

  const greetingText = useMemo(
    () => pickInitialAiGreeting(activeSession?.id ?? userId ?? undefined),
    [activeSession?.id, userId],
  );

  const aiMenuItems: HeaderMenuItem[] = [
    {
      id: "new-chat",
      label: "New Chat",
      icon: (
        <Plus
          size={15}
          color={isDark ? "#FFFFFF" : "#000000"}
          strokeWidth={2.2}
        />
      ),
      onPress: handleCreateNewChat,
    },
    {
      id: "clear-chat",
      label: "Clear Current Chat",
      icon: (
        <Trash2
          size={15}
          color={isDark ? "#FF453A" : "#FF3B30"}
          strokeWidth={2}
        />
      ),
      destructive: true,
      onPress: () => {
        if (!userId || !activeSession || isSending) return;
        if (
          messagesRef.current.length === 0 &&
          pendingAttachments.length === 0 &&
          inputText.length === 0
        ) {
          return;
        }
        confirmDelete({
          title: "Clear current chat?",
          message:
            "This removes all messages and uploaded attachments in this conversation from this device.",
          confirmLabel: "Clear Chat",
          onConfirm: () => handleClearCurrentChat(),
        });
      },
    },
  ];

  const sessionReady = Boolean(userId && hydratedForUserId === userId);
  const isWaitingForAuth =
    !userLoaded || !userId || !financeHydrated || !sessionReady;

  return (
    <View className="flex-1 bg-[#F2F2F7] dark:bg-black">
      <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
          keyboardVerticalOffset={0}
        >
          {isWaitingForAuth ? (
            <View className="flex-1 items-center justify-center px-6 gap-3">
              <ActivityIndicator size="large" color="#007AFF" />
              <Text className="text-[14px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
                Preparing {AI_ASSISTANT_NAME}...
              </Text>
            </View>
          ) : (
            <>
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
                  paddingTop: insets.top + 68,
                  paddingBottom: 16,
                  gap: 12,
                  flexGrow: 1,
                }}
                ListHeaderComponent={
                  backendConfigError ? (
                    <View
                      style={{
                        borderCurve: "continuous",
                        borderColor: isDark
                          ? "rgba(255, 149, 0, 0.35)"
                          : "rgba(255, 149, 0, 0.30)",
                        borderWidth: 1,
                      }}
                      className="rounded-[22px] bg-white dark:bg-[#1C1C1E] p-4 mb-2 gap-2.5"
                    >
                      <View className="flex-row items-center gap-2.5">
                        <View className="w-9 h-9 rounded-xl bg-[#FF9500]/15 items-center justify-center">
                          <KeyRound size={18} color="#FF9500" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-[15px] font-jakarta-bold text-[#111827] dark:text-white">
                            Server AI Configuration Needed
                          </Text>
                          <Text className="text-[12px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
                            Model: {GEMINI_MODEL}
                          </Text>
                        </View>
                      </View>
                      <Text
                        selectable
                        className="text-[13px] leading-[19px] font-jakarta text-[#4B5563] dark:text-[#D1D5DB]"
                      >
                        {backendConfigError} Configure{" "}
                        <Text className="font-jakarta-bold text-[#007AFF]">
                          GEMINI_API_KEY
                        </Text>{" "}
                        on your Expo/EAS Hosting server environment (never with
                        an EXPO_PUBLIC_ prefix) so {AI_ASSISTANT_NAME} can
                        process requests securely.
                      </Text>
                    </View>
                  ) : undefined
                }
                ListEmptyComponent={
                  <View className="flex-1 items-center justify-center px-6 py-10">
                    <View className="w-12 h-12 rounded-2xl bg-[#007AFF]/12 items-center justify-center mb-3.5">
                      <Sparkles size={24} color="#007AFF" strokeWidth={2.1} />
                    </View>
                    <View className="flex-row items-center gap-1.5 rounded-full bg-[#007AFF]/10 px-3 py-1 mb-2.5">
                      <Text className="text-[12px] font-jakarta-semibold text-[#007AFF]">
                        {AI_ASSISTANT_NAME} · Personal Financial Intelligence
                      </Text>
                    </View>
                    <Text
                      style={{ color: isDark ? "#FFFFFF" : "#111827" }}
                      className="text-[21px] leading-[28px] font-jakarta-bold text-center tracking-[-0.4px]"
                    >
                      {greetingText}
                    </Text>
                    <Text className="text-[13.5px] leading-[20px] font-jakarta-regular text-[#6E6E73] dark:text-[#8E8E93] text-center mt-2">
                      Attach shopping receipts, bank statement PDFs/CSVs, or ask{" "}
                      {AI_ASSISTANT_NAME} for charts and spending insights.
                    </Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <ChatMessageBubble
                    message={item}
                    defaultCurrency={displayCurrency}
                    onPressAttachment={(_msg, att) => setPreviewAttachment(att)}
                    onUpdateActionCard={handleUpdateActionCard}
                    onOpenFullForm={handleOpenFullForm}
                    onToast={showToast}
                  />
                )}
                ListFooterComponent={isSending ? <TypingIndicator /> : undefined}
              />

              {/* Bottom Docked One-Time Suggestions & Composer */}
              <Animated.View
                style={composerAnimatedStyle}
                className="pt-1"
              >
                {handoffQuickSuggestions.length > 0 &&
                pendingAttachments.length > 0 ? (
                  <Animated.View exiting={FadeOut.duration(180)}>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      contentContainerStyle={{
                        paddingHorizontal: 16,
                        gap: 8,
                        paddingVertical: 4,
                      }}
                      className="mb-2"
                    >
                      {handoffQuickSuggestions.map((label) => (
                        <Pressable
                          key={label}
                          disabled={isSending}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            void submitPrompt(label, pendingAttachments);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={label}
                          style={{
                            borderCurve: "continuous",
                            opacity: isSending ? 0.55 : 1,
                          }}
                          className="rounded-full bg-white dark:bg-[#1C1C1E] border border-[#007AFF]/30 px-3.5 py-2 flex-row items-center gap-1.5 active:opacity-75"
                        >
                          <Sparkles
                            size={14}
                            color={isDark ? "#0A84FF" : "#007AFF"}
                            strokeWidth={2.1}
                          />
                          <Text className="text-[13px] font-jakarta-semibold text-[#111827] dark:text-white">
                            {label}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </Animated.View>
                ) : (
                  messages.length === 0 &&
                  !dismissedSuggestions && (
                    <Animated.View exiting={FadeOut.duration(180)}>
                      <SuggestionChips
                        onSelect={handleSelectSuggestion}
                        disabled={isSending}
                      />
                    </Animated.View>
                  )
                )}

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
                  onStop={handleStopResponse}
                  sending={isSending}
                  errorMessage={errorMessage}
                  onDismissError={() => setErrorMessage(null)}
                />
              </Animated.View>
            </>
          )}
        </KeyboardAvoidingView>
      </BlurTargetView>

      {/* Fixed iOS 18 Liquid Glass Header with Left History Drawer Button, Static Leo Pill & Contextual ⋮ Menu */}
      <DynamicScreenHeader
        blurTarget={blurTargetRef}
        topOffset={headerTop}
        leftAction={{
          icon: (
            <PanelLeft
              size={18}
              color={isDark ? "#FFFFFF" : "#000000"}
              strokeWidth={2.1}
            />
          ),
          onPress: () => {
            if (userId) refreshSessionsList(userId);
            setDrawerOpen(true);
          },
          accessibilityLabel: "Open chat history",
        }}
        centerPill={
          <View className="flex-row items-center gap-1.5">
            <Sparkles size={15} color="#007AFF" strokeWidth={2.2} />
            <Text
              numberOfLines={1}
              className="text-[16px] font-jakarta-bold text-[#111827] dark:text-white tracking-[-0.2px]"
            >
              {AI_ASSISTANT_NAME}
            </Text>
          </View>
        }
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

      {/* Left Slide-Over Chat History Drawer */}
      <ChatHistoryDrawer
        visible={drawerOpen}
        sessions={sessions}
        activeSessionId={activeSession?.id ?? null}
        onClose={() => setDrawerOpen(false)}
        onSelectSession={handleSelectSession}
        onCreateNewChat={handleCreateNewChat}
        onDeleteSession={(sid) => void handleDeleteSession(sid)}
      />

      {/* Attachment Picker Action Sheet */}
      <AttachmentActionSheet
        visible={attachSheetOpen}
        userId={userId}
        sessionId={activeSession?.id ?? null}
        onClose={() => setAttachSheetOpen(false)}
        onPicked={handleAttachmentPicked}
      />

      {/* Interactive File / Receipt Preview Modal */}
      <FilePreviewModal
        visible={Boolean(previewAttachment)}
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
        onSavedToast={showToast}
      />

      {/* Full Form Escape Hatch from AI Draft Card */}
      <TransactionFormSheet
        visible={Boolean(fullFormTarget)}
        initialType={fullFormTarget?.draft.type ?? "expense"}
        initialDraft={fullFormTarget?.draft ?? null}
        onClose={() => setFullFormTarget(null)}
        onSaved={handleFullFormSaved}
      />
    </View>
  );
}
