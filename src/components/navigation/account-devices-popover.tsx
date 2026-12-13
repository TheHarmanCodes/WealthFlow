import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useClerk, useSession, useUser } from "@clerk/expo";
import { LiquidGlassSurface } from "./liquid-glass-circle-button";
import { useRouter } from "expo-router";
import {
  ChevronRight,
  Globe,
  Laptop,
  LogOut,
  Settings,
  Smartphone,
  User as UserIcon,
} from "lucide-react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { clearBiometricGraceWindow } from "@/lib/preferences";

interface SessionItem {
  id: string;
  status: string;
  lastActiveAt: Date;
  latestActivity?: {
    browserName?: string;
    browserVersion?: string;
    deviceType?: string;
    ipAddress?: string;
    city?: string;
    country?: string;
    isMobile?: boolean;
  };
}

export interface AccountDevicesPopoverProps {
  visible: boolean;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  topOffset: number;
  onClose: () => void;
}

function formatRelativeTime(date: Date): string {
  const diffMs = Math.max(0, Date.now() - new Date(date).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Active now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function AccountDevicesPopover({
  visible,
  blurTarget,
  topOffset,
  onClose,
}: AccountDevicesPopoverProps) {
  if (!visible) return null;

  return (
    <AccountDevicesPopoverBody
      blurTarget={blurTarget}
      topOffset={topOffset}
      onClose={onClose}
    />
  );
}

function AccountDevicesPopoverBody({
  blurTarget,
  topOffset,
  onClose,
}: Omit<AccountDevicesPopoverProps, "visible">) {
  const isDark = useColorScheme() === "dark";
  const router = useRouter();
  const { user } = useUser();
  const { session: currentSession } = useSession();
  const { signOut } = useClerk();

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const isClosing = useRef(false);
  const pendingAfterCloseRef = useRef<(() => void) | undefined>(undefined);
  const scale = useSharedValue(0.88);
  const opacity = useSharedValue(0);

  useEffect(() => {
    isClosing.current = false;
    scale.set(0.88);
    opacity.set(0);
    scale.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) }),
    );
    opacity.set(
      withTiming(1, { duration: 150, easing: Easing.out(Easing.quad) }),
    );
  }, [opacity, scale]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user) {
        if (active) setLoadingSessions(false);
        return;
      }
      try {
        const list = await user.getSessions();
        if (!active) return;
        const sorted = [...list].sort((a, b) => {
          if (a.id === currentSession?.id) return -1;
          if (b.id === currentSession?.id) return 1;
          return (
            new Date(b.lastActiveAt).getTime() -
            new Date(a.lastActiveAt).getTime()
          );
        });
        setSessions(sorted as SessionItem[]);
        setSessionsError(null);
      } catch {
        if (active) {
          setSessionsError("Unable to load active devices right now.");
        }
      } finally {
        if (active) setLoadingSessions(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user, currentSession?.id]);

  const finishClose = useCallback(() => {
    const afterClose = pendingAfterCloseRef.current;
    pendingAfterCloseRef.current = undefined;
    isClosing.current = false;
    onClose();
    afterClose?.();
  }, [onClose]);

  const closePopover = useCallback(
    (onAfterClose?: () => void) => {
      if (isClosing.current) return;
      isClosing.current = true;
      pendingAfterCloseRef.current = onAfterClose;

      opacity.set(
        withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
      );
      scale.set(
        withTiming(
          0.88,
          { duration: 150, easing: Easing.in(Easing.cubic) },
          (finished) => {
            if (finished) runOnJS(finishClose)();
          },
        ),
      );
    },
    [finishClose, opacity, scale],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closePopover();
      return true;
    });
    return () => sub.remove();
  }, [closePopover]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  const handleManageAccount = () => {
    closePopover(() => {
      router.navigate("/(tabs)/profile");
    });
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      clearBiometricGraceWindow();
      onClose();
      router.replace("/(auth)/sign-in");
    } catch (err) {
      console.error("Sign out error:", err);
      setSigningOut(false);
    }
  };

  const displayName =
    user?.fullName ?? user?.firstName ?? "WealthFlow Member";
  const subLabel = user?.username
    ? `@${user.username}`
    : (user?.primaryEmailAddress?.emailAddress ?? "");
  const avatarUrl = user?.hasImage ? user.imageUrl : null;

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.5)";
  const borderCol = isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.08)";
  const dividerCol = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.07)";
  const rowBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { zIndex: 1100 }]}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => closePopover()}
      >
        <Animated.View
          style={[styles.cardWrap, { top: topOffset }, animStyle]}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="rounded-[24px]"
          >
            {/* Clipped Liquid Glass surface */}
            <View className="rounded-[24px] overflow-hidden p-4">
              <LiquidGlassSurface
                blurTarget={blurTarget}
                tintAlphaLight={0.76}
                tintAlphaDark={0.72}
              />

              {/* Account Identity Header */}
              <View style={styles.identityRow}>
                <View
                  style={[
                    styles.avatar,
                    {
                      backgroundColor: isDark
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(0,122,255,0.1)",
                    },
                  ]}
                >
                  {avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      style={styles.avatarImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <UserIcon size={20} color="#007AFF" />
                  )}
                </View>

                <View style={styles.identityMeta}>
                  <Text
                    numberOfLines={1}
                    style={[styles.identityName, { color: textPrimary }]}
                  >
                    {displayName}
                  </Text>
                  {!!subLabel && (
                    <Text
                      numberOfLines={1}
                      style={[styles.identitySub, { color: textMuted }]}
                    >
                      {subLabel}
                    </Text>
                  )}
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: dividerCol }]} />

              {/* Devices & IPs Section */}
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: textMuted }]}>
                  SIGNED-IN DEVICES & IPs
                </Text>
                {!loadingSessions && (
                  <Text style={[styles.countBadge, { color: textMuted }]}>
                    {sessions.length}
                  </Text>
                )}
              </View>

              {loadingSessions ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator size="small" color="#007AFF" />
                  <Text style={[styles.loadingText, { color: textMuted }]}>
                    Fetching active sessions...
                  </Text>
                </View>
              ) : sessionsError ? (
                <View style={[styles.deviceCard, { backgroundColor: rowBg }]}>
                  <Text style={[styles.errorText, { color: textMuted }]}>
                    {sessionsError}
                  </Text>
                </View>
              ) : sessions.length === 0 ? (
                <View style={[styles.deviceCard, { backgroundColor: rowBg }]}>
                  <Text style={[styles.errorText, { color: textMuted }]}>
                    No active device sessions found.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  style={styles.devicesScroll}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled
                >
                  <View style={styles.devicesList}>
                    {sessions.map((item) => {
                      const act = item.latestActivity;
                      const isCurrent = item.id === currentSession?.id;
                      const DeviceIcon = act?.isMobile ? Smartphone : Laptop;
                      const deviceLabel =
                        [
                          act?.deviceType ||
                            (act?.isMobile ? "Mobile Device" : "Desktop"),
                          act?.browserName,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Active Session";
                      const location = [act?.city, act?.country]
                        .filter(Boolean)
                        .join(", ");
                      const ipText = act?.ipAddress ?? "IP hidden";

                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.deviceCard,
                            { backgroundColor: rowBg },
                          ]}
                        >
                          <View
                            style={[
                              styles.deviceIconWrap,
                              {
                                backgroundColor: isCurrent
                                  ? "rgba(48, 209, 88, 0.16)"
                                  : "rgba(0, 122, 255, 0.12)",
                              },
                            ]}
                          >
                            <DeviceIcon
                              size={16}
                              color={isCurrent ? "#30D158" : "#007AFF"}
                            />
                          </View>

                          <View style={styles.deviceMeta}>
                            <View style={styles.deviceTitleRow}>
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.deviceTitle,
                                  { color: textPrimary },
                                ]}
                              >
                                {deviceLabel}
                              </Text>
                              {isCurrent && (
                                <View style={styles.currentBadge}>
                                  <Text style={styles.currentBadgeText}>
                                    This device
                                  </Text>
                                </View>
                              )}
                            </View>

                            <View style={styles.ipRow}>
                              <Globe size={11} color={textMuted} />
                              <Text
                                numberOfLines={1}
                                style={[styles.ipText, { color: textMuted }]}
                              >
                                {ipText}
                                {location ? ` · ${location}` : ""}
                              </Text>
                            </View>

                            <Text
                              style={[styles.timeText, { color: textMuted }]}
                            >
                              {formatRelativeTime(item.lastActiveAt)}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
              )}

              <View style={[styles.divider, { backgroundColor: dividerCol }]} />

              {/* Footer Actions */}
              <View style={styles.actionsWrap}>
                <Pressable
                  onPress={handleManageAccount}
                  accessibilityRole="button"
                  accessibilityLabel="Manage Account"
                  style={[styles.actionBtn, { backgroundColor: rowBg }]}
                >
                  <Settings size={16} color="#007AFF" />
                  <Text
                    style={[styles.manageText, { color: textPrimary }]}
                  >
                    Manage Account
                  </Text>
                  <ChevronRight size={16} color={textMuted} />
                </Pressable>

                <Pressable
                  onPress={handleSignOut}
                  disabled={signingOut}
                  accessibilityRole="button"
                  accessibilityLabel="Sign Out"
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: "rgba(255, 69, 58, 0.14)",
                      justifyContent: "center",
                    },
                  ]}
                >
                  <LogOut size={16} color="#FF453A" />
                  <Text style={styles.signOutText}>
                    {signingOut ? "Signing Out..." : "Sign Out"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Hairline Liquid Glass border */}
            <View
              pointerEvents="none"
              style={{ borderColor: borderCol }}
              className="absolute inset-0 rounded-[24px] border"
            />
          </Pressable>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    position: "absolute",
    left: 20,
    right: 20,
    maxWidth: 350,
    borderRadius: 24,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  identityMeta: {
    flex: 1,
    minWidth: 0,
  },
  identityName: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.3,
  },
  identitySub: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Medium",
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: 0.6,
  },
  countBadge: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Medium",
  },
  devicesScroll: {
    maxHeight: 210,
  },
  devicesList: {
    gap: 8,
  },
  deviceCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 10,
    borderRadius: 14,
  },
  deviceIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  deviceMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  deviceTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deviceTitle: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-SemiBold",
    flexShrink: 1,
  },
  currentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "rgba(48, 209, 88, 0.16)",
  },
  currentBadgeText: {
    color: "#30D158",
    fontSize: 10,
    fontFamily: "PlusJakartaSans-Bold",
  },
  ipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ipText: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-Medium",
    flex: 1,
  },
  timeText: {
    fontSize: 10,
    fontFamily: "PlusJakartaSans-Regular",
  },
  errorText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    textAlign: "center",
    flex: 1,
    paddingVertical: 6,
  },
  actionsWrap: {
    gap: 8,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  manageText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  signOutText: {
    color: "#FF453A",
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Bold",
  },
});
