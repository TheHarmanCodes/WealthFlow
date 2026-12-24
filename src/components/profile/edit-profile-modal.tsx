import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { AppTextInput as TextInput } from "@/components/ui/app-text-input";
import { Image } from "expo-image";
import { HapticsController as Haptics } from "@/utils/haptics";
import * as ImagePicker from "expo-image-picker";
import { useSession, useUser } from "@clerk/expo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useSystemBarOverride,
  useSystemBarSyncOnVisibility,
} from "@/components/navigation/system-bars-controller";
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  KeyRound,
  Laptop,
  Lock,
  Mail,
  MailCheck,
  Plus,
  Shield,
  Smartphone,
  User as UserIcon,
  X,
} from "lucide-react-native";
import Animated, {
  Easing,
  FadeInDown,
  FadeOutUp,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { PillSwitch } from "@/components/ui/pill-switch";
import { ToastAlert } from "@/components/ui/toast-alert";
import { getClerkErrorMessage } from "@/lib/clerk-error";
import { useFinanceStore } from "@/lib/finance-store";

interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
  initialSection?: "profile" | "password";
}

interface SessionPreview {
  id: string;
  lastActiveAt: Date;
  latestActivity?: {
    deviceType?: string;
    browserName?: string;
    ipAddress?: string;
    city?: string;
    country?: string;
    isMobile?: boolean;
  };
}

// Clerk WealthFlow instance auth_username rules
const USERNAME_MIN = 3;
const USERNAME_MAX = 64;
const USERNAME_ALLOWED_REGEX = /^[a-zA-Z0-9_-]+$/;
const USERNAME_NUMERIC_ONLY_REGEX = /^\d+$/;
// Clerk WealthFlow instance auth_password rules
const PASSWORD_MIN = 8;

function validateUsernameFormat(
  raw: string,
): { valid: true } | { valid: false; message: string } {
  const value = raw.trim();
  if (!value) {
    return { valid: false, message: "Username is required." };
  }
  if (value.length < USERNAME_MIN) {
    return {
      valid: false,
      message: `Username must be at least ${USERNAME_MIN} characters.`,
    };
  }
  if (value.length > USERNAME_MAX) {
    return {
      valid: false,
      message: `Username cannot exceed ${USERNAME_MAX} characters.`,
    };
  }
  if (!USERNAME_ALLOWED_REGEX.test(value)) {
    return {
      valid: false,
      message:
        "Only letters, numbers, hyphens (-), and underscores (_) allowed.",
    };
  }
  if (USERNAME_NUMERIC_ONLY_REGEX.test(value)) {
    return {
      valid: false,
      message: "Username cannot contain only numbers.",
    };
  }
  return { valid: true };
}

function isUsernameUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as {
    code?: string;
    message?: string;
    longMessage?: string;
    errors?: {
      code?: string;
      message?: string;
      longMessage?: string;
      meta?: { paramName?: string };
    }[];
  };
  const firstErr = e.errors?.[0];
  const code = e.code ?? firstErr?.code ?? "";
  const param = firstErr?.meta?.paramName ?? "";
  const msg = (
    firstErr?.longMessage ??
    firstErr?.message ??
    e.longMessage ??
    e.message ??
    ""
  ).toLowerCase();

  return (
    code === "form_identifier_exists" ||
    code === "form_identifier_exists__username" ||
    code === "username_exists_code" ||
    (param === "username" &&
      (msg.includes("taken") ||
        msg.includes("exists") ||
        msg.includes("unavailable") ||
        msg.includes("not available"))) ||
    msg.includes("username is taken") ||
    msg.includes("that username is taken")
  );
}

function isReverificationError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as {
    status?: number;
    code?: string;
    errors?: { code?: string }[];
  };
  const code = e.code ?? e.errors?.[0]?.code ?? "";
  return (
    code === "session_reverification_required" ||
    code.includes("reverification") ||
    e.status === 403
  );
}

export function EditProfileModal({
  visible,
  onClose,
  initialSection = "profile",
}: EditProfileModalProps) {
  const isDark = useColorScheme() === "dark";
  const { user, isLoaded } = useUser();
  const { hydrated, loadError, retryHydration, profileSettings } =
    useFinanceStore();
  useSystemBarSyncOnVisibility(visible);
  useSystemBarOverride({
    id: "edit-profile-error-backdrop",
    active: visible && Boolean(loadError && !hydrated),
    statusBarStyle: "light",
  });

  if (!visible) return null;

  if (loadError && !hydrated) {
    return (
      <Modal
        visible
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: isDark ? "rgba(0,0,0,0.78)" : "rgba(0,0,0,0.45)",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 360,
              backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
              borderColor: isDark
                ? "rgba(255,255,255,0.10)"
                : "rgba(0,0,0,0.08)",
              borderWidth: 1,
            }}
            className="rounded-3xl p-5 gap-4"
          >
            <View className="flex-row items-center gap-3">
              <View className="w-10 h-10 rounded-full bg-[#FF3B30]/15 items-center justify-center">
                <AlertCircle size={20} color="#FF3B30" />
              </View>
              <View className="flex-1">
                <Text
                  style={{ color: isDark ? "#FFFFFF" : "#000000" }}
                  className="text-[16px] font-jakarta-bold"
                >
                  Couldn&apos;t Load Profile Settings
                </Text>
                <Text
                  style={{ color: isDark ? "#98989D" : "#6B7280" }}
                  className="text-[13px] font-jakarta mt-0.5 leading-[18px]"
                >
                  {loadError}
                </Text>
              </View>
            </View>

            <View className="flex-row gap-2.5 pt-1">
              <Pressable
                onPress={onClose}
                style={{
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.08)"
                    : "#F2F2F7",
                }}
                className="flex-1 h-11 rounded-xl items-center justify-center active:opacity-75"
              >
                <Text
                  style={{ color: isDark ? "#FFFFFF" : "#000000" }}
                  className="text-[14px] font-jakarta-semibold"
                >
                  Close
                </Text>
              </Pressable>
              <Pressable
                onPress={retryHydration}
                className="flex-1 h-11 rounded-xl bg-[#007AFF] items-center justify-center active:opacity-80"
              >
                <Text className="text-[14px] font-jakarta-bold text-white">
                  Retry
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  const isReady =
    isLoaded &&
    Boolean(user?.id) &&
    hydrated &&
    profileSettings.userId === user?.id;

  if (!isReady) {
    return (
      <Modal
        visible
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: isDark ? "rgba(0,0,0,0.75)" : "rgba(255,255,255,0.85)",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <ActivityIndicator size="large" color="#007AFF" />
          <Text
            style={{ color: isDark ? "#98989D" : "#6B7280" }}
            className="text-[14px] font-jakarta-medium"
          >
            Loading profile settings...
          </Text>
        </View>
      </Modal>
    );
  }

  return (
    <EditProfileBody
      key={user!.id}
      onClose={onClose}
      initialSection={initialSection}
    />
  );
}

function EditProfileBody({
  onClose,
  initialSection,
}: Omit<EditProfileModalProps, "visible">) {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const { user } = useUser();
  const { session } = useSession();
  const { profileSettings, updateProfileSettings } = useFinanceStore();

  // Slide-up over-screen animation
  const translateY = useSharedValue(760);
  const opacity = useSharedValue(0);
  const isClosing = useSharedValue(0);

  useEffect(() => {
    isClosing.set(0);
    translateY.set(760);
    opacity.set(0);
    translateY.set(
      withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) }),
    );
    opacity.set(
      withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
    );
  }, [isClosing, opacity, translateY]);

  const requestClose = useCallback(() => {
    if (isClosing.get() === 1) return;
    isClosing.set(1);
    opacity.set(
      withTiming(0, { duration: 180, easing: Easing.in(Easing.quad) }),
    );
    translateY.set(
      withTiming(
        760,
        { duration: 240, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(onClose)();
        },
      ),
    );
  }, [isClosing, onClose, opacity, translateY]);

  const modalAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  // ── Core Profile Fields ────────────────────────────────────────────────────
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [usernameTakenError, setUsernameTakenError] = useState<string | null>(
    null,
  );
  const [bio, setBio] = useState(profileSettings.bio);
  const [location, setLocation] = useState(profileSettings.location);
  const [monthlyGoal, setMonthlyGoal] = useState(profileSettings.monthlyGoal);
  const [visibility, setVisibility] = useState<"private" | "shared">(
    profileSettings.profileVisibility,
  );
  const [showEmailHandle, setShowEmailHandle] = useState(
    profileSettings.showEmailHandle,
  );
  const [showBioLocation, setShowBioLocation] = useState(
    profileSettings.showBioLocation,
  );
  const [showMemberBadge, setShowMemberBadge] = useState(
    profileSettings.showMemberBadge,
  );
  const [showActivityInsights, setShowActivityInsights] = useState(
    profileSettings.showActivityInsights,
  );
  const [maskBalancesOnLaunch, setMaskBalancesOnLaunch] = useState(
    profileSettings.maskBalancesOnLaunch,
  );

  // ── Photo Upload State ─────────────────────────────────────────────────────
  const [photoBusy, setPhotoBusy] = useState(false);

  // ── Password Update State ──────────────────────────────────────────────────
  const [passwordExpanded, setPasswordExpanded] = useState(
    initialSection === "password",
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Reverification inline state for password update / email add
  const [reverifyMethod, setReverifyMethod] = useState<
    "email_code" | "password" | null
  >(null);
  const [reverifyCode, setReverifyCode] = useState("");
  const [pendingSensitiveAction, setPendingSensitiveAction] = useState<
    "password" | "email" | null
  >(null);

  // ── Add Email State ────────────────────────────────────────────────────────
  const [addEmailOpen, setAddEmailOpen] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [pendingEmailId, setPendingEmailId] = useState<string | null>(null);
  const [emailVerifyCode, setEmailVerifyCode] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  // ── Active Sessions Preview ────────────────────────────────────────────────
  const [sessions, setSessions] = useState<SessionPreview[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  // ── Global Save / Feedback State ───────────────────────────────────────────
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user) {
        if (active) setSessionsLoading(false);
        return;
      }
      try {
        const list = await user.getSessions();
        if (!active) return;
        setSessions(list as SessionPreview[]);
      } catch {
        // Non-blocking
      } finally {
        if (active) setSessionsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  // Live username validation
  const usernameFormatCheck = useMemo(
    () => validateUsernameFormat(username),
    [username],
  );
  const usernameChanged =
    username.trim().toLowerCase() !== (user?.username ?? "").toLowerCase();
  const displayedUsernameError =
    usernameTakenError ??
    (!usernameFormatCheck.valid ? usernameFormatCheck.message : null);

  const firstNameError = !firstName.trim() ? "First name is required." : null;
  const lastNameError = !lastName.trim() ? "Last name is required." : null;
  const canSaveProfile =
    !saving &&
    !firstNameError &&
    !lastNameError &&
    usernameFormatCheck.valid &&
    !usernameTakenError;

  const showSuccessToast = (message: string) => {
    setToastMsg(message);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {},
    );
    setTimeout(() => setToastMsg(null), 2600);
  };

  // ── Photo Actions ──────────────────────────────────────────────────────────
  const uploadAssetToClerk = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!user || !asset.base64) {
      Alert.alert("Photo Error", "Could not read selected image data.");
      return;
    }
    setPhotoBusy(true);
    try {
      const mime = asset.mimeType ?? "image/jpeg";
      await user.setProfileImage({
        file: `data:${mime};base64,${asset.base64}`,
      });
      await user.reload();
      showSuccessToast("Profile photo updated");
    } catch (err) {
      Alert.alert("Upload Failed", getClerkErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handlePickLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permission Required",
        "Allow photo library access to update your profile picture.",
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      await uploadAssetToClerk(res.assets[0]);
    }
  };

  const handleTakePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Camera Permission",
        "Allow camera access to take a new profile photo.",
      );
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      await uploadAssetToClerk(res.assets[0]);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user) return;
    setPhotoBusy(true);
    try {
      await user.setProfileImage({ file: null });
      await user.reload();
      showSuccessToast("Profile photo removed");
    } catch (err) {
      Alert.alert("Error", getClerkErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleAvatarPress = () => {
    if (photoBusy) return;
    const buttons: {
      text: string;
      style?: "cancel" | "destructive" | "default";
      onPress?: () => void;
    }[] = [
      { text: "Choose from Library", onPress: () => void handlePickLibrary() },
      { text: "Take Photo", onPress: () => void handleTakePhoto() },
    ];
    if (user?.hasImage) {
      buttons.push({
        text: "Remove Photo",
        style: "destructive",
        onPress: () => void handleRemovePhoto(),
      });
    }
    buttons.push({ text: "Cancel", style: "cancel" });
    Alert.alert("Profile Photo", "Update how your profile appears", buttons);
  };

  // ── Save Profile Changes ───────────────────────────────────────────────────
  const handleSaveProfile = async () => {
    if (!user || !canSaveProfile) return;
    setSaving(true);
    setSaveError(null);
    setUsernameTakenError(null);

    try {
      const updatePayload: {
        firstName?: string;
        lastName?: string;
        username?: string;
      } = {};

      if (firstName.trim() !== (user.firstName ?? "")) {
        updatePayload.firstName = firstName.trim();
      }
      if (lastName.trim() !== (user.lastName ?? "")) {
        updatePayload.lastName = lastName.trim();
      }
      if (usernameChanged) {
        updatePayload.username = username.trim();
      }

      if (Object.keys(updatePayload).length > 0) {
        await user.update(updatePayload);
        await user.reload();
      }

      // Persist device-local profile customization & privacy settings in user-scoped SQLite
      await updateProfileSettings({
        profileVisibility: visibility,
        bio: bio.trim(),
        location: location.trim(),
        monthlyGoal: monthlyGoal.trim(),
        showEmailHandle,
        showBioLocation,
        showMemberBadge,
        showActivityInsights,
        maskBalancesOnLaunch,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      requestClose();
    } catch (err) {
      if (isUsernameUnavailableError(err)) {
        setUsernameTakenError(
          "Not available — this username is already taken.",
        );
      } else {
        setSaveError(getClerkErrorMessage(err));
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
    } finally {
      setSaving(false);
    }
  };

  // ── Session Reverification Helper ──────────────────────────────────────────
  const setSensitiveActionError = (
    action: "password" | "email" | null,
    message: string,
  ) => {
    if (action === "email") {
      setEmailError(message);
    } else {
      setPasswordError(message);
    }
  };

  const beginReverification = async (action: "password" | "email") => {
    if (action === "password") {
      setPasswordExpanded(true);
    }
    if (!session) {
      setSensitiveActionError(
        action,
        "No active session found. Please sign in again.",
      );
      return;
    }
    try {
      const verification = await session.startVerification({
        level: "first_factor",
      });
      if (verification.status === "complete") {
        if (action === "password") await executePasswordUpdate(false);
        else await handleAddEmail(false);
        return;
      }
      const emailFactor = verification.supportedFirstFactors?.find(
        (f) => f.strategy === "email_code",
      );
      setPendingSensitiveAction(action);
      setReverifyCode("");
      if (emailFactor && "emailAddressId" in emailFactor) {
        await session.prepareFirstFactorVerification({
          strategy: "email_code",
          emailAddressId: emailFactor.emailAddressId,
        });
        setReverifyMethod("email_code");
      } else {
        setSensitiveActionError(
          action,
          "Please sign out and sign back in recently before changing sensitive security settings.",
        );
      }
    } catch (err) {
      setSensitiveActionError(action, getClerkErrorMessage(err));
    }
  };

  const handleSubmitReverify = async () => {
    if (!session || !reverifyMethod || !reverifyCode.trim()) return;
    const action = pendingSensitiveAction;
    setPasswordBusy(true);
    setPasswordError(null);
    setEmailError(null);
    try {
      const res = await session.attemptFirstFactorVerification({
        strategy: "email_code",
        code: reverifyCode.trim(),
      });
      if (res.status === "complete") {
        setReverifyMethod(null);
        setPendingSensitiveAction(null);
        setReverifyCode("");
        if (action === "password") {
          await executePasswordUpdate(false);
        } else if (action === "email") {
          await handleAddEmail(false);
        }
      } else {
        setSensitiveActionError(
          action,
          "Verification incomplete. Check the code and retry.",
        );
      }
    } catch (err) {
      setSensitiveActionError(action, getClerkErrorMessage(err));
    } finally {
      setPasswordBusy(false);
    }
  };

  // ── Password Update ────────────────────────────────────────────────────────
  const executePasswordUpdate = async (allowReverify = true) => {
    if (!user) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    if (user.passwordEnabled && !currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (newPassword.length < PASSWORD_MIN) {
      setPasswordError(
        `New password must be at least ${PASSWORD_MIN} characters.`,
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordBusy(true);
    try {
      await user.updatePassword({
        ...(user.passwordEnabled ? { currentPassword } : {}),
        newPassword,
        signOutOfOtherSessions: signOutOthers,
      });
      await user.reload();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password updated successfully.");
      showSuccessToast("Password updated");
    } catch (err) {
      if (allowReverify && isReverificationError(err)) {
        await beginReverification("password");
      } else {
        setPasswordError(getClerkErrorMessage(err));
      }
    } finally {
      setPasswordBusy(false);
    }
  };

  // ── Add & Verify Secondary Email ───────────────────────────────────────────
  const handleAddEmail = async (allowReverify = true) => {
    if (!user) return;
    const trimmed = newEmailInput.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailBusy(true);
    setEmailError(null);
    try {
      const existingUnverified = user.emailAddresses.find(
        (e) =>
          e.emailAddress.toLowerCase() === trimmed.toLowerCase() &&
          e.verification?.status !== "verified",
      );
      const target =
        existingUnverified ?? (await user.createEmailAddress({ email: trimmed }));
      // Retain created/existing email ID immediately before code delivery so retries can resume
      setPendingEmailId(target.id);
      setEmailVerifyCode("");
      await target.prepareVerification({ strategy: "email_code" });
      await user.reload();
      showSuccessToast(`Verification code sent to ${trimmed}`);
    } catch (err) {
      if (allowReverify && isReverificationError(err)) {
        await beginReverification("email");
      } else {
        setEmailError(getClerkErrorMessage(err));
      }
    } finally {
      setEmailBusy(false);
    }
  };

  const handleResumeEmailVerification = async (emailId: string) => {
    if (!user) return;
    const target = user.emailAddresses.find((e) => e.id === emailId);
    if (!target) {
      setEmailError("Email entry no longer found.");
      return;
    }
    setAddEmailOpen(true);
    setPendingEmailId(target.id);
    setNewEmailInput(target.emailAddress);
    setEmailVerifyCode("");
    setEmailBusy(true);
    setEmailError(null);
    try {
      await target.prepareVerification({ strategy: "email_code" });
      showSuccessToast(`Verification code sent to ${target.emailAddress}`);
    } catch (err) {
      setEmailError(getClerkErrorMessage(err));
    } finally {
      setEmailBusy(false);
    }
  };

  const handleVerifyEmailCode = async () => {
    if (!user || !pendingEmailId || !emailVerifyCode.trim()) return;
    setEmailBusy(true);
    setEmailError(null);
    try {
      const target = user.emailAddresses.find((e) => e.id === pendingEmailId);
      if (!target) {
        setEmailError("Email entry no longer found.");
        return;
      }
      await target.attemptVerification({ code: emailVerifyCode.trim() });
      await user.reload();
      setPendingEmailId(null);
      setNewEmailInput("");
      setEmailVerifyCode("");
      setAddEmailOpen(false);
      showSuccessToast("Email address verified");
    } catch (err) {
      setEmailError(getClerkErrorMessage(err));
    } finally {
      setEmailBusy(false);
    }
  };

  const handleMakePrimaryEmail = async (emailId: string) => {
    if (!user) return;
    try {
      await user.update({ primaryEmailAddressId: emailId });
      await user.reload();
      showSuccessToast("Primary email updated");
    } catch (err) {
      Alert.alert("Unable to Update", getClerkErrorMessage(err));
    }
  };

  const handleRevokeOtherSession = async (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    try {
      const fullList = await user?.getSessions();
      const found = fullList?.find((s) => s.id === sessionId);
      if (found) {
        await found.revoke();
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        showSuccessToast("Device signed out");
      }
    } catch (err) {
      Alert.alert("Error", getClerkErrorMessage(err));
    }
  };

  const bgColor = isDark ? "#000000" : "#FFFFFF";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#98989D" : "#6B7280";
  const lineCol = isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.10)";
  const surfaceBg = isDark ? "#1C1C1E" : "#F5F5F7";

  const renderReverifyBox = () => (
    <View
      style={[
        styles.reverifyBox,
        {
          backgroundColor: isDark
            ? "rgba(0,122,255,0.12)"
            : "rgba(0,122,255,0.08)",
        },
      ]}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <MailCheck size={15} color="#007AFF" />
        <Text style={[styles.rowTitle, { color: textPrimary }]}>
          Verify Your Identity
        </Text>
      </View>
      <Text style={[styles.rowSub, { color: textMuted, marginBottom: 8 }]}>
        Enter the 6-digit code sent to your primary email to authorize this
        security change.
      </Text>
      <TextInput
        value={reverifyCode}
        onChangeText={setReverifyCode}
        placeholder="6-digit code"
        placeholderTextColor={textMuted}
        keyboardType="number-pad"
        style={[
          styles.cardInput,
          {
            color: textPrimary,
            borderColor: lineCol,
          },
        ]}
      />
      <Pressable
        onPress={handleSubmitReverify}
        disabled={passwordBusy}
        style={styles.primarySmallBtn}
      >
        <Text style={styles.primarySmallBtnText}>
          {passwordBusy ? "Verifying..." : "Confirm Code"}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={requestClose}
    >
      <Animated.View
        style={[styles.modalRoot, { backgroundColor: bgColor }, modalAnimStyle]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex1}
        >
          {/* Top Floating Bar — Apple Music Style (X left, ✓ right) */}
          <View
            style={[
              styles.topBar,
              { paddingTop: Math.max(insets.top, 14) + 6 },
            ]}
          >
            <Pressable
              onPress={requestClose}
              accessibilityRole="button"
              accessibilityLabel="Cancel editing profile"
              style={[
                styles.circleBtn,
                {
                  backgroundColor: isDark ? "#1C1C1E" : "rgba(0, 0, 0, 0.06)",
                },
              ]}
            >
              <X size={19} color={textPrimary} strokeWidth={2.4} />
            </Pressable>

            <Text style={[styles.topTitle, { color: textPrimary }]}>
              Edit Profile
            </Text>

            <Pressable
              onPress={handleSaveProfile}
              disabled={!canSaveProfile}
              accessibilityRole="button"
              accessibilityLabel="Save profile changes"
              style={[
                styles.circleBtn,
                {
                  backgroundColor: "#007AFF",
                  opacity: canSaveProfile ? 1 : 0.45,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Check size={19} color="#FFFFFF" strokeWidth={2.6} />
              )}
            </Pressable>
          </View>

          <ScrollView
            style={styles.flex1}
            contentContainerStyle={{
              paddingHorizontal: 22,
              paddingBottom: Math.max(insets.bottom, 20) + 32,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Toast Feedback */}
            {toastMsg && (
              <Animated.View
                entering={FadeInDown.duration(180)}
                exiting={FadeOutUp.duration(160)}
                className="mb-4"
              >
                <ToastAlert type="success" message={toastMsg} />
              </Animated.View>
            )}

            {saveError && (
              <View style={styles.bannerError}>
                <AlertCircle size={16} color="#FF453A" />
                <Text style={styles.bannerErrorText}>{saveError}</Text>
              </View>
            )}

            {/* Centered Hero Avatar Picker (exact Apple Music style) */}
            <View style={styles.avatarSection}>
              <Pressable
                onPress={handleAvatarPress}
                disabled={photoBusy}
                accessibilityRole="button"
                accessibilityLabel="Change profile photo"
                style={[styles.heroAvatar, { backgroundColor: surfaceBg }]}
              >
                {user?.hasImage && user.imageUrl ? (
                  <Image
                    source={{ uri: user.imageUrl }}
                    style={styles.heroAvatarImg}
                    contentFit="cover"
                  />
                ) : (
                  <UserIcon size={44} color="#007AFF" />
                )}

                <View style={[StyleSheet.absoluteFill, styles.avatarOverlay]}>
                  {photoBusy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Camera size={22} color="#FFFFFF" strokeWidth={2.2} />
                      <Text style={styles.addPhotoText}>
                        {user?.hasImage ? "Change Photo" : "Add Photo"}
                      </Text>
                    </>
                  )}
                </View>
              </Pressable>
            </View>

            {/* ── Core Identity (Underlined Inputs matching Apple Music) ─── */}
            <View style={styles.fieldsStack}>
              {/* First & Last Name */}
              <View style={styles.nameRow}>
                <View
                  style={[
                    styles.fieldCol,
                    { borderBottomColor: firstNameError ? "#FF453A" : lineCol },
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    First Name
                  </Text>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="First name"
                    placeholderTextColor={textMuted}
                    style={[styles.underlinedInput, { color: textPrimary }]}
                    autoCapitalize="words"
                  />
                  {firstNameError && (
                    <Text style={styles.errorInline}>{firstNameError}</Text>
                  )}
                </View>

                <View
                  style={[
                    styles.fieldCol,
                    { borderBottomColor: lastNameError ? "#FF453A" : lineCol },
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Last Name
                  </Text>
                  <TextInput
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Last name"
                    placeholderTextColor={textMuted}
                    style={[styles.underlinedInput, { color: textPrimary }]}
                    autoCapitalize="words"
                  />
                  {lastNameError && (
                    <Text style={styles.errorInline}>{lastNameError}</Text>
                  )}
                </View>
              </View>

              {/* Username with @ prefix + full validation + not-available red message */}
              <View
                style={[
                  styles.fieldBlock,
                  {
                    borderBottomColor: displayedUsernameError
                      ? "#FF453A"
                      : lineCol,
                  },
                ]}
              >
                <View style={styles.labelRow}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Username
                  </Text>
                  {!displayedUsernameError && username.trim().length > 0 && (
                    <Text
                      style={[
                        styles.usernameStatus,
                        { color: usernameChanged ? "#007AFF" : "#30D158" },
                      ]}
                    >
                      {usernameChanged ? "Format valid" : "Current"}
                    </Text>
                  )}
                </View>

                <View style={styles.atRow}>
                  <Text style={[styles.atSymbol, { color: textMuted }]}>@</Text>
                  <TextInput
                    value={username}
                    onChangeText={(val) => {
                      setUsername(val.replace(/\s+/g, ""));
                      if (usernameTakenError) setUsernameTakenError(null);
                    }}
                    placeholder="username"
                    placeholderTextColor={textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.underlinedInput,
                      styles.flex1,
                      { color: textPrimary },
                    ]}
                  />
                </View>

                {displayedUsernameError && (
                  <View style={styles.errorRow}>
                    <AlertCircle size={13} color="#FF453A" />
                    <Text style={styles.errorInline}>
                      {displayedUsernameError}
                    </Text>
                  </View>
                )}
              </View>

              {/* Additional Rich Details (stored in Clerk unsafeMetadata) */}
              <View style={[styles.fieldBlock, { borderBottomColor: lineCol }]}>
                <Text style={[styles.fieldLabel, { color: textMuted }]}>
                  Bio / Role
                </Text>
                <TextInput
                  value={bio}
                  onChangeText={setBio}
                  placeholder="Add a short bio or financial goal..."
                  placeholderTextColor={textMuted}
                  style={[styles.underlinedInput, { color: textPrimary }]}
                  maxLength={90}
                />
              </View>

              <View style={styles.nameRow}>
                <View style={[styles.fieldCol, { borderBottomColor: lineCol }]}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Location
                  </Text>
                  <TextInput
                    value={location}
                    onChangeText={setLocation}
                    placeholder="City, Country"
                    placeholderTextColor={textMuted}
                    style={[styles.underlinedInput, { color: textPrimary }]}
                  />
                </View>

                <View style={[styles.fieldCol, { borderBottomColor: lineCol }]}>
                  <Text style={[styles.fieldLabel, { color: textMuted }]}>
                    Monthly Savings Goal
                  </Text>
                  <TextInput
                    value={monthlyGoal}
                    onChangeText={setMonthlyGoal}
                    placeholder="$1,500"
                    placeholderTextColor={textMuted}
                    style={[styles.underlinedInput, { color: textPrimary }]}
                  />
                </View>
              </View>
            </View>

            {/* ── Privacy Radio Section (Mirrors Apple Music WHO CAN FOLLOW YOU) ── */}
            <Text style={[styles.sectionHeader, { color: textMuted }]}>
              PROFILE PRIVACY
            </Text>
            <View
              style={[styles.sectionBorderTop, { borderTopColor: lineCol }]}
            >
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setVisibility("private");
                }}
                style={[styles.radioRow, { borderBottomColor: lineCol }]}
              >
                <View style={styles.radioTextWrap}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Private Vault
                  </Text>
                  <Text style={[styles.rowSub, { color: textMuted }]}>
                    Only you can view your financial profile and activity.
                  </Text>
                </View>
                <View
                  style={[
                    styles.radioCircle,
                    visibility === "private"
                      ? styles.radioActive
                      : { borderColor: "#007AFF" },
                  ]}
                >
                  {visibility === "private" && (
                    <Check size={13} color="#FFFFFF" strokeWidth={3} />
                  )}
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setVisibility("shared");
                }}
                style={[styles.radioRow, { borderBottomColor: lineCol }]}
              >
                <View style={styles.radioTextWrap}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Shared Insights
                  </Text>
                  <Text style={[styles.rowSub, { color: textMuted }]}>
                    Allow trusted household or shared workspace previews.
                  </Text>
                </View>
                <View
                  style={[
                    styles.radioCircle,
                    visibility === "shared"
                      ? styles.radioActive
                      : { borderColor: "#007AFF" },
                  ]}
                >
                  {visibility === "shared" && (
                    <Check size={13} color="#FFFFFF" strokeWidth={3} />
                  )}
                </View>
              </Pressable>
            </View>

            {/* ── Show on Profile Toggles (Mirrors Apple Music SHOW ON PROFILE) ── */}
            <Text style={[styles.sectionHeader, { color: textMuted }]}>
              SHOW ON PROFILE
            </Text>
            <View className="gap-4">
              <View>
                <View style={styles.toggleRow}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Email &amp; Username Handle
                  </Text>
                  <PillSwitch
                    value={showEmailHandle}
                    onValueChange={(v) => {
                      Haptics.selectionAsync().catch(() => {});
                      setShowEmailHandle(v);
                    }}
                    accessibilityLabel="Toggle email and username handle on profile"
                  />
                </View>
                <Text style={[styles.toggleCaption, { color: textMuted }]}>
                  Display your handle or masked email beneath your name on the
                  Profile screen.
                </Text>
              </View>

              <View>
                <View style={styles.toggleRow}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Bio, Location &amp; Goal
                  </Text>
                  <PillSwitch
                    value={showBioLocation}
                    onValueChange={(v) => {
                      Haptics.selectionAsync().catch(() => {});
                      setShowBioLocation(v);
                    }}
                    accessibilityLabel="Toggle bio and location on profile"
                  />
                </View>
                <Text style={[styles.toggleCaption, { color: textMuted }]}>
                  Show your bio, city, and monthly savings goal when Shared
                  Insights is enabled.
                </Text>
              </View>

              <View>
                <View style={styles.toggleRow}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Member Badge
                  </Text>
                  <PillSwitch
                    value={showMemberBadge}
                    onValueChange={(v) => {
                      Haptics.selectionAsync().catch(() => {});
                      setShowMemberBadge(v);
                    }}
                    accessibilityLabel="Toggle member badge on profile"
                  />
                </View>
                <Text style={[styles.toggleCaption, { color: textMuted }]}>
                  Display your WealthFlow membership status pill on your profile
                  header.
                </Text>
              </View>

              <View>
                <View style={styles.toggleRow}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Activity &amp; Spending Insights
                  </Text>
                  <PillSwitch
                    value={showActivityInsights}
                    onValueChange={(v) => {
                      Haptics.selectionAsync().catch(() => {});
                      setShowActivityInsights(v);
                    }}
                    accessibilityLabel="Toggle activity and spending insights"
                  />
                </View>
                <Text style={[styles.toggleCaption, { color: textMuted }]}>
                  Display monthly spending totals and transaction highlights on
                  your WealthFlow profile.
                </Text>
              </View>

              <View>
                <View style={styles.toggleRow}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    Mask Balances on Launch
                  </Text>
                  <PillSwitch
                    value={maskBalancesOnLaunch}
                    onValueChange={(v) => {
                      Haptics.selectionAsync().catch(() => {});
                      setMaskBalancesOnLaunch(v);
                    }}
                    accessibilityLabel="Toggle mask balances on launch"
                  />
                </View>
                <Text style={[styles.toggleCaption, { color: textMuted }]}>
                  Keep net worth hidden until you tap the eye icon on your
                  dashboard.
                </Text>
              </View>
            </View>

            {/* ── Password & Security (Clerk updatePassword) ────────────── */}
            <Text style={[styles.sectionHeader, { color: textMuted }]}>
              PASSWORD & SECURITY
            </Text>
            <View style={[styles.cardBox, { backgroundColor: surfaceBg }]}>
              <Pressable
                onPress={() => setPasswordExpanded((v) => !v)}
                style={styles.cardHeaderBtn}
              >
                <View style={styles.cardIcon}>
                  <KeyRound size={17} color="#007AFF" />
                </View>
                <View style={styles.flex1}>
                  <Text style={[styles.rowTitle, { color: textPrimary }]}>
                    {user?.passwordEnabled
                      ? "Change Password"
                      : "Set Account Password"}
                  </Text>
                  <Text style={[styles.rowSub, { color: textMuted }]}>
                    {user?.passwordEnabled
                      ? "Minimum 8 characters · breach check enabled"
                      : "Add a password for direct sign-in"}
                  </Text>
                </View>
                <Text style={styles.blueActionText}>
                  {passwordExpanded ? "Hide" : "Edit"}
                </Text>
              </Pressable>

              {passwordExpanded && (
                <View style={styles.expandedBody}>
                  {reverifyMethod &&
                    pendingSensitiveAction === "password" &&
                    renderReverifyBox()}

                  {user?.passwordEnabled && (
                    <TextInput
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      placeholder="Current password"
                      placeholderTextColor={textMuted}
                      secureTextEntry
                      style={[
                        styles.cardInput,
                        { color: textPrimary, borderColor: lineCol },
                      ]}
                    />
                  )}
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="New password (min 8 chars)"
                    placeholderTextColor={textMuted}
                    secureTextEntry
                    style={[
                      styles.cardInput,
                      { color: textPrimary, borderColor: lineCol },
                    ]}
                  />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Confirm new password"
                    placeholderTextColor={textMuted}
                    secureTextEntry
                    style={[
                      styles.cardInput,
                      { color: textPrimary, borderColor: lineCol },
                    ]}
                  />

                  <View style={styles.signOutOthersRow}>
                    <Text
                      style={[styles.rowSub, { color: textPrimary, flex: 1 }]}
                    >
                      Sign out of all other devices
                    </Text>
                    <PillSwitch
                      value={signOutOthers}
                      onValueChange={setSignOutOthers}
                      accessibilityLabel="Sign out of all other devices"
                    />
                  </View>

                  {passwordError && (
                    <Text style={styles.errorInline}>{passwordError}</Text>
                  )}
                  {passwordSuccess && (
                    <Text style={styles.successInline}>{passwordSuccess}</Text>
                  )}

                  <Pressable
                    onPress={() => void executePasswordUpdate(true)}
                    disabled={passwordBusy}
                    style={styles.primarySmallBtn}
                  >
                    {passwordBusy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primarySmallBtnText}>
                        {user?.passwordEnabled
                          ? "Update Password"
                          : "Set Password"}
                      </Text>
                    )}
                  </Pressable>
                </View>
              )}
            </View>

            {/* ── Email Addresses & Connected Providers ──────────────────── */}
            <Text style={[styles.sectionHeader, { color: textMuted }]}>
              EMAILS & CONNECTED ACCOUNTS
            </Text>
            <View style={[styles.cardBox, { backgroundColor: surfaceBg }]}>
              {user?.emailAddresses.map((em) => {
                const isPrimary = em.id === user.primaryEmailAddressId;
                const isVerified = em.verification?.status === "verified";
                return (
                  <View
                    key={em.id}
                    style={[styles.emailRow, { borderBottomColor: lineCol }]}
                  >
                    <Mail size={16} color="#007AFF" />
                    <View style={styles.flex1}>
                      <Text
                        numberOfLines={1}
                        style={[styles.rowTitle, { color: textPrimary }]}
                      >
                        {em.emailAddress}
                      </Text>
                      <Text style={[styles.rowSub, { color: textMuted }]}>
                        {isPrimary ? "Primary" : "Secondary"} ·{" "}
                        {isVerified ? "Verified" : "Pending verification"}
                      </Text>
                    </View>
                    {!isPrimary && isVerified && (
                      <Pressable
                        onPress={() => void handleMakePrimaryEmail(em.id)}
                      >
                        <Text style={styles.blueActionText}>Make Primary</Text>
                      </Pressable>
                    )}
                    {!isVerified && (
                      <Pressable
                        onPress={() => void handleResumeEmailVerification(em.id)}
                        disabled={emailBusy}
                      >
                        <Text style={styles.blueActionText}>Verify</Text>
                      </Pressable>
                    )}
                    {isPrimary && <CheckCircle2 size={16} color="#30D158" />}
                  </View>
                );
              })}

              {reverifyMethod && pendingSensitiveAction === "email" && (
                <View style={styles.expandedBody}>{renderReverifyBox()}</View>
              )}

              {/* Add Secondary Email */}
              {!addEmailOpen ? (
                <Pressable
                  onPress={() => setAddEmailOpen(true)}
                  style={styles.addEmailTrigger}
                >
                  <Plus size={15} color="#007AFF" />
                  <Text style={styles.blueActionText}>Add Email Address</Text>
                </Pressable>
              ) : (
                <View style={styles.expandedBody}>
                  {!pendingEmailId ? (
                    <>
                      <TextInput
                        value={newEmailInput}
                        onChangeText={setNewEmailInput}
                        placeholder="new@email.com"
                        placeholderTextColor={textMuted}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        style={[
                          styles.cardInput,
                          { color: textPrimary, borderColor: lineCol },
                        ]}
                      />
                      <View style={styles.rowBtns}>
                        <Pressable
                          onPress={() => {
                            setAddEmailOpen(false);
                            setEmailError(null);
                          }}
                          style={[
                            styles.secondarySmallBtn,
                            { borderColor: lineCol },
                          ]}
                        >
                          <Text style={{ color: textPrimary, fontSize: 13 }}>
                            Cancel
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void handleAddEmail(true)}
                          disabled={emailBusy}
                          style={[styles.primarySmallBtn, styles.flex1]}
                        >
                          <Text style={styles.primarySmallBtnText}>
                            {emailBusy ? "Sending..." : "Send Code"}
                          </Text>
                        </Pressable>
                      </View>
                    </>
                  ) : (
                    <>
                      <TextInput
                        value={emailVerifyCode}
                        onChangeText={setEmailVerifyCode}
                        placeholder="Enter verification code"
                        placeholderTextColor={textMuted}
                        keyboardType="number-pad"
                        style={[
                          styles.cardInput,
                          { color: textPrimary, borderColor: lineCol },
                        ]}
                      />
                      <View style={styles.rowBtns}>
                        <Pressable
                          onPress={() =>
                            void handleResumeEmailVerification(pendingEmailId)
                          }
                          disabled={emailBusy}
                          style={[
                            styles.secondarySmallBtn,
                            { borderColor: lineCol },
                          ]}
                        >
                          <Text style={{ color: textPrimary, fontSize: 13 }}>
                            Resend
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void handleVerifyEmailCode()}
                          disabled={emailBusy}
                          style={[styles.primarySmallBtn, styles.flex1]}
                        >
                          <Text style={styles.primarySmallBtnText}>
                            {emailBusy ? "Verifying..." : "Verify Email"}
                          </Text>
                        </Pressable>
                      </View>
                      <Pressable
                        onPress={() => {
                          setPendingEmailId(null);
                          setEmailVerifyCode("");
                          setEmailError(null);
                        }}
                        disabled={emailBusy}
                        style={styles.addEmailTrigger}
                      >
                        <Text style={styles.blueActionText}>Change Address</Text>
                      </Pressable>
                    </>
                  )}
                  {emailError && (
                    <Text style={styles.errorInline}>{emailError}</Text>
                  )}
                </View>
              )}

              {/* Connected OAuth Providers (Google / Apple from Clerk config) */}
              {user?.verifiedExternalAccounts &&
                user.verifiedExternalAccounts.length > 0 && (
                  <View
                    style={[styles.connectedWrap, { borderTopColor: lineCol }]}
                  >
                    <Text
                      style={[
                        styles.rowSub,
                        { color: textMuted, marginBottom: 6 },
                      ]}
                    >
                      Connected Sign-In Providers
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      {user.verifiedExternalAccounts.map((ext) => (
                        <View
                          key={ext.id}
                          style={[
                            styles.providerChip,
                            {
                              backgroundColor: isDark
                                ? "rgba(255,255,255,0.08)"
                                : "#FFFFFF",
                            },
                          ]}
                        >
                          <Shield size={12} color="#30D158" />
                          <Text
                            style={[
                              styles.providerChipText,
                              { color: textPrimary },
                            ]}
                          >
                            {ext.provider}
                            {ext.emailAddress ? ` (${ext.emailAddress})` : ""}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
            </View>

            {/* ── Active Devices Summary ─────────────────────────────────── */}
            <Text style={[styles.sectionHeader, { color: textMuted }]}>
              ACTIVE SESSIONS
            </Text>
            <View style={[styles.cardBox, { backgroundColor: surfaceBg }]}>
              {sessionsLoading ? (
                <View className="py-3 items-center">
                  <ActivityIndicator size="small" color="#007AFF" />
                </View>
              ) : sessions.length === 0 ? (
                <Text style={[styles.rowSub, { color: textMuted }]}>
                  Only your current session is active.
                </Text>
              ) : (
                sessions.map((s, i) => {
                  const act = s.latestActivity;
                  const isCurrent = s.id === session?.id;
                  const DevIcon = act?.isMobile ? Smartphone : Laptop;
                  return (
                    <View
                      key={s.id}
                      style={[
                        styles.sessionRow,
                        i < sessions.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: lineCol,
                        },
                      ]}
                    >
                      <DevIcon
                        size={16}
                        color={isCurrent ? "#30D158" : "#007AFF"}
                      />
                      <View style={styles.flex1}>
                        <Text style={[styles.rowTitle, { color: textPrimary }]}>
                          {[
                            act?.deviceType ||
                              (act?.isMobile ? "Mobile" : "Desktop"),
                            act?.browserName,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Active Session"}
                          {isCurrent ? " (This device)" : ""}
                        </Text>
                        <Text style={[styles.rowSub, { color: textMuted }]}>
                          {act?.ipAddress ?? "IP hidden"}
                          {act?.city ? ` · ${act.city}` : ""}
                        </Text>
                      </View>
                      {!isCurrent && (
                        <Pressable
                          onPress={() => void handleRevokeOtherSession(s.id)}
                        >
                          <Text style={styles.revokeText}>Sign Out</Text>
                        </Pressable>
                      )}
                      {isCurrent && <Lock size={14} color="#30D158" />}
                    </View>
                  );
                })
              )}
            </View>

            {/* ── Red Delete Account Button (No functionality as requested) ── */}
            <Pressable
              onPress={() => {}}
              accessibilityRole="button"
              accessibilityLabel="Delete Account"
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>Delete Account</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarSection: {
    alignItems: "center",
    marginTop: 8,
    marginBottom: 24,
  },
  heroAvatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  heroAvatarImg: {
    width: "100%",
    height: "100%",
  },
  avatarOverlay: {
    backgroundColor: "rgba(0,0,0,0.34)",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addPhotoText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  fieldsStack: {
    gap: 18,
    marginBottom: 26,
  },
  nameRow: {
    flexDirection: "row",
    gap: 14,
  },
  fieldCol: {
    flex: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 6,
  },
  fieldBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
  },
  usernameStatus: {
    fontSize: 11,
    fontWeight: "600",
  },
  atRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  atSymbol: {
    fontSize: 17,
    fontWeight: "500",
  },
  underlinedInput: {
    fontSize: 17,
    fontWeight: "500",
    paddingVertical: 4,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  errorInline: {
    color: "#FF453A",
    fontSize: 12,
    fontWeight: "500",
    marginTop: 4,
  },
  successInline: {
    color: "#30D158",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  bannerError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(255,69,58,0.12)",
    marginBottom: 14,
  },
  bannerErrorText: {
    color: "#FF453A",
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.6,
    marginTop: 22,
    marginBottom: 10,
  },
  sectionBorderTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  radioTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  rowSub: {
    fontSize: 12,
    fontWeight: "400",
    marginTop: 2,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: {
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  toggleCaption: {
    fontSize: 12,
    fontWeight: "400",
    lineHeight: 17,
    marginTop: 4,
  },
  cardBox: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cardHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  cardIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(0,122,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  blueActionText: {
    color: "#007AFF",
    fontSize: 13,
    fontWeight: "700",
  },
  expandedBody: {
    marginTop: 10,
    gap: 10,
    paddingBottom: 6,
  },
  reverifyBox: {
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  cardInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "500",
  },
  signOutOthersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  primarySmallBtn: {
    backgroundColor: "#007AFF",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  primarySmallBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  secondarySmallBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBtns: {
    flexDirection: "row",
    gap: 8,
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  addEmailTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
  },
  connectedWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    marginTop: 4,
    paddingBottom: 4,
  },
  providerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  providerChipText: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  revokeText: {
    color: "#FF453A",
    fontSize: 12,
    fontWeight: "700",
  },
  deleteBtn: {
    marginTop: 32,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FF3B30",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
