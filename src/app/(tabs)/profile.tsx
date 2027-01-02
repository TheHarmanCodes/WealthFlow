import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  View,
  useColorScheme,
} from "react-native";
import { Image } from "expo-image";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useClerk, useUser } from "@clerk/expo";
import { useRouter } from "expo-router";
import {
  Bell,
  ChevronRight,
  Fingerprint,
  HelpCircle,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Palette,
  Pencil,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Type,
  User,
  Vibrate,
} from "lucide-react-native";
import { TabScreenWrapper } from "@/components/navigation/tab-screen-wrapper";
import { EditProfileModal } from "@/components/profile/edit-profile-modal";
import { FontPickerSheet } from "@/components/profile/font-picker-sheet";
import { NotificationPermissionSheet } from "@/components/profile/notification-permission-sheet";
import { PrivacyPolicyIcon } from "@/components/profile/profile-icons";
import { SecurityInfoSheet } from "@/components/profile/security-info-sheet";
import { ThemePickerSheet } from "@/components/profile/theme-picker-sheet";
import { AppText as Text } from "@/components/ui/app-text";
import { PillSwitch } from "@/components/ui/pill-switch";
import { getCurrencyByCode } from "@/constants/currencies";
import {
  BiometricCapabilities,
  getBiometricCapabilities,
  promptBiometricAuth,
} from "@/lib/biometrics";
import {
  PushPermissionState,
  getNotificationPermissionStatus,
  requestNotificationPermission,
} from "@/lib/notifications";
import {
  NotificationChannels,
  clearBiometricGraceWindow,
  usePreferences,
} from "@/lib/preferences";
import { useFinanceStore } from "@/lib/finance-store";
import {
  formatCompactMoney,
  formatMoney,
  isWholeAmount,
} from "@/utils/currency";

function maskEmailAddress(email: string): string {
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) return "•••@•••";
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);
  const visible = local.slice(0, 1);
  return `${visible}***${domain}`;
}


export default function ProfileScreen() {
  const isDark = useColorScheme() === "dark";
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();
  const { prefs, hydrated, update } = usePreferences();
  const {
    profileSettings,
    transactions,
    assets,
    displayCurrency,
    totalLiquidBalance,
    hapticsEnabled,
    setHapticsEnabled,
  } = useFinanceStore();

  const [bioCaps, setBioCaps] = useState<BiometricCapabilities>({
    hasHardware: false,
    isEnrolled: false,
    label: "Face ID / Biometrics",
    isFaceId: false,
  });
  const [bioBusy, setBioBusy] = useState(false);

  const [pushState, setPushState] = useState<{
    status: PushPermissionState;
    canAskAgain: boolean;
  }>({ status: "undetermined", canAskAgain: true });

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editInitialSection, setEditInitialSection] = useState<
    "profile" | "password"
  >("profile");
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [fontSheetOpen, setFontSheetOpen] = useState(false);
  const [notifSheetOpen, setNotifSheetOpen] = useState(false);
  const [securitySheetOpen, setSecuritySheetOpen] = useState(false);
  const [hapticsError, setHapticsError] = useState<string | null>(null);
  const [overviewRowWidth, setOverviewRowWidth] = useState(0);
  const overviewTileInnerWidth = overviewRowWidth > 0 ? Math.max(40, (overviewRowWidth - 24) / 3 - 24) : undefined;
  const autoPromptTriggeredRef = useRef(false);

  const refreshSystemStates = useCallback(async () => {
    const [caps, notif] = await Promise.all([
      getBiometricCapabilities(),
      getNotificationPermissionStatus(),
    ]);
    setBioCaps(caps);
    setPushState(notif);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [caps, notif] = await Promise.all([
        getBiometricCapabilities(),
        getNotificationPermissionStatus(),
      ]);
      if (!active) return;
      setBioCaps(caps);
      setPushState(notif);
    })();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        refreshSystemStates();
      }
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [refreshSystemStates]);

  // First-time creative push notification permission prompt
  useEffect(() => {
    if (!hydrated || autoPromptTriggeredRef.current) return;
    if (
      !prefs.hasSeenNotificationPrompt &&
      pushState.status === "undetermined"
    ) {
      const timer = setTimeout(() => {
        autoPromptTriggeredRef.current = true;
        setNotifSheetOpen(true);
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [hydrated, prefs.hasSeenNotificationPrompt, pushState.status]);

  const handleToggleBiometrics = async (nextValue: boolean) => {
    if (bioBusy) return;
    setBioBusy(true);
    try {
      const caps = await getBiometricCapabilities();
      setBioCaps(caps);

      if (caps.queryFailed) {
        Alert.alert(
          "Biometric Check Failed",
          "Unable to verify biometric hardware right now. Please try again.",
        );
        return;
      }

      if (nextValue) {
        if (!caps.hasHardware) {
          Alert.alert(
            "Biometrics Unavailable",
            "This device does not support biometric hardware authentication.",
          );
          return;
        }
        if (!caps.isEnrolled) {
          Alert.alert(
            `${caps.label} Not Set Up`,
            `Please enroll ${caps.label} in your device settings first to enable biometric login for WealthFlow.`,
            [
              { text: "Cancel", style: "cancel" },
              { text: "Open Settings", onPress: () => Linking.openSettings() },
            ],
          );
          return;
        }

        const auth = await promptBiometricAuth({
          promptMessage: "Unlock WealthFlow",
          promptSubtitle: `Verify ${caps.label} to protect WealthFlow`,
        });
        if (!auth.success) return;

        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
        await update({ biometricEnabled: true });
      } else {
        if (caps.hasHardware && caps.isEnrolled) {
          const auth = await promptBiometricAuth({
            promptMessage: "Unlock WealthFlow",
            promptSubtitle: `Confirm ${caps.label} to turn off app lock`,
          });
          if (!auth.success) return;
        }
        await update({ biometricEnabled: false });
      }
    } finally {
      setBioBusy(false);
    }
  };

  const handleRequestNotifications = async (): Promise<boolean> => {
    const result = await requestNotificationPermission();
    setPushState(result);
    await update({
      hasSeenNotificationPrompt: true,
      pushEnabled: result.status === "granted",
    });
    return result.status === "granted";
  };

  const handleDismissNotifSheet = async () => {
    setNotifSheetOpen(false);
    if (!prefs.hasSeenNotificationPrompt) {
      await update({ hasSeenNotificationPrompt: true });
    }
  };

  const handleToggleChannel = (
    key: keyof NotificationChannels,
    value: boolean,
  ) => {
    Haptics.selectionAsync().catch(() => {});
    update({
      notificationChannels: {
        ...prefs.notificationChannels,
        [key]: value,
      },
    });
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      clearBiometricGraceWindow();
      router.replace("/(auth)/sign-in");
    } catch (err) {
      console.error("Sign out error", err);
    }
  };

  const openEditProfile = (section: "profile" | "password" = "profile") => {
    Haptics.selectionAsync().catch(() => {});
    setEditInitialSection(section);
    setEditModalOpen(true);
  };

  const userEmail =
    user?.primaryEmailAddress?.emailAddress ?? "user@wealthflow.app";
  const userName = user?.fullName ?? user?.firstName ?? "WealthFlow Member";
  const usernameHandle = user?.username ? `@${user.username}` : userEmail;
  const avatarUrl = user?.hasImage ? user.imageUrl : null;
  const connectedCount = user?.verifiedExternalAccounts?.length ?? 0;

  const isPrivateVault = profileSettings.profileVisibility !== "shared";
  const maskedEmail = maskEmailAddress(userEmail);
  const displayedSubline = isPrivateVault ? maskedEmail : usernameHandle;

  const monthlyStats = useMemo(() => {
    const now = new Date();
    let spent = 0;
    let income = 0;
    let count = 0;
    for (const tx of transactions) {
      const d = new Date(tx.occurredAt);
      if (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth()
      ) {
        count += 1;
        if (tx.type === "expense") spent += tx.amount;
        else income += tx.amount;
      }
    }
    return {
      spent: Math.round(spent * 100) / 100,
      income: Math.round(income * 100) / 100,
      count,
    };
  }, [transactions]);

  const activeCurrency = getCurrencyByCode(prefs.currencyCode);

  const themeLabel =
    prefs.themeMode === "system"
      ? `System (${isDark ? "Dark" : "Light"})`
      : prefs.themeMode === "dark"
        ? "Dark"
        : "Light";

  const pushLabel =
    pushState.status === "granted"
      ? prefs.pushEnabled
        ? "On"
        : "Paused"
      : pushState.status === "denied"
        ? "Off"
        : "Allow";

  const iconTint = isDark ? "#FFFFFF" : "#000000";
  const BioIcon = bioCaps.isFaceId ? ScanFace : Fingerprint;
  const rowPressClass =
    Platform.OS === "ios"
      ? "active:bg-black/[0.04] dark:active:bg-white/[0.06]"
      : "";
  const rowRipple = useMemo(
    () => ({
      color: isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.12)",
      borderless: false,
      foreground: true,
    }),
    [isDark],
  );

  return (
    <TabScreenWrapper
      title="Profile"
      hideTitle
      onBackPress={() => router.navigate("/(tabs)")}
      menuItems={[
        {
          id: "edit-profile",
          label: "Edit Profile",
          icon: <Pencil size={15} color={iconTint} strokeWidth={2} />,
          onPress: () => openEditProfile("profile"),
        },
      ]}
    >
      {/* Clean Cardless Profile Hero matching reference */}
      <View className="items-center pt-9 pb-7">
        <Pressable
          onPress={() => openEditProfile("profile")}
          accessibilityRole="button"
          accessibilityLabel="Edit profile photo"
          className="mb-4 rounded-full overflow-hidden active:opacity-80"
        >
          <View className="w-[104px] h-[104px] rounded-full bg-[#0094FF]/12 items-center justify-center overflow-hidden">
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: 104, height: 104 }}
                contentFit="cover"
              />
            ) : (
              <User size={44} color="#0094FF" />
            )}
          </View>
        </Pressable>

        <Text
          numberOfLines={1}
          className="text-[28px] font-jakarta-bold text-black dark:text-white tracking-[-0.6px] text-center"
        >
          {userName}
        </Text>

        {profileSettings.showEmailHandle && (
          <Text
            numberOfLines={1}
            className="text-[15px] font-jakarta-regular text-[#8E8E93] mt-0.5 text-center"
          >
            {displayedSubline}
          </Text>
        )}

        {/* Privacy Lock Indicator & Member Badge */}
        <View className="flex-row items-center justify-center flex-wrap gap-2 mt-2.5">
          {isPrivateVault && (
            <View className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.06] dark:bg-white/[0.10]">
              <Lock size={11} color="#8E8E93" strokeWidth={2.3} />
              <Text className="text-[11px] font-jakarta-semibold text-[#6E6E73] dark:text-[#AEAEB2]">
                Private Vault
              </Text>
            </View>
          )}

          {profileSettings.showMemberBadge && (
            <View className="flex-row items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF]/12">
              <Sparkles size={11} color="#007AFF" strokeWidth={2.2} />
              <Text className="text-[11px] font-jakarta-semibold text-[#007AFF]">
                WealthFlow Member
                {!isPrivateVault && connectedCount > 0
                  ? ` · ${connectedCount} linked`
                  : ""}
              </Text>
            </View>
          )}
        </View>

        {/* Bio, Location & Monthly Goal (hidden in Private Vault or when Show Bio & Location is off) */}
        {!isPrivateVault &&
          profileSettings.showBioLocation &&
          (profileSettings.bio ||
            profileSettings.location ||
            profileSettings.monthlyGoal) && (
            <View className="items-center gap-1.5 mt-3 px-4">
              {profileSettings.bio ? (
                <Text className="text-[13px] font-jakarta-regular text-[#6E6E73] dark:text-[#AEAEB2] text-center leading-[18px]">
                  {profileSettings.bio}
                </Text>
              ) : null}
              {(profileSettings.location || profileSettings.monthlyGoal) && (
                <View className="flex-row items-center justify-center flex-wrap gap-3 mt-0.5">
                  {profileSettings.location ? (
                    <View className="flex-row items-center gap-1">
                      <MapPin size={12} color="#8E8E93" />
                      <Text className="text-[12px] font-jakarta-medium text-[#8E8E93]">
                        {profileSettings.location}
                      </Text>
                    </View>
                  ) : null}
                  {profileSettings.monthlyGoal ? (
                    <View className="flex-row items-center gap-1">
                      <Target size={12} color="#30D158" />
                      <Text className="text-[12px] font-jakarta-semibold text-[#30D158]">
                        Goal {profileSettings.monthlyGoal}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          )}

        <Pressable
          onPress={() => openEditProfile("profile")}
          accessibilityRole="button"
          accessibilityLabel="Edit"
          style={{ backgroundColor: "#0094ff" }}
          className="mt-4 px-7 h-[40px] rounded-full overflow-hidden items-center justify-center active:opacity-85"
        >
          <Text className="text-[15px] font-jakarta-bold text-white">Edit</Text>
        </Pressable>
      </View>

      {/* Activity & Spending Insights Card (gated by Show on Profile toggle & Private Vault masking) */}
      {profileSettings.showActivityInsights && (
        <View className="mb-5">
          <Text className="text-[13px] font-jakarta-semibold uppercase tracking-[0.5px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
            Activity &amp; Spending Insights
          </Text>

          <View className="rounded-[18px] border p-4 bg-white dark:bg-[#1C1C1E] border-[#F1F5F9] dark:border-white/[0.08] gap-3">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <View className="w-8 h-8 rounded-xl bg-[#007AFF]/12 items-center justify-center">
                  <TrendingUp size={16} color="#007AFF" />
                </View>
                <Text className="text-[15px] font-jakarta-bold text-black dark:text-white">
                  This Month Overview
                </Text>
              </View>
              {isPrivateVault && (
                <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                  <Lock size={10} color="#8E8E93" />
                  <Text className="text-[10px] font-jakarta-semibold text-[#8E8E93]">
                    Masked
                  </Text>
                </View>
              )}
            </View>

            <View
              onLayout={(e) => {
                const w = Math.round(e.nativeEvent.layout.width);
                if (w > 0 && Math.abs(w - overviewRowWidth) >= 2) {
                  setOverviewRowWidth(w);
                }
              }}
              className="flex-row gap-3"
            >
              <View className="flex-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3">
                <Text className="text-[11px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
                  Spent
                </Text>
                <Text
                  fit
                  tabularNums
                  fitContainerWidth={overviewTileInnerWidth}
                  className="text-[16px] font-jakarta-bold text-black dark:text-white mt-0.5"
                >
                  {isPrivateVault
                    ? "••••••"
                    : formatMoney(monthlyStats.spent, displayCurrency, {
                        decimals: isWholeAmount(monthlyStats.spent)
                          ? 0
                          : undefined,
                      })}
                </Text>
              </View>

              <View className="flex-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3">
                <Text className="text-[11px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
                  Accounts &amp; Logs
                </Text>
                <Text
                  fit
                  tabularNums
                  fitContainerWidth={overviewTileInnerWidth}
                  className="text-[16px] font-jakarta-bold text-black dark:text-white mt-0.5"
                >
                  {isPrivateVault
                    ? `${assets.length} cards`
                    : `${assets.length} cards · ${monthlyStats.count} tx`}
                </Text>
              </View>

              <View className="flex-1 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3">
                <Text className="text-[11px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
                  Net Balance
                </Text>
                <Text
                  fit
                  tabularNums
                  fitContainerWidth={overviewTileInnerWidth}
                  className="text-[16px] font-jakarta-bold text-[#30D158] mt-0.5"
                >
                  {isPrivateVault
                    ? "••••••"
                    : formatCompactMoney(totalLiquidBalance, displayCurrency)}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Account Details & Connected Providers */}
      <View className="mb-5">
        <Text className="text-[13px] font-jakarta-semibold uppercase tracking-[0.5px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
          Account & Identity
        </Text>

        <View className="rounded-[16px] border overflow-hidden bg-white dark:bg-[#1C1C1E] border-[#F1F5F9] dark:border-white/[0.08]">
          <Pressable
            onPress={() => openEditProfile("profile")}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-4 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <Mail size={18} color={iconTint} />
            </View>

            <View className="flex-1 pr-2">
              <Text className="text-[15px] font-jakarta-medium text-black dark:text-white">
                Emails & Personal Info
              </Text>
              <Text className="text-[11px] font-jakarta-regular text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                {isPrivateVault
                  ? `${maskedEmail} · ${user?.emailAddresses.length ?? 1} email`
                  : `${user?.emailAddresses.length ?? 1} email · ${
                      connectedCount > 0
                        ? `${connectedCount} connected account${connectedCount > 1 ? "s" : ""}`
                        : "Manage name, handle & photo"
                    }`}
              </Text>
            </View>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>

          <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

          <Pressable
            onPress={() => openEditProfile("profile")}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-4 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <Sparkles size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Profile Visibility
            </Text>

            <Text className="text-[13px] font-jakarta-medium text-[#6B7280] dark:text-[#9CA3AF] mr-1.5">
              {isPrivateVault ? "Private Vault" : "Shared Insights"}
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>
        </View>
      </View>

      {/* Security & Authentication */}
      <View className="mb-5">
        <Text className="text-[13px] font-jakarta-semibold uppercase tracking-[0.5px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
          Security & Authentication
        </Text>

        <View className="rounded-[16px] border overflow-hidden bg-white dark:bg-[#1C1C1E] border-[#F1F5F9] dark:border-white/[0.08]">
          {/* Biometric & Face ID Login */}
          <Pressable
            onPress={() => handleToggleBiometrics(!prefs.biometricEnabled)}
            disabled={bioBusy}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-4 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <BioIcon size={18} color={iconTint} />
            </View>

            <View className="flex-1 pr-2">
              <Text className="text-[15px] font-jakarta-medium text-black dark:text-white">
                Biometric & Face ID Login
              </Text>
              <Text className="text-[11px] font-jakarta-regular text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                {bioCaps.hasHardware
                  ? bioCaps.isEnrolled
                    ? `${bioCaps.label} ${prefs.biometricEnabled ? "protecting app" : "ready"}`
                    : `${bioCaps.label} not enrolled on device`
                  : "Hardware unavailable on this device"}
              </Text>
            </View>

            <PillSwitch
              value={prefs.biometricEnabled}
              onValueChange={handleToggleBiometrics}
              disabled={bioBusy}
              accessibilityLabel="Toggle biometric and Face ID login"
            />
          </Pressable>

          <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

          {/* Two-Factor Authentication */}
          <Pressable
            onPress={() => setSecuritySheetOpen(true)}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <ShieldCheck size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Two-Factor Authentication
            </Text>

            <Text
              className={`text-[13px] font-jakarta-medium mr-1.5 ${
                user?.twoFactorEnabled
                  ? "text-[#30D158]"
                  : "text-[#6B7280] dark:text-[#9CA3AF]"
              }`}
            >
              {user?.twoFactorEnabled ? "Active" : "Off"}
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>

          <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

          {/* Password & Sessions */}
          <Pressable
            onPress={() => openEditProfile("password")}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <KeyRound size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Password & Active Devices
            </Text>

            <Text className="text-[13px] font-jakarta-medium text-[#6B7280] dark:text-[#9CA3AF] mr-1.5">
              {user?.passwordEnabled ? "Set" : "Add"}
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>
        </View>
      </View>

      {/* Preferences */}
      <View className="mb-5">
        <Text className="text-[13px] font-jakarta-semibold uppercase tracking-[0.5px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
          Preferences
        </Text>

        <View className="rounded-[16px] border overflow-hidden bg-white dark:bg-[#1C1C1E] border-[#F1F5F9] dark:border-white/[0.08]">
          {/* Push Notifications */}
          <Pressable
            onPress={() => setNotifSheetOpen(true)}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <Bell size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Push Notifications
            </Text>

            <Text
              className={`text-[13px] font-jakarta-regular mr-1.5 ${
                pushState.status === "granted" && prefs.pushEnabled
                  ? "text-[#007AFF] font-jakarta-medium"
                  : "text-[#6B7280] dark:text-[#9CA3AF]"
              }`}
            >
              {pushLabel}
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>

          <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

          {/* Appearance & Theme */}
          <Pressable
            onPress={() => setThemeSheetOpen(true)}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <Palette size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Appearance & Theme
            </Text>

            <Text className="text-[13px] font-jakarta-regular text-[#6B7280] dark:text-[#9CA3AF] mr-1.5">
              {themeLabel}
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>

          {Platform.OS === "android" && (
            <>
              <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

              {/* Android-Only App Font */}
              <Pressable
                onPress={() => setFontSheetOpen(true)}
                android_ripple={rowRipple}
                className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
              >
                <View className="w-7 items-center mr-2.5">
                  <Type size={18} color={iconTint} />
                </View>

                <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
                  App Font
                </Text>

                <Text className="text-[13px] font-jakarta-regular text-[#6B7280] dark:text-[#9CA3AF] mr-1.5">
                  {prefs.androidFont === "system" ? "System Default" : "Inter"}
                </Text>

                <ChevronRight size={16} color="#8E8E93" />
              </Pressable>
            </>
          )}

          <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

          {/* Vibration / Haptic Feedback */}
          <Pressable
            onPress={() => {
              setHapticsError(null);
              void setHapticsEnabled(!hapticsEnabled).then((res) => {
                if (!res.ok) {
                  setHapticsError(res.error ?? "Failed to update vibration.");
                }
              });
            }}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-4 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <Vibrate size={18} color={iconTint} />
            </View>

            <View className="flex-1 pr-2">
              <Text className="text-[15px] font-jakarta-medium text-black dark:text-white">
                Vibration
              </Text>
              <Text
                className={`text-[11px] font-jakarta-regular mt-0.5 ${
                  hapticsError
                    ? "text-[#FF453A]"
                    : "text-[#6B7280] dark:text-[#9CA3AF]"
                }`}
              >
                {hapticsError ?? "Haptic feedback on taps and actions"}
              </Text>
            </View>

            <PillSwitch
              value={hapticsEnabled}
              onValueChange={(nextValue) => {
                setHapticsError(null);
                void setHapticsEnabled(nextValue).then((res) => {
                  if (!res.ok) {
                    setHapticsError(res.error ?? "Failed to update vibration.");
                  }
                });
              }}
              accessibilityLabel="Toggle vibration and haptic feedback"
            />
          </Pressable>
        </View>
      </View>

      {/* Support & Legal */}
      <View className="mb-5">
        <Text className="text-[13px] font-jakarta-semibold uppercase tracking-[0.5px] text-[#6B7280] dark:text-[#9CA3AF] mb-2 pl-1">
          Support & Legal
        </Text>

        <View className="rounded-[16px] border overflow-hidden bg-white dark:bg-[#1C1C1E] border-[#F1F5F9] dark:border-white/[0.08]">
          <Pressable
            onPress={() => router.push("/help")}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <HelpCircle size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Help Center & FAQs
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>

          <View className="h-[1px] ml-[52px] bg-[#F3F4F6] dark:bg-white/[0.06]" />

          <Pressable
            onPress={() => router.push("/legal")}
            android_ripple={rowRipple}
            className={`flex-row items-center px-3.5 py-5 ${rowPressClass}`}
          >
            <View className="w-7 items-center mr-2.5">
              <PrivacyPolicyIcon size={18} color={iconTint} />
            </View>

            <Text className="flex-1 text-[15px] font-jakarta-medium text-black dark:text-white">
              Privacy Policy & Terms
            </Text>

            <ChevronRight size={16} color="#8E8E93" />
          </Pressable>
        </View>
      </View>

      {/* Sign Out Button */}
      <Pressable
        onPress={handleSignOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        android_ripple={{ color: "rgba(255, 69, 58, 0.22)" }}
        className="flex-row items-center justify-center gap-2 py-5 rounded-[16px] overflow-hidden bg-[#FF453A]/10 mt-2 mb-4 active:opacity-75"
      >
        <LogOut size={18} color="#FF453A" />
        <Text className="text-[#FF453A] text-[15px] font-jakarta-bold">
          Sign Out
        </Text>
      </Pressable>

      {/* Over-Screen Edit Profile Activity */}
      <EditProfileModal
        visible={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        initialSection={editInitialSection}
      />

      {/* Interactive Sheets */}
      <ThemePickerSheet
        visible={themeSheetOpen}
        selectedMode={prefs.themeMode}
        onSelect={(themeMode) => update({ themeMode })}
        onClose={() => setThemeSheetOpen(false)}
      />

      {Platform.OS === "android" && (
        <FontPickerSheet
          visible={fontSheetOpen}
          selectedFont={prefs.androidFont}
          onSelect={(androidFont) => update({ androidFont })}
          onClose={() => setFontSheetOpen(false)}
        />
      )}

      <NotificationPermissionSheet
        visible={notifSheetOpen}
        isFirstTimePrompt={!prefs.hasSeenNotificationPrompt}
        permissionState={pushState.status}
        canAskAgain={pushState.canAskAgain}
        currencyCode={displayCurrency}
        currencySymbol={activeCurrency.symbol}
        channels={prefs.notificationChannels}
        pushEnabled={prefs.pushEnabled}
        onToggleChannel={handleToggleChannel}
        onRequestPermission={handleRequestNotifications}
        onDisableInApp={() => update({ pushEnabled: false })}
        onDismiss={handleDismissNotifSheet}
      />

      <SecurityInfoSheet
        visible={securitySheetOpen}
        onClose={() => setSecuritySheetOpen(false)}
      />
    </TabScreenWrapper>
  );
}
