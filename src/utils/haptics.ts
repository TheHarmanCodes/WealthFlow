import * as Haptics from "expo-haptics";
import { Platform, Vibration } from "react-native";

/**
 * Synchronous in-memory cache of the active user's haptics preference.
 * Default is ON (true). Hydrated from wealthflow.db (user_settings.haptics_enabled)
 * whenever the signed-in Clerk user changes, and updated optimistically on toggle.
 */
let _hapticsEnabled = true;

export function getHapticsEnabled(): boolean {
  return _hapticsEnabled;
}

export function setHapticsEnabledCache(enabled: boolean): void {
  _hapticsEnabled = Boolean(enabled);
}

export const ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle;
export const NotificationFeedbackType = Haptics.NotificationFeedbackType;

export function hapticSelection(): void {
  if (!_hapticsEnabled || Platform.OS === "web") return;
  try {
    void Haptics.selectionAsync().catch(() => {});
  } catch {
    // Ignore on devices/simulators without vibrator hardware
  }
}

export function hapticImpact(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  if (!_hapticsEnabled || Platform.OS === "web") return;
  try {
    void Haptics.impactAsync(style).catch(() => {});
  } catch {
    // Ignore on devices/simulators without vibrator hardware
  }
}

export function hapticLight(): void {
  hapticImpact(Haptics.ImpactFeedbackStyle.Light);
}

export function hapticMedium(): void {
  hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
}

export function hapticHeavy(): void {
  hapticImpact(Haptics.ImpactFeedbackStyle.Heavy);
}

export function hapticNotification(
  type: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success,
): void {
  if (!_hapticsEnabled || Platform.OS === "web") return;
  try {
    void Haptics.notificationAsync(type).catch(() => {});
  } catch {
    // Ignore on devices/simulators without vibrator hardware
  }
}

export function hapticSuccess(): void {
  hapticNotification(Haptics.NotificationFeedbackType.Success);
}

export function hapticWarning(): void {
  hapticNotification(Haptics.NotificationFeedbackType.Warning);
}

export function hapticError(): void {
  hapticNotification(Haptics.NotificationFeedbackType.Error);
}

export function vibrate(
  pattern?: number | number[],
  repeat?: boolean,
): void {
  if (!_hapticsEnabled || Platform.OS === "web") return;
  try {
    Vibration.vibrate(pattern, repeat);
  } catch {
    // Ignore on devices/simulators without vibrator hardware
  }
}

/**
 * Drop-in compatible namespace object matching expo-haptics' API shape so every
 * call site passes through the 0ms synchronous cache gate without async DB reads.
 */
export const HapticsController = {
  selectionAsync: async (): Promise<void> => {
    if (!_hapticsEnabled || Platform.OS === "web") return;
    try {
      await Haptics.selectionAsync();
    } catch {
      // Ignore on devices/simulators without vibrator hardware
    }
  },
  impactAsync: async (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
  ): Promise<void> => {
    if (!_hapticsEnabled || Platform.OS === "web") return;
    try {
      await Haptics.impactAsync(style);
    } catch {
      // Ignore on devices/simulators without vibrator hardware
    }
  },
  notificationAsync: async (
    type: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success,
  ): Promise<void> => {
    if (!_hapticsEnabled || Platform.OS === "web") return;
    try {
      await Haptics.notificationAsync(type);
    } catch {
      // Ignore on devices/simulators without vibrator hardware
    }
  },
  ImpactFeedbackStyle: Haptics.ImpactFeedbackStyle,
  NotificationFeedbackType: Haptics.NotificationFeedbackType,
};
