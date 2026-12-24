import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { Appearance, Platform } from "react-native";
import { detectDeviceCurrency } from "@/constants/currencies";

export type ThemePreference = "system" | "light" | "dark";
export type WalletLayoutMode = "list" | "stack";
export type TransactionGroupingMode = "grouped" | "compact";
export type AndroidFontPreference = "inter" | "system";

export function normalizeAndroidFont(value: unknown): AndroidFontPreference {
  return value === "system" ? "system" : "inter";
}

export function normalizeWalletLayout(value: unknown): WalletLayoutMode {
  return value === "stack" ? "stack" : "list";
}

export function normalizeTransactionGrouping(
  value: unknown,
): TransactionGroupingMode {
  return value === "compact" ? "compact" : "grouped";
}

export interface NotificationChannels {
  spendingAlerts: boolean;
  budgetWarnings: boolean;
  weeklyDigest: boolean;
}

export const MIN_GLASS_BLUR_INTENSITY = 10;
export const MAX_GLASS_BLUR_INTENSITY = 100;
export const DEFAULT_GLASS_BLUR_INTENSITY = 65;
export const DEFAULT_NAVBAR_BLUR_INTENSITY = 65;

export function clampGlassBlurIntensity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_GLASS_BLUR_INTENSITY;
  }
  return Math.round(
    Math.min(MAX_GLASS_BLUR_INTENSITY, Math.max(MIN_GLASS_BLUR_INTENSITY, value)),
  );
}

export interface UserPreferences {
  biometricEnabled: boolean;
  themeMode: ThemePreference;
  currencyCode: string;
  currencyAutoDetected: boolean;
  pushEnabled: boolean;
  hasSeenNotificationPrompt: boolean;
  notificationChannels: NotificationChannels;
  glassBlurIntensity: number;
  navbarBlurIntensity: number;
  walletLayout: WalletLayoutMode;
  includeTransactionTime: boolean;
  transactionGrouping: TransactionGroupingMode;
  androidFont: AndroidFontPreference;
}

/**
 * Fintech/UPI-style grace window (Google Pay / Paytm pattern):
 * If the user unlocked recently and immediately closes & reopens the app,
 * do not re-prompt until this grace duration has elapsed.
 */
export const BIOMETRIC_UNLOCK_GRACE_MS = 60_000;

const PREFS_KEY = "wealthflow_preferences_v1";
const BIOMETRIC_SECURE_KEY = "wealthflow_biometric_lock_v1";
const BIOMETRIC_LAST_UNLOCK_KEY = "wealthflow_biometric_last_unlock_v1";

function createDefaultPreferences(): UserPreferences {
  const detected = detectDeviceCurrency();
  return {
    biometricEnabled: false,
    themeMode: "system",
    currencyCode: detected.currency.code,
    currencyAutoDetected: true,
    pushEnabled: false,
    hasSeenNotificationPrompt: false,
    notificationChannels: {
      spendingAlerts: true,
      budgetWarnings: true,
      weeklyDigest: true,
    },
    glassBlurIntensity: DEFAULT_GLASS_BLUR_INTENSITY,
    navbarBlurIntensity: DEFAULT_NAVBAR_BLUR_INTENSITY,
    walletLayout: "list",
    includeTransactionTime: false,
    transactionGrouping: "grouped",
    androidFont: "inter",
  };
}

let currentPrefs: UserPreferences = createDefaultPreferences();
let hydrated = false;
let hydratePromise: Promise<UserPreferences> | null = null;
let sessionBiometricUnlocked = false;
let lastUnlockedAtMs = 0;
let secureReadFailed = false;

type PrefListener = (prefs: UserPreferences) => void;
const listeners = new Set<PrefListener>();

type LockListener = (unlocked: boolean) => void;
const lockListeners = new Set<LockListener>();

function notifyPrefs() {
  listeners.forEach((fn) => {
    try {
      fn(currentPrefs);
    } catch (e) {
      console.warn("[Preferences] Listener error:", e);
    }
  });
}

function notifyLock() {
  lockListeners.forEach((fn) => {
    try {
      fn(sessionBiometricUnlocked);
    } catch (e) {
      console.warn("[BiometricLock] Listener error:", e);
    }
  });
}

export function applyThemePreference(mode: ThemePreference): void {
  try {
    Appearance.setColorScheme(mode === "system" ? "unspecified" : mode);
  } catch (e) {
    console.warn("[Preferences] Unable to update color scheme:", e);
  }
}

type SecureReadResult = { ok: true; value: string | null } | { ok: false };

async function readSecureItem(key: string): Promise<SecureReadResult> {
  try {
    if (Platform.OS === "web") {
      return { ok: true, value: await AsyncStorage.getItem(key) };
    }
    return { ok: true, value: await SecureStore.getItemAsync(key) };
  } catch (e) {
    console.warn(`[Preferences] Failed to read ${key}:`, e);
    return { ok: false };
  }
}

async function writeSecureItem(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch (e) {
    console.warn(`[Preferences] Failed to persist ${key}:`, e);
  }
}

export function isWithinBiometricGraceWindow(
  timestampMs = lastUnlockedAtMs,
): boolean {
  if (timestampMs <= 0) return false;
  const elapsed = Date.now() - timestampMs;
  return elapsed >= 0 && elapsed < BIOMETRIC_UNLOCK_GRACE_MS;
}

export async function hydratePreferences(): Promise<UserPreferences> {
  if (hydrated) return currentPrefs;
  if (hydratePromise) return hydratePromise;

  hydratePromise = (async () => {
    const defaults = createDefaultPreferences();
    try {
      const [rawPrefs, bioResult, lastUnlockResult] = await Promise.all([
        AsyncStorage.getItem(PREFS_KEY).catch(() => null),
        readSecureItem(BIOMETRIC_SECURE_KEY),
        readSecureItem(BIOMETRIC_LAST_UNLOCK_KEY),
      ]);

      let parsed: Partial<UserPreferences> = {};
      if (rawPrefs) {
        try {
          parsed = JSON.parse(rawPrefs) as Partial<UserPreferences>;
        } catch {
          parsed = {};
        }
      }

      if (!bioResult.ok) {
        // Fail closed: keep lock engaged until secure storage can be read or user signs out.
        secureReadFailed = true;
        lastUnlockedAtMs = 0;
        sessionBiometricUnlocked = false;
        currentPrefs = {
          ...defaults,
          ...parsed,
          biometricEnabled: true,
          glassBlurIntensity: clampGlassBlurIntensity(
            parsed.glassBlurIntensity,
          ),
          navbarBlurIntensity: clampGlassBlurIntensity(
            parsed.navbarBlurIntensity,
          ),
          walletLayout: normalizeWalletLayout(parsed.walletLayout),
          includeTransactionTime: Boolean(parsed.includeTransactionTime),
          transactionGrouping: normalizeTransactionGrouping(
            parsed.transactionGrouping,
          ),
          androidFont: normalizeAndroidFont(parsed.androidFont),
          notificationChannels: {
            ...defaults.notificationChannels,
            ...(parsed.notificationChannels ?? {}),
          },
        };
      } else {
        secureReadFailed = false;
        const bioEnabled = bioResult.value === "true";
        const parsedLastUnlock =
          lastUnlockResult.ok && lastUnlockResult.value
            ? Number(lastUnlockResult.value)
            : 0;
        lastUnlockedAtMs = Number.isFinite(parsedLastUnlock)
          ? parsedLastUnlock
          : 0;

        currentPrefs = {
          ...defaults,
          ...parsed,
          biometricEnabled: bioEnabled,
          glassBlurIntensity: clampGlassBlurIntensity(
            parsed.glassBlurIntensity,
          ),
          navbarBlurIntensity: clampGlassBlurIntensity(
            parsed.navbarBlurIntensity,
          ),
          walletLayout: normalizeWalletLayout(parsed.walletLayout),
          includeTransactionTime: Boolean(parsed.includeTransactionTime),
          transactionGrouping: normalizeTransactionGrouping(
            parsed.transactionGrouping,
          ),
          androidFont: normalizeAndroidFont(parsed.androidFont),
          notificationChannels: {
            ...defaults.notificationChannels,
            ...(parsed.notificationChannels ?? {}),
          },
        };

        sessionBiometricUnlocked =
          !bioEnabled || isWithinBiometricGraceWindow(lastUnlockedAtMs);
      }

      applyThemePreference(currentPrefs.themeMode);
    } catch (e) {
      console.warn("[Preferences] Failed to hydrate:", e);
      secureReadFailed = true;
      lastUnlockedAtMs = 0;
      sessionBiometricUnlocked = false;
      currentPrefs = { ...defaults, biometricEnabled: true };
    } finally {
      hydrated = true;
      notifyPrefs();
      notifyLock();
    }
    return currentPrefs;
  })();

  return hydratePromise;
}

export async function retryHydratePreferences(): Promise<UserPreferences> {
  hydrated = false;
  hydratePromise = null;
  return hydratePreferences();
}

export async function updatePreferences(
  patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
  if (!hydrated) {
    await hydratePreferences();
  }

  const next: UserPreferences = {
    ...currentPrefs,
    ...patch,
    glassBlurIntensity:
      patch.glassBlurIntensity !== undefined
        ? clampGlassBlurIntensity(patch.glassBlurIntensity)
        : currentPrefs.glassBlurIntensity,
    navbarBlurIntensity:
      patch.navbarBlurIntensity !== undefined
        ? clampGlassBlurIntensity(patch.navbarBlurIntensity)
        : currentPrefs.navbarBlurIntensity,
    walletLayout:
      patch.walletLayout !== undefined
        ? normalizeWalletLayout(patch.walletLayout)
        : currentPrefs.walletLayout,
    transactionGrouping:
      patch.transactionGrouping !== undefined
        ? normalizeTransactionGrouping(patch.transactionGrouping)
        : currentPrefs.transactionGrouping,
    androidFont:
      patch.androidFont !== undefined
        ? normalizeAndroidFont(patch.androidFont)
        : currentPrefs.androidFont,
    notificationChannels: {
      ...currentPrefs.notificationChannels,
      ...(patch.notificationChannels ?? {}),
    },
  };

  if (patch.themeMode && patch.themeMode !== currentPrefs.themeMode) {
    applyThemePreference(patch.themeMode);
  }

  if (typeof patch.biometricEnabled === "boolean") {
    await writeSecureItem(
      BIOMETRIC_SECURE_KEY,
      patch.biometricEnabled ? "true" : "false",
    );
    if (patch.biometricEnabled) {
      lastUnlockedAtMs = Date.now();
      void writeSecureItem(BIOMETRIC_LAST_UNLOCK_KEY, String(lastUnlockedAtMs));
    } else {
      lastUnlockedAtMs = 0;
      void writeSecureItem(BIOMETRIC_LAST_UNLOCK_KEY, "0");
    }
    sessionBiometricUnlocked = true;
    notifyLock();
  }

  currentPrefs = next;
  notifyPrefs();

  try {
    const serializable = {
      themeMode: next.themeMode,
      currencyCode: next.currencyCode,
      currencyAutoDetected: next.currencyAutoDetected,
      pushEnabled: next.pushEnabled,
      hasSeenNotificationPrompt: next.hasSeenNotificationPrompt,
      notificationChannels: next.notificationChannels,
      glassBlurIntensity: next.glassBlurIntensity,
      navbarBlurIntensity: next.navbarBlurIntensity,
      walletLayout: next.walletLayout,
      includeTransactionTime: next.includeTransactionTime,
      transactionGrouping: next.transactionGrouping,
      androidFont: next.androidFont,
    };
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(serializable));
  } catch (e) {
    console.warn("[Preferences] Failed to save preferences:", e);
  }

  return currentPrefs;
}

export function setSessionBiometricUnlocked(unlocked: boolean): void {
  if (unlocked) {
    lastUnlockedAtMs = Date.now();
    void writeSecureItem(BIOMETRIC_LAST_UNLOCK_KEY, String(lastUnlockedAtMs));
  }
  if (sessionBiometricUnlocked === unlocked) return;
  sessionBiometricUnlocked = unlocked;
  notifyLock();
}

export function clearBiometricGraceWindow(): void {
  lastUnlockedAtMs = 0;
  void writeSecureItem(BIOMETRIC_LAST_UNLOCK_KEY, "0");
  sessionBiometricUnlocked = false;
  notifyLock();
}

export function getSessionBiometricUnlocked(): boolean {
  return sessionBiometricUnlocked;
}

export function usePreferences(): {
  prefs: UserPreferences;
  hydrated: boolean;
  update: (patch: Partial<UserPreferences>) => Promise<UserPreferences>;
} {
  const [prefs, setPrefs] = useState<UserPreferences>(currentPrefs);
  const [isReady, setIsReady] = useState<boolean>(hydrated);

  useEffect(() => {
    let active = true;
    function onChange(next: UserPreferences) {
      setPrefs(next);
      setIsReady(true);
    }
    listeners.add(onChange);

    // Always sync from hydratePreferences() (returns immediately when already hydrated)
    // so any update completing between render and effect is never missed.
    hydratePreferences().then((loaded) => {
      if (!active) return;
      setPrefs(loaded);
      setIsReady(true);
    });

    return () => {
      active = false;
      listeners.delete(onChange);
    };
  }, []);

  return { prefs, hydrated: isReady, update: updatePreferences };
}

export function useBiometricSessionLock(): {
  biometricEnabled: boolean;
  isUnlocked: boolean;
  hydrated: boolean;
  secureReadFailed: boolean;
  setUnlocked: (unlocked: boolean) => void;
  retryHydrate: () => Promise<UserPreferences>;
} {
  const { prefs, hydrated: isReady } = usePreferences();
  const [isUnlocked, setIsUnlocked] = useState<boolean>(
    sessionBiometricUnlocked,
  );

  useEffect(() => {
    function onLockChange(next: boolean) {
      setIsUnlocked(next);
    }
    lockListeners.add(onLockChange);
    return () => {
      lockListeners.delete(onLockChange);
    };
  }, []);

  return {
    biometricEnabled: prefs.biometricEnabled,
    isUnlocked,
    hydrated: isReady,
    secureReadFailed,
    setUnlocked: setSessionBiometricUnlocked,
    retryHydrate: retryHydratePreferences,
  };
}
