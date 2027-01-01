import { AlertTriangle, Trash2 } from "lucide-react-native";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  useResolvedColorScheme,
  useSystemBarOverride,
  useSystemBarSyncOnVisibility,
} from "@/components/navigation/system-bars-controller";
import { AppText as Text } from "@/components/ui/app-text";
import {
  hapticError,
  hapticSelection,
  hapticWarning,
} from "@/utils/haptics";

export interface ConfirmDeleteOptions {
  title: string;
  message: string;
  itemSummary?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructiveTone?: "danger" | "warning";
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

interface ConfirmDeleteContextValue {
  confirmDelete: (options: ConfirmDeleteOptions) => void;
}

const ConfirmDeleteContext = createContext<ConfirmDeleteContextValue | null>(
  null,
);

const EXIT_DURATION_MS = 140;
const AUTO_STACK_LABEL_THRESHOLD = 14;

export function ConfirmDeleteProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [activeRequest, setActiveRequest] =
    useState<ConfirmDeleteOptions | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const isBusyRef = useRef(false);
  const closingRef = useRef(false);
  const confirmActiveRef = useRef(false);
  const activeRequestRef = useRef<ConfirmDeleteOptions | null>(null);

  const colorScheme = useResolvedColorScheme();
  const isDark = colorScheme === "dark";
  const { width: windowWidth, height: windowHeight, fontScale } =
    useWindowDimensions();

  const backdropOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.94);
  const cardOpacity = useSharedValue(0);

  const isModalOpen = Platform.OS !== "ios" && modalVisible && Boolean(activeRequest);

  useSystemBarOverride({
    id: "confirm-delete-dialog",
    active: Platform.OS === "android" && isModalOpen,
    statusBarStyle: "light",
  });
  useSystemBarSyncOnVisibility(isModalOpen);

  useEffect(() => {
    activeRequestRef.current = activeRequest;
  }, [activeRequest]);

  useEffect(() => {
    confirmActiveRef.current = confirming;
  }, [confirming]);

  const finishClose = useCallback((notifyCancel: boolean) => {
    const req = activeRequestRef.current;
    activeRequestRef.current = null;
    isBusyRef.current = false;
    closingRef.current = false;
    confirmActiveRef.current = false;
    setConfirming(false);
    setInlineError(null);
    setModalVisible(false);
    setActiveRequest(null);
    if (notifyCancel) {
      req?.onCancel?.();
    }
  }, []);

  const animateClose = useCallback(
    (notifyCancel: boolean) => {
      if (closingRef.current) return;
      closingRef.current = true;
      backdropOpacity.set(
        withTiming(0, {
          duration: EXIT_DURATION_MS,
          easing: Easing.out(Easing.quad),
        }),
      );
      cardOpacity.set(
        withTiming(0, {
          duration: EXIT_DURATION_MS,
          easing: Easing.out(Easing.quad),
        }),
      );
      cardScale.set(
        withTiming(
          0.95,
          {
            duration: EXIT_DURATION_MS,
            easing: Easing.out(Easing.quad),
          },
          (finished) => {
            if (finished) {
              scheduleOnRN(finishClose, notifyCancel);
            }
          },
        ),
      );
    },
    [backdropOpacity, cardOpacity, cardScale, finishClose],
  );

  const handleCancel = useCallback(() => {
    if (confirmActiveRef.current || closingRef.current) return;
    hapticSelection();
    animateClose(true);
  }, [animateClose]);

  const handleConfirm = useCallback(async () => {
    const req = activeRequestRef.current;
    if (!req || confirmActiveRef.current || closingRef.current) return;

    confirmActiveRef.current = true;
    setConfirming(true);
    setInlineError(null);
    hapticWarning();

    try {
      await req.onConfirm();
      confirmActiveRef.current = false;
      setConfirming(false);
      animateClose(false);
    } catch (err) {
      hapticError();
      confirmActiveRef.current = false;
      setConfirming(false);
      setInlineError(
        err instanceof Error && err.message.trim()
          ? err.message
          : "Something went wrong. Please try again.",
      );
    }
  }, [animateClose]);

  const confirmDelete = useCallback(
    (options: ConfirmDeleteOptions) => {
      const confirmLabel = options.confirmLabel ?? "Delete";
      const cancelLabel = options.cancelLabel ?? "Cancel";

      if (Platform.OS === "ios") {
        hapticSelection();
        const iosMessage = options.itemSummary
          ? `${options.message}\n\n${options.itemSummary}`
          : options.message;

        Alert.alert(options.title, iosMessage, [
          {
            text: cancelLabel,
            style: "cancel",
            onPress: () => {
              options.onCancel?.();
            },
          },
          {
            text: confirmLabel,
            style: "destructive",
            onPress: () => {
              hapticWarning();
              void (async () => {
                try {
                  await options.onConfirm();
                } catch (err) {
                  hapticError();
                  Alert.alert(
                    "Could not delete",
                    err instanceof Error && err.message.trim()
                      ? err.message
                      : "Something went wrong. Please try again.",
                  );
                }
              })();
            },
          },
        ]);
        return;
      }

      // Single-flight guard: ignore duplicate triggers while open or exiting.
      if (isBusyRef.current) return;
      isBusyRef.current = true;
      closingRef.current = false;
      confirmActiveRef.current = false;
      activeRequestRef.current = options;

      hapticSelection();
      setConfirming(false);
      setInlineError(null);
      setActiveRequest(options);
      setModalVisible(true);

      backdropOpacity.set(0);
      cardOpacity.set(0);
      cardScale.set(0.94);

      backdropOpacity.set(
        withTiming(1, {
          duration: 180,
          easing: Easing.out(Easing.quad),
        }),
      );
      cardOpacity.set(
        withTiming(1, {
          duration: 160,
          easing: Easing.out(Easing.quad),
        }),
      );
      cardScale.set(
        withSpring(1, {
          damping: 26,
          stiffness: 360,
          mass: 0.9,
        }),
      );
    },
    [backdropOpacity, cardOpacity, cardScale],
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const value = useMemo<ConfirmDeleteContextValue>(
    () => ({ confirmDelete }),
    [confirmDelete],
  );

  const tone = activeRequest?.destructiveTone ?? "danger";
  const isWarning = tone === "warning";
  const confirmLabel = activeRequest?.confirmLabel ?? "Delete";
  const cancelLabel = activeRequest?.cancelLabel ?? "Cancel";
  const shouldStackButtons =
    fontScale > 1.25 ||
    windowWidth < 360 ||
    confirmLabel.length > AUTO_STACK_LABEL_THRESHOLD ||
    cancelLabel.length > AUTO_STACK_LABEL_THRESHOLD;

  const accentColor = isWarning ? "#FF9F0A" : isDark ? "#FF453A" : "#FF3B30";
  const badgeBg = isWarning
    ? isDark
      ? "rgba(255, 159, 10, 0.16)"
      : "rgba(255, 159, 10, 0.14)"
    : isDark
      ? "rgba(255, 69, 58, 0.16)"
      : "rgba(255, 59, 48, 0.10)";
  const scrimBg = isDark ? "rgba(0, 0, 0, 0.58)" : "rgba(0, 0, 0, 0.44)";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const cardBorder = isDark
    ? "rgba(255, 255, 255, 0.12)"
    : "rgba(0, 0, 0, 0.06)";
  const pillBg = isDark ? "#2C2C2E" : "#F2F2F7";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#EBEBF5B3" : "#3C3C43CC";
  const cancelRipple = isDark
    ? "rgba(255, 255, 255, 0.16)"
    : "rgba(0, 0, 0, 0.10)";
  const confirmRipple = "rgba(255, 255, 255, 0.24)";
  const bodyMaxHeight = Math.min(340, Math.max(180, Math.round(windowHeight * 0.48)));

  const IconComponent = isWarning ? AlertTriangle : Trash2;

  const cancelButton = (
    <Pressable
      onPress={handleCancel}
      disabled={confirming}
      accessibilityRole="button"
      accessibilityLabel={cancelLabel}
      android_ripple={{
        color: cancelRipple,
        borderless: false,
        foreground: true,
      }}
      style={({ pressed }) => [
        styles.buttonBase,
        shouldStackButtons ? styles.buttonStacked : styles.buttonFlex,
        {
          backgroundColor: pillBg,
          opacity: confirming
            ? 0.55
            : Platform.OS !== "android" && pressed
              ? 0.78
              : 1,
        },
      ]}
    >
      <Text
        numberOfLines={2}
        style={{ color: textPrimary, textAlign: "center" }}
        className="text-[15px] font-jakarta-semibold"
      >
        {cancelLabel}
      </Text>
    </Pressable>
  );

  const confirmButton = (
    <Pressable
      onPress={() => void handleConfirm()}
      disabled={confirming}
      accessibilityRole="button"
      accessibilityLabel={confirmLabel}
      android_ripple={{
        color: confirmRipple,
        borderless: false,
        foreground: true,
      }}
      style={({ pressed }) => [
        styles.buttonBase,
        shouldStackButtons ? styles.buttonStacked : styles.buttonFlex,
        {
          backgroundColor: accentColor,
          opacity: confirming
            ? 0.82
            : Platform.OS !== "android" && pressed
              ? 0.82
              : 1,
        },
      ]}
    >
      {confirming ? (
        <ActivityIndicator size="small" color={isWarning ? "#000000" : "#FFFFFF"} />
      ) : (
        <Text
          numberOfLines={2}
          style={{
            color: isWarning && isDark ? "#000000" : "#FFFFFF",
            textAlign: "center",
          }}
          className="text-[15px] font-jakarta-bold"
        >
          {confirmLabel}
        </Text>
      )}
    </Pressable>
  );

  return (
    <ConfirmDeleteContext.Provider value={value}>
      {children}

      {Platform.OS !== "ios" && (
        <Modal
          visible={isModalOpen}
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          animationType="none"
          onRequestClose={handleCancel}
        >
          <View style={styles.root}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: scrimBg },
                backdropStyle,
              ]}
            >
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={handleCancel}
                disabled={confirming}
                accessibilityLabel="Dismiss confirmation dialog"
              />
            </Animated.View>

            <Animated.View
              accessibilityRole="alert"
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: cardBorder,
                  boxShadow: isDark
                    ? "0 20px 48px rgba(0, 0, 0, 0.72)"
                    : "0 20px 48px rgba(15, 23, 42, 0.22)",
                },
                cardAnimatedStyle,
              ]}
            >
              <ScrollView
                style={{ maxHeight: bodyMaxHeight }}
                contentContainerStyle={styles.bodyContent}
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                <View style={[styles.iconBadge, { backgroundColor: badgeBg }]}>
                  <IconComponent size={22} color={accentColor} strokeWidth={2.2} />
                </View>

                <Text
                  style={{ color: textPrimary, textAlign: "center" }}
                  className="text-[19px] font-jakarta-bold leading-[25px] tracking-[-0.3px]"
                >
                  {activeRequest?.title ?? ""}
                </Text>

                {activeRequest?.itemSummary ? (
                  <View
                    style={[
                      styles.summaryPill,
                      { backgroundColor: pillBg, borderColor: cardBorder },
                    ]}
                  >
                    <Text
                      numberOfLines={2}
                      style={{ color: textPrimary, textAlign: "center" }}
                      className="text-[13px] font-jakarta-semibold"
                    >
                      {activeRequest.itemSummary}
                    </Text>
                  </View>
                ) : null}

                <Text
                  style={{ color: textSecondary, textAlign: "center" }}
                  className="text-[14px] font-jakarta-regular leading-[20px]"
                >
                  {activeRequest?.message ?? ""}
                </Text>

                {inlineError ? (
                  <Text
                    style={{ color: accentColor, textAlign: "center" }}
                    className="text-[13px] font-jakarta-medium leading-[18px] mt-1"
                  >
                    {inlineError}
                  </Text>
                ) : null}
              </ScrollView>

              <View
                style={
                  shouldStackButtons ? styles.actionsStacked : styles.actionsRow
                }
              >
                {shouldStackButtons ? (
                  <>
                    {confirmButton}
                    {cancelButton}
                  </>
                ) : (
                  <>
                    {cancelButton}
                    {confirmButton}
                  </>
                )}
              </View>
            </Animated.View>
          </View>
        </Modal>
      )}
    </ConfirmDeleteContext.Provider>
  );
}

export function useConfirmDelete(): ConfirmDeleteContextValue {
  const ctx = useContext(ConfirmDeleteContext);
  if (!ctx) {
    throw new Error(
      "useConfirmDelete must be used within a ConfirmDeleteProvider.",
    );
  }
  return ctx;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 28,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    gap: 18,
  },
  bodyContent: {
    alignItems: "center",
    gap: 10,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  summaryPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: "100%",
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  actionsStacked: {
    flexDirection: "column",
    gap: 10,
  },
  buttonBase: {
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonFlex: {
    flex: 1,
  },
  buttonStacked: {
    width: "100%",
  },
});
