import { useSignIn, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as WebBrowser from "expo-web-browser";
import {
  ChevronLeft,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  useColorScheme,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ZodError } from "zod";

import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthSocialButtons } from "@/components/auth/AuthSocialButtons";
import { CheckboxField } from "@/components/auth/CheckboxField";
import { GradientButton } from "@/components/auth/GradientButton";
import { OtpInput } from "@/components/auth/OtpInput";
import { Text } from "@/components/ui/text";
import {
  backupCodeSchema,
  signInSchema,
  sixDigitCodeSchema,
  type SignInFormData,
} from "@/lib/auth-validation";
import { getClerkErrorMessage } from "@/lib/clerk-error";

type SecondFactorMethod = "totp" | "email_code" | "phone_code" | "backup_code";

interface SecondFactorOption {
  strategy: SecondFactorMethod;
  label: string;
  safeIdentifier?: string;
}

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";

  const { signIn, errors: clerkErrors, fetchStatus } = useSignIn();
  const { startSSOFlow } = useSSO();

  const [formData, setFormData] = useState<SignInFormData>({
    identifier: "",
    password: "",
    rememberMe: true,
  });

  // Second-factor (2FA / Client Trust) state
  const [selectedMfaMethod, setSelectedMfaMethod] =
    useState<SecondFactorMethod>("totp");
  const [mfaOtpCode, setMfaOtpCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [mfaEmailSent, setMfaEmailSent] = useState(false);
  const [mfaPhoneSent, setMfaPhoneSent] = useState(false);

  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isSecondFactorRequired =
    signIn.status === "needs_second_factor" ||
    signIn.status === "needs_client_trust";

  const availableSecondFactors = useMemo<SecondFactorOption[]>(() => {
    const factors = signIn.supportedSecondFactors ?? [];
    const options: SecondFactorOption[] = [];

    if (factors.some((f) => f.strategy === "totp")) {
      options.push({ strategy: "totp", label: "Authenticator" });
    }
    const emailFactor = factors.find((f) => f.strategy === "email_code");
    if (emailFactor && "safeIdentifier" in emailFactor) {
      options.push({
        strategy: "email_code",
        label: "Email OTP",
        safeIdentifier: emailFactor.safeIdentifier,
      });
    }
    const phoneFactor = factors.find((f) => f.strategy === "phone_code");
    if (phoneFactor && "safeIdentifier" in phoneFactor) {
      options.push({
        strategy: "phone_code",
        label: "SMS Code",
        safeIdentifier: phoneFactor.safeIdentifier,
      });
    }
    if (factors.some((f) => f.strategy === "backup_code")) {
      options.push({ strategy: "backup_code", label: "Backup Code" });
    }

    if (options.length === 0 && isSecondFactorRequired) {
      options.push(
        { strategy: "totp", label: "Authenticator" },
        { strategy: "backup_code", label: "Backup Code" },
      );
    }

    return options;
  }, [signIn.supportedSecondFactors, isSecondFactorRequired]);

  const activeMfaMethod: SecondFactorMethod = availableSecondFactors.some(
    (f) => f.strategy === selectedMfaMethod,
  )
    ? selectedMfaMethod
    : (availableSecondFactors[0]?.strategy ?? "totp");

  const finalizeSignIn = useCallback(async () => {
    await signIn.finalize({
      navigate: ({ session }) => {
        if (session?.currentTask) {
          return;
        }
        router.replace("/(tabs)");
      },
    });
  }, [router, signIn]);

  // Auto-send email code once if email_code is the active second factor
  useEffect(() => {
    if (
      !isSecondFactorRequired ||
      activeMfaMethod !== "email_code" ||
      mfaEmailSent
    ) {
      return;
    }
    let active = true;
    void signIn.mfa.sendEmailCode().then(({ error }) => {
      if (!active) return;
      if (error) {
        setGeneralError(
          getClerkErrorMessage(error, "Could not send email verification code."),
        );
      } else {
        setMfaEmailSent(true);
      }
    });
    return () => {
      active = false;
    };
  }, [isSecondFactorRequired, activeMfaMethod, mfaEmailSent, signIn]);

  const handleSelectSecondFactorMethod = async (method: SecondFactorMethod) => {
    setSelectedMfaMethod(method);
    setMfaOtpCode("");
    setBackupCode("");
    setErrors({});
    setGeneralError(null);

    if (method === "email_code" && !mfaEmailSent) {
      setLoading(true);
      try {
        const { error } = await signIn.mfa.sendEmailCode();
        if (error) {
          setGeneralError(
            getClerkErrorMessage(
              error,
              "Could not send email verification code.",
            ),
          );
        } else {
          setMfaEmailSent(true);
        }
      } finally {
        setLoading(false);
      }
    } else if (method === "phone_code" && !mfaPhoneSent) {
      setLoading(true);
      try {
        const { error } = await signIn.mfa.sendPhoneCode();
        if (error) {
          setGeneralError(
            getClerkErrorMessage(error, "Could not send SMS verification code."),
          );
        } else {
          setMfaPhoneSent(true);
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const handleResetToCredentials = async () => {
    setErrors({});
    setGeneralError(null);
    setMfaOtpCode("");
    setBackupCode("");
    setMfaEmailSent(false);
    setMfaPhoneSent(false);
    try {
      await signIn.reset();
    } catch {
      // Ignore local reset failures
    }
  };

  const handleInputChange = (
    field: keyof SignInFormData,
    value: string | boolean,
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (generalError) {
      setGeneralError(null);
    }
  };

  const handleSignIn = async () => {
    try {
      setErrors({});
      setGeneralError(null);
      signInSchema.parse(formData);

      setLoading(true);

      const { error } = await signIn.password({
        identifier: formData.identifier.trim(),
        password: formData.password,
      });

      if (error) {
        setGeneralError(
          getClerkErrorMessage(
            error,
            "Invalid credentials. Please check your username/email and password.",
          ),
        );
        return;
      }

      if (signIn.status === "complete") {
        await finalizeSignIn();
      } else if (
        signIn.status === "needs_second_factor" ||
        signIn.status === "needs_client_trust"
      ) {
        setMfaOtpCode("");
        setBackupCode("");
        setMfaEmailSent(false);
        setMfaPhoneSent(false);
      } else if (signIn.status === "needs_new_password") {
        setGeneralError(
          "A password reset is required. Please use Forgot password below.",
        );
      }
    } catch (err) {
      if (err instanceof ZodError) {
        const fieldErrors: Record<string, string> = {};
        err.issues.forEach((e) => {
          const field = String(e.path[0] ?? "");
          if (field && !fieldErrors[field]) {
            fieldErrors[field] = e.message;
          }
        });
        setErrors(fieldErrors);
      } else {
        setGeneralError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendMfaCode = async (): Promise<boolean> => {
    setGeneralError(null);
    if (activeMfaMethod === "email_code") {
      const { error } = await signIn.mfa.sendEmailCode();
      if (error) {
        setGeneralError(
          getClerkErrorMessage(error, "Could not resend email code."),
        );
        return false;
      }
      setMfaEmailSent(true);
      return true;
    }
    if (activeMfaMethod === "phone_code") {
      const { error } = await signIn.mfa.sendPhoneCode();
      if (error) {
        setGeneralError(
          getClerkErrorMessage(error, "Could not resend SMS code."),
        );
        return false;
      }
      setMfaPhoneSent(true);
      return true;
    }
    return false;
  };

  const handleVerifySecondFactor = async (overrideCode?: string) => {
    if (loading) return;
    setErrors({});
    setGeneralError(null);

    if (activeMfaMethod === "backup_code") {
      const parsed = backupCodeSchema.safeParse(backupCode);
      if (!parsed.success) {
        setErrors({ backupCode: parsed.error.issues[0]?.message });
        return;
      }

      try {
        setLoading(true);
        const { error } = await signIn.mfa.verifyBackupCode({
          code: parsed.data,
        });
        if (error) {
          setGeneralError(
            getClerkErrorMessage(error, "Invalid backup recovery code."),
          );
          return;
        }
        if (signIn.status === "complete") {
          await finalizeSignIn();
        } else {
          setGeneralError(`Additional verification required: ${signIn.status}`);
        }
      } catch {
        setGeneralError("Backup code verification failed. Please try again.");
      } finally {
        setLoading(false);
      }
      return;
    }

    const codeToVerify = overrideCode ?? mfaOtpCode;
    const parsed = sixDigitCodeSchema.safeParse(codeToVerify);
    if (!parsed.success) {
      setErrors({ mfaOtpCode: parsed.error.issues[0]?.message });
      return;
    }

    try {
      setLoading(true);
      const result =
        activeMfaMethod === "totp"
          ? await signIn.mfa.verifyTOTP({ code: parsed.data })
          : activeMfaMethod === "email_code"
            ? await signIn.mfa.verifyEmailCode({ code: parsed.data })
            : await signIn.mfa.verifyPhoneCode({ code: parsed.data });

      if (result.error) {
        setGeneralError(
          getClerkErrorMessage(
            result.error,
            "Invalid or expired verification code.",
          ),
        );
        return;
      }

      if (signIn.status === "complete") {
        await finalizeSignIn();
      } else {
        setGeneralError(`Additional verification required: ${signIn.status}`);
      }
    } catch {
      setGeneralError("Two-factor verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);

  const handleSocialAuth = async (provider: "Google" | "Apple") => {
    try {
      setGeneralError(null);
      setLoading(true);
      const strategy = provider === "Google" ? "oauth_google" : "oauth_apple";
      const redirectUrl = AuthSession.makeRedirectUri({ path: "sso-callback" });

      const {
        createdSessionId,
        setActive,
        signUp,
      } = await startSSOFlow({
        strategy,
        redirectUrl,
      });

      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace("/(tabs)");
        return;
      }

      // If requirements like username are missing after social sign-up
      if (signUp?.status === "missing_requirements") {
        if (signUp.missingFields?.includes("username")) {
          const emailPrefix =
            (signUp.emailAddress || formData.identifier || "user")
              .split("@")[0]
              .replace(/[^a-zA-Z0-9_]/g, "")
              .slice(0, 12) || "user";
          const randomSuffix = Math.floor(1000 + Math.random() * 9000);
          const generatedUsername = `${emailPrefix}_${randomSuffix}`;
          const updatedSignUp = await signUp.update({
            username: generatedUsername,
          });
          if (
            (updatedSignUp.status as string) === "complete" &&
            updatedSignUp.createdSessionId &&
            setActive
          ) {
            await setActive({ session: updatedSignUp.createdSessionId });
            router.replace("/(tabs)");
            return;
          }
        }
      }
    } catch (err: any) {
      console.warn(`[SSO] ${provider} error:`, err);
      setGeneralError(
        `Unable to complete ${provider} sign-in. Please try again.`,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    router.push("/(auth)/forgot-password");
  };

  const isFetching = loading || fetchStatus === "fetching";
  const selectedFactorMeta = availableSecondFactors.find(
    (f) => f.strategy === activeMfaMethod,
  );

  const headerTitle = isSecondFactorRequired
    ? signIn.status === "needs_client_trust"
      ? "Verify New Device"
      : "Two-Factor Verification"
    : "Welcome Back";

  const headerSubtitle = isSecondFactorRequired
    ? activeMfaMethod === "totp"
      ? "Enter the 6-digit code from your authenticator app"
      : activeMfaMethod === "email_code"
        ? `Enter the 6-digit code sent to ${selectedFactorMeta?.safeIdentifier ?? "your email"}`
        : activeMfaMethod === "phone_code"
          ? `Enter the 6-digit SMS code sent to ${selectedFactorMeta?.safeIdentifier ?? "your phone"}`
          : "Enter one of your single-use backup recovery codes"
    : "Sign in to continue to WealthFlow";

  const renderMfaIcon = (strategy: SecondFactorMethod, active: boolean) => {
    const color = active ? "#FFFFFF" : isDark ? "#94A3B8" : "#64748B";
    switch (strategy) {
      case "totp":
        return <ShieldCheck size={14} color={color} />;
      case "email_code":
        return <Mail size={14} color={color} />;
      case "phone_code":
        return <Smartphone size={14} color={color} />;
      case "backup_code":
        return <KeyRound size={14} color={color} />;
    }
  };

  return (
    <View
      style={{ backgroundColor: isDark ? "#080C16" : "#F8FAFC" }}
      className="flex-1"
    >
      <StatusBar style={isDark ? "light" : "dark"} />
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(insets.top, 16) + 12,
          paddingBottom: Math.max(insets.bottom, 16) + 20,
          paddingHorizontal: 10,
          flexGrow: 1,
          justifyContent: "center",
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        {/* Main Card Container */}
        <View
          key="auth-card-signin"
          style={{
            backgroundColor: isDark ? "#0E1526" : "#FFFFFF",
            borderColor: isDark ? "#121d36" : "#E2E8F0",
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: isDark ? 0.35 : 0.08,
            shadowRadius: 20,
            elevation: 6,
          }}
          className="w-full max-w-[460px] self-center p-4 sm:p-7 rounded-2xl border will-change-variable"
        >
          {/* Header */}
          <AuthHeader title={headerTitle} subtitle={headerSubtitle} />

          {generalError && (
            <View className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
              <Text className="text-red-500 text-xs font-jakarta text-center">
                {generalError}
              </Text>
            </View>
          )}

          {!isSecondFactorRequired ? (
            /* ── Standard Sign-In Form ──────────────────────────────────────── */
            <View className="mt-1">
              <AuthInput
                label="Username or Email"
                placeholder="Enter your username or email"
                value={formData.identifier}
                onChangeText={(val) => handleInputChange("identifier", val)}
                leftIcon={
                  <User size={18} color={isDark ? "#94A3B8" : "#64748B"} />
                }
                autoCapitalize="none"
                autoCorrect={false}
                error={
                  errors.identifier || clerkErrors.fields?.identifier?.message
                }
              />

              <AuthInput
                label="Password"
                placeholder="Enter your password"
                value={formData.password}
                onChangeText={(val) => handleInputChange("password", val)}
                isPassword
                leftIcon={
                  <Lock size={18} color={isDark ? "#94A3B8" : "#64748B"} />
                }
                autoCapitalize="none"
                error={errors.password || clerkErrors.fields?.password?.message}
              />

              {/* Options Row */}
              <View className="flex-row items-center justify-between mt-0.5 mb-4">
                <CheckboxField
                  checked={formData.rememberMe}
                  onCheckedChange={(val) =>
                    handleInputChange("rememberMe", val)
                  }
                  label="Remember me for 7 days"
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Forgot password"
                  onPress={handleForgotPassword}
                  hitSlop={8}
                >
                  <Text
                    style={{ color: "#38BDF8" }}
                    className="text-xs sm:text-sm font-jakarta-medium"
                  >
                    Forgot password?
                  </Text>
                </Pressable>
              </View>

              {/* Sign In Button */}
              <GradientButton
                title="Sign In"
                size="lg"
                loading={isFetching}
                onPress={handleSignIn}
                className="w-full rounded-2xl"
              />

              {/* Social Logins */}
              <AuthSocialButtons
                mode="sign-in"
                onGooglePress={() => handleSocialAuth("Google")}
                onApplePress={() => handleSocialAuth("Apple")}
              />
              {/* Footer */}
              <AuthFooter mode="sign-in" showContactEmail />
            </View>
          ) : (
            /* ── 2FA / Device Trust Verification (Only when 2FA enabled) ────── */
            <View className="mt-1">
              {availableSecondFactors.length > 1 && (
                <View className="mb-3">
                  <Text
                    style={{ color: isDark ? "#94A3B8" : "#64748B" }}
                    className="text-xs font-jakarta-bold tracking-wider uppercase mb-2"
                  >
                    Choose Verification Method
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {availableSecondFactors.map((factor) => {
                      const active = activeMfaMethod === factor.strategy;
                      return (
                        <Pressable
                          key={factor.strategy}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() =>
                            void handleSelectSecondFactorMethod(factor.strategy)
                          }
                          style={{
                            backgroundColor: active
                              ? "#007AFF"
                              : isDark
                                ? "#0F172A"
                                : "#F1F5F9",
                            borderColor: active
                              ? "#007AFF"
                              : isDark
                                ? "#1E293B"
                                : "#CBD5E1",
                          }}
                          className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl border active:opacity-80"
                        >
                          {renderMfaIcon(factor.strategy, active)}
                          <Text
                            style={{
                              color: active
                                ? "#FFFFFF"
                                : isDark
                                  ? "#E2E8F0"
                                  : "#1E293B",
                            }}
                            className="text-xs font-jakarta-semibold"
                          >
                            {factor.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {activeMfaMethod === "backup_code" ? (
                <AuthInput
                  label="Backup Recovery Code"
                  placeholder="Enter 8-character backup code"
                  value={backupCode}
                  onChangeText={(val) => {
                    setBackupCode(val);
                    if (errors.backupCode) {
                      setErrors((prev) => ({
                        ...prev,
                        backupCode: undefined,
                      }));
                    }
                    if (generalError) setGeneralError(null);
                  }}
                  leftIcon={
                    <KeyRound
                      size={18}
                      color={isDark ? "#94A3B8" : "#64748B"}
                    />
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  error={errors.backupCode || clerkErrors.fields?.code?.message}
                />
              ) : (
                <OtpInput
                  title={
                    activeMfaMethod === "totp"
                      ? "Authenticator 6-Digit Code"
                      : activeMfaMethod === "email_code"
                        ? "Enter 6-Digit Email Code"
                        : "Enter 6-Digit SMS Code"
                  }
                  code={mfaOtpCode}
                  editable={!isFetching}
                  onChangeCode={(val) => {
                    setMfaOtpCode(val);
                    if (errors.mfaOtpCode) {
                      setErrors((prev) => ({
                        ...prev,
                        mfaOtpCode: undefined,
                      }));
                    }
                    if (generalError) setGeneralError(null);
                    if (
                      activeMfaMethod === "totp" &&
                      /^\d{6}$/.test(val) &&
                      !isFetching
                    ) {
                      void handleVerifySecondFactor(val);
                    }
                  }}
                  error={errors.mfaOtpCode || clerkErrors.fields?.code?.message}
                  showValidity={activeMfaMethod !== "totp"}
                  showResend={activeMfaMethod !== "totp"}
                  onResend={
                    activeMfaMethod !== "totp"
                      ? handleResendMfaCode
                      : undefined
                  }
                  cooldownSeconds={60}
                />
              )}

              <GradientButton
                title="Verify & Sign In"
                size="lg"
                loading={isFetching}
                onPress={() => void handleVerifySecondFactor()}
                className="w-full rounded-2xl mt-2"
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to sign in"
                onPress={() => void handleResetToCredentials()}
                className="flex-row items-center justify-center py-3 mt-2 active:opacity-70"
              >
                <ChevronLeft
                  size={16}
                  color={isDark ? "#94A3B8" : "#64748B"}
                />
                <Text
                  style={{ color: isDark ? "#94A3B8" : "#64748B" }}
                  className="text-xs sm:text-sm font-jakarta-semibold ml-1"
                >
                  Back to Sign In
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
