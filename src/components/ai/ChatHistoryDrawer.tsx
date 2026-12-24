import { HapticsController as Haptics } from "@/utils/haptics";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { BlurView } from "expo-blur";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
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
import { MessageSquare, Plus, Search, Trash2, X } from "lucide-react-native";
import { stripMarkdownForPreview } from "@/components/ai/MarkdownText";
import { getLocalDateKey } from "@/db/database";
import type { AiChatSessionRecord } from "@/lib/ai-chat-schema";

export interface ChatHistoryDrawerProps {
  visible: boolean;
  sessions: AiChatSessionRecord[];
  activeSessionId: string | null;
  onClose: () => void;
  onSelectSession: (sessionId: string) => void;
  onCreateNewChat: () => void;
  onDeleteSession: (sessionId: string) => void;
}

type DateGroupKey = "Today" | "Yesterday" | "Previous 7 Days" | "Earlier";

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

function classifySessionDate(sessionDate: string): DateGroupKey {
  const todayKey = getLocalDateKey();
  if (sessionDate === todayKey) return "Today";

  const now = new Date();
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  );
  if (sessionDate === getLocalDateKey(yesterday)) return "Yesterday";

  const parsed = new Date(`${sessionDate}T12:00:00`);
  if (!Number.isNaN(parsed.getTime())) {
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const diffDays = Math.round(
      (startOfToday.getTime() - parsed.getTime()) / 86_400_000,
    );
    if (diffDays <= 7) return "Previous 7 Days";
  }
  return "Earlier";
}

function LiquidGlassRingCloseButton({
  isDark,
  onPress,
}: {
  isDark: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);

  const ringAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.get(),
  }));

  const handlePressIn = () => {
    scale.set(withSpring(0.9, { duration: 150, dampingRatio: 0.85 }));
    glowOpacity.set(withTiming(1, { duration: 120, easing: EASE_OUT }));
  };

  const handlePressOut = () => {
    scale.set(withSpring(1, { duration: 220, dampingRatio: 0.82 }));
    glowOpacity.set(withTiming(0, { duration: 220, easing: EASE_OUT }));
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Close chat history"
    >
      <Animated.View
        style={ringAnimatedStyle}
        className="w-10 h-10 rounded-full overflow-hidden items-center justify-center border-[1.5px] border-white/25 dark:border-white/20"
      >
        <BlurView
          intensity={75}
          tint={isDark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          className="bg-white/60 dark:bg-white/[0.10]"
        />
        {/* Inner specular highlight ring */}
        <View
          pointerEvents="none"
          style={{
            borderColor: isDark
              ? "rgba(255,255,255,0.28)"
              : "rgba(255,255,255,0.75)",
          }}
          className="absolute inset-[2px] rounded-full border"
        />
        {/* Press glow pulse layer */}
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0, 122, 255, 0.22)" },
            glowStyle,
          ]}
        />
        <X size={16} color={isDark ? "#FFFFFF" : "#111827"} strokeWidth={2.4} />
      </Animated.View>
    </Pressable>
  );
}

export function ChatHistoryDrawer(props: ChatHistoryDrawerProps) {
  if (!props.visible) return null;
  return <ChatHistoryDrawerBody {...props} />;
}

function ChatHistoryDrawerBody({
  sessions,
  activeSessionId,
  onClose,
  onSelectSession,
  onCreateNewChat,
  onDeleteSession,
}: ChatHistoryDrawerProps) {
  const isDark = useColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useSystemBarOverride({
    id: "chat-history-drawer",
    active: true,
    statusBarStyle: isDark ? "light" : "dark",
  });
  const { width: screenWidth } = useWindowDimensions();
  const drawerWidth = Math.min(Math.round(screenWidth * 0.82), 340);

  const [query, setQuery] = useState("");
  const translateX = useSharedValue(-drawerWidth);
  const contextX = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);
  const isClosing = useSharedValue(0);

  useEffect(() => {
    isClosing.set(0);
    translateX.set(-drawerWidth);
    backdropOpacity.set(0);
    backdropOpacity.set(withTiming(1, { duration: 200, easing: EASE_OUT }));
    translateX.set(
      withSpring(0, {
        duration: 300,
        dampingRatio: 0.9,
        overshootClamping: true,
      }),
    );
  }, [backdropOpacity, drawerWidth, isClosing, translateX]);

  const requestClose = useCallback(
    (afterClose?: () => void) => {
      if (isClosing.get() === 1) return;
      isClosing.set(1);

      backdropOpacity.set(withTiming(0, { duration: 170, easing: EASE_OUT }));
      translateX.set(
        withTiming(
          -drawerWidth,
          { duration: 200, easing: EASE_OUT },
          (finished) => {
            if (finished) {
              scheduleOnRN(onClose);
            }
          },
        ),
      );
      if (afterClose) {
        setTimeout(afterClose, 210);
      }
    },
    [backdropOpacity, drawerWidth, isClosing, onClose, translateX],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .failOffsetY([-12, 12])
        .onStart(() => {
          contextX.set(translateX.get());
        })
        .onUpdate((e) => {
          if (isClosing.get() === 1) return;
          const next = contextX.get() + e.translationX;
          const clamped =
            next > 0
              ? (next * 24) / (drawerWidth + Math.abs(next))
              : Math.max(-drawerWidth, next);
          translateX.set(clamped);
          backdropOpacity.set(
            Math.max(0, Math.min(1, 1 + Math.min(0, clamped) / drawerWidth)),
          );
        })
        .onEnd((e) => {
          if (isClosing.get() === 1) return;
          const shouldClose =
            translateX.get() < -drawerWidth * 0.25 || e.velocityX < -400;
          if (shouldClose) {
            isClosing.set(1);
            backdropOpacity.set(
              withTiming(0, { duration: 160, easing: EASE_OUT }),
            );
            translateX.set(
              withSpring(
                -drawerWidth,
                {
                  duration: 240,
                  dampingRatio: 1,
                  velocity: e.velocityX,
                  overshootClamping: true,
                },
                (finished) => {
                  if (finished) scheduleOnRN(onClose);
                },
              ),
            );
          } else {
            backdropOpacity.set(
              withTiming(1, { duration: 180, easing: EASE_OUT }),
            );
            translateX.set(
              withSpring(0, {
                duration: 280,
                dampingRatio: 0.86,
                velocity: e.velocityX,
              }),
            );
          }
        }),
    [backdropOpacity, contextX, drawerWidth, isClosing, onClose, translateX],
  );

  const drawerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  const groupedSessions = useMemo(() => {
    const clean = query.trim().toLowerCase();
    const filtered = sessions.filter((s) => {
      if (!clean) return true;
      const previewPlain = stripMarkdownForPreview(s.lastMessagePreview);
      return (
        s.title.toLowerCase().includes(clean) ||
        previewPlain.toLowerCase().includes(clean)
      );
    });

    const buckets: Record<DateGroupKey, AiChatSessionRecord[]> = {
      Today: [],
      Yesterday: [],
      "Previous 7 Days": [],
      Earlier: [],
    };
    for (const s of filtered) {
      buckets[classifySessionDate(s.sessionDate)].push(s);
    }

    const order: DateGroupKey[] = [
      "Today",
      "Yesterday",
      "Previous 7 Days",
      "Earlier",
    ];
    return order
      .map((label) => ({ label, items: buckets[label] }))
      .filter((g) => g.items.length > 0);
  }, [query, sessions]);

  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.82)";
  const borderColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.06)";
  const textPrimary = isDark ? "#FFFFFF" : "#111827";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const confirmDelete = (session: AiChatSessionRecord) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      "Delete Conversation",
      `Remove “${session.title}” and its uploaded attachments from this device?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDeleteSession(session.id),
        },
      ],
    );
  };

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => requestClose()}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1">
          {/* Dimmed Backdrop Overlay */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "rgba(0,0,0,0.45)", zIndex: 1 },
              backdropAnimatedStyle,
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => requestClose()}
              accessibilityRole="button"
              accessibilityLabel="Close chat history backdrop"
            />
          </Animated.View>

          {/* Left Slide-Over Liquid Glass Drawer */}
          <GestureDetector gesture={panGesture}>
            <Animated.View
              style={[
                {
                  width: drawerWidth,
                  zIndex: 2,
                  paddingTop: Math.max(insets.top, 16) + 8,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
                drawerAnimatedStyle,
              ]}
              className="h-full w-[82%] max-w-[340px] rounded-r-[32px] overflow-hidden border-r border-black/[0.08] dark:border-white/[0.12]"
            >
              <BlurView
                intensity={85}
                tint={isDark ? "dark" : "light"}
                style={StyleSheet.absoluteFill}
              />
              <View
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                className="bg-[#F6F6F6]/[0.90] dark:bg-[#161618]/[0.90]"
              />

              {/* Drawer Header with Dynamic Liquid Glass Ring Close Button */}
              <View className="flex-row items-center justify-between px-4 pb-3">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[20px] font-jakarta-bold tracking-[-0.3px]"
                >
                  Leo History
                </Text>
                <LiquidGlassRingCloseButton
                  isDark={isDark}
                  onPress={() => requestClose()}
                />
              </View>

              {/* + New Chat Pill & iOS Search Bar */}
              <View className="px-4 pb-3 gap-2.5">
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    requestClose(onCreateNewChat);
                  }}
                  style={{ borderCurve: "continuous" }}
                  className="h-11 rounded-full bg-[#007AFF] flex-row items-center justify-center gap-2 active:opacity-85"
                >
                  <Plus size={17} color="#FFFFFF" strokeWidth={2.5} />
                  <Text className="text-[14px] font-jakarta-bold text-white">
                    New Chat
                  </Text>
                </Pressable>

                <View
                  style={{
                    backgroundColor: cardBg,
                    borderColor,
                    borderWidth: 1,
                    borderCurve: "continuous",
                  }}
                  className="flex-row items-center gap-2 px-3.5 h-10 rounded-2xl"
                >
                  <Search size={15} color={textMuted} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search threads..."
                    placeholderTextColor={textMuted}
                    style={{ color: textPrimary }}
                    className="flex-1 text-[13px] font-jakarta"
                    returnKeyType="search"
                  />
                  {query.length > 0 && (
                    <Pressable onPress={() => setQuery("")} hitSlop={6}>
                      <X size={14} color={textMuted} />
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Grouped Session List */}
              <ScrollView
                className="flex-1 px-4"
                contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {groupedSessions.length === 0 ? (
                  <View className="py-10 items-center">
                    <Text
                      style={{ color: textMuted }}
                      className="text-[13px] font-jakarta text-center"
                    >
                      {query.trim()
                        ? "No matching conversations."
                        : "No saved conversations yet."}
                    </Text>
                  </View>
                ) : (
                  groupedSessions.map((group) => (
                    <View key={group.label} className="gap-1.5">
                      <Text
                        style={{ color: textMuted }}
                        className="text-[11px] font-jakarta-semibold uppercase tracking-[0.6px] px-1"
                      >
                        {group.label}
                      </Text>
                      <View
                        style={{
                          backgroundColor: cardBg,
                          borderColor,
                          borderWidth: 1,
                          borderCurve: "continuous",
                        }}
                        className="rounded-2xl overflow-hidden"
                      >
                        {group.items.map((session, idx) => {
                          const isActive = session.id === activeSessionId;
                          const previewText = stripMarkdownForPreview(
                            session.lastMessagePreview,
                          );
                          return (
                            <Pressable
                              key={session.id}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                requestClose(() => onSelectSession(session.id));
                              }}
                              onLongPress={() => confirmDelete(session)}
                              style={{
                                backgroundColor: isActive
                                  ? "rgba(0, 122, 255, 0.12)"
                                  : "transparent",
                                borderBottomWidth:
                                  idx < group.items.length - 1
                                    ? StyleSheet.hairlineWidth
                                    : 0,
                                borderBottomColor: borderColor,
                              }}
                              className="flex-row items-center gap-2.5 px-3.5 py-3 active:opacity-75"
                            >
                              <MessageSquare
                                size={15}
                                color={isActive ? "#007AFF" : textMuted}
                                strokeWidth={2}
                              />
                              <View className="flex-1 min-w-0">
                                <Text
                                  numberOfLines={1}
                                  style={{
                                    color: isActive ? "#007AFF" : textPrimary,
                                  }}
                                  className="text-[13.5px] font-jakarta-semibold"
                                >
                                  {session.title}
                                </Text>
                                <Text
                                  numberOfLines={1}
                                  style={{ color: textMuted }}
                                  className="text-[11.5px] font-jakarta mt-0.5"
                                >
                                  {previewText || session.sessionDate}
                                </Text>
                              </View>

                              <Pressable
                                onPress={(e) => {
                                  e.stopPropagation();
                                  confirmDelete(session);
                                }}
                                hitSlop={8}
                                accessibilityLabel={`Delete ${session.title}`}
                                className="p-1.5 rounded-full active:opacity-70"
                              >
                                <Trash2 size={14} color={textMuted} />
                              </Pressable>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>

              {Platform.OS === "ios" && (
                <Text
                  style={{ color: textMuted }}
                  className="text-[11px] font-jakarta text-center pt-1 px-4"
                >
                  Swipe left to close · Long-press thread to delete
                </Text>
              )}
            </Animated.View>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
