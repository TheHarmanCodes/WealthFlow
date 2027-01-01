import { requireOptionalNativeModule } from "expo";
import { NavigationBar } from "expo-navigation-bar";
import { usePathname, useSegments } from "expo-router";
import { StatusBar, type StatusBarStyle } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform, useColorScheme } from "react-native";
import { usePreferences, type ThemePreference } from "@/lib/preferences";

export type ResolvedSystemBarStyle = "light" | "dark";

export interface SystemBarOverride {
  id: string;
  statusBarStyle?: ResolvedSystemBarStyle;
  navigationBarStyle?: ResolvedSystemBarStyle;
}

interface SystemBarsContextValue {
  resolvedColorScheme: "light" | "dark";
  statusBarStyle: ResolvedSystemBarStyle;
  navigationBarStyle: ResolvedSystemBarStyle;
  setOverride: (override: SystemBarOverride) => void;
  removeOverride: (id: string) => void;
  requestResync: () => void;
}

const SystemBarsContext = createContext<SystemBarsContextValue | null>(null);

interface NativeNavigationBarModule {
  setStyle?: (style: string) => Promise<void>;
}

const nativeNavigationBar =
  Platform.OS === "android"
    ? requireOptionalNativeModule<NativeNavigationBarModule>(
        "ExpoNavigationBar",
      )
    : null;

export function resolveEffectiveColorScheme(
  themeMode: ThemePreference,
  osColorScheme: ReturnType<typeof useColorScheme>,
): "light" | "dark" {
  if (themeMode === "dark") return "dark";
  if (themeMode === "light") return "light";
  return osColorScheme === "dark" ? "dark" : "light";
}

function applyNativeSystemBars(
  statusBarStyle: ResolvedSystemBarStyle,
  navigationBarStyle: ResolvedSystemBarStyle,
  colorScheme: "light" | "dark",
) {
  try {
    StatusBar.setStyle(statusBarStyle as StatusBarStyle, false);
  } catch {
    // Ignore on unsupported runtimes
  }

  if (Platform.OS === "android") {
    try {
      NavigationBar.setStyle(navigationBarStyle);
      // Force native call even if NavigationBar.android.js JS cache thinks style is unchanged
      // (Android Dialog dismiss, Camera/PhotoPicker, or Oreo window focus changes can clear native flags).
      void nativeNavigationBar?.setStyle?.(navigationBarStyle)?.catch(() => {});
    } catch {
      // Ignore if native module unavailable
    }
  }

  if (Platform.OS === "android" || Platform.OS === "ios") {
    const rootBg = colorScheme === "dark" ? "#000000" : "#FFFFFF";
    void SystemUI.setBackgroundColorAsync(rootBg).catch(() => {});
  }
}

export function SystemBarsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { prefs, hydrated } = usePreferences();
  const osColorScheme = useColorScheme();
  const [overrides, setOverrides] = useState<SystemBarOverride[]>([]);
  const [resyncNonce, setResyncNonce] = useState(0);

  const resolvedColorScheme = resolveEffectiveColorScheme(
    prefs.themeMode,
    osColorScheme,
  );
  const baseStyle: ResolvedSystemBarStyle =
    resolvedColorScheme === "dark" ? "light" : "dark";

  let effectiveStatusBarStyle = baseStyle;
  let effectiveNavigationBarStyle = baseStyle;
  for (let i = overrides.length - 1; i >= 0; i -= 1) {
    const entry = overrides[i];
    if (
      effectiveStatusBarStyle === baseStyle &&
      entry.statusBarStyle != null
    ) {
      effectiveStatusBarStyle = entry.statusBarStyle;
    }
    if (
      effectiveNavigationBarStyle === baseStyle &&
      entry.navigationBarStyle != null
    ) {
      effectiveNavigationBarStyle = entry.navigationBarStyle;
    }
  }

  const setOverride = useCallback((override: SystemBarOverride) => {
    setOverrides((prev) => {
      const idx = prev.findIndex((item) => item.id === override.id);
      if (idx >= 0) {
        const current = prev[idx];
        if (
          current.statusBarStyle === override.statusBarStyle &&
          current.navigationBarStyle === override.navigationBarStyle
        ) {
          return prev;
        }
        const next = prev.slice();
        next[idx] = override;
        return next;
      }
      return [...prev, override];
    });
  }, []);

  const removeOverride = useCallback((id: string) => {
    setOverrides((prev) => {
      if (!prev.some((item) => item.id === id)) return prev;
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const requestResync = useCallback(() => {
    setResyncNonce((n) => n + 1);
  }, []);

  const value = useMemo<SystemBarsContextValue>(
    () => ({
      resolvedColorScheme,
      statusBarStyle: effectiveStatusBarStyle,
      navigationBarStyle: effectiveNavigationBarStyle,
      setOverride,
      removeOverride,
      requestResync,
    }),
    [
      resolvedColorScheme,
      effectiveStatusBarStyle,
      effectiveNavigationBarStyle,
      setOverride,
      removeOverride,
      requestResync,
    ],
  );

  return (
    <SystemBarsContext.Provider value={value}>
      {children}
      <SystemBarsControllerInner
        hydrated={hydrated}
        resolvedColorScheme={resolvedColorScheme}
        statusBarStyle={effectiveStatusBarStyle}
        navigationBarStyle={effectiveNavigationBarStyle}
        resyncNonce={resyncNonce}
      />
    </SystemBarsContext.Provider>
  );
}

function SystemBarsControllerInner({
  hydrated,
  resolvedColorScheme,
  statusBarStyle,
  navigationBarStyle,
  resyncNonce,
}: {
  hydrated: boolean;
  resolvedColorScheme: "light" | "dark";
  statusBarStyle: ResolvedSystemBarStyle;
  navigationBarStyle: ResolvedSystemBarStyle;
  resyncNonce: number;
}) {
  const pathname = usePathname();
  const segments = useSegments();
  const segmentKey = segments.join("/");
  const delayedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const syncWithSafetyTicks = useCallback(() => {
    applyNativeSystemBars(statusBarStyle, navigationBarStyle, resolvedColorScheme);

    if (Platform.OS !== "android") return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      applyNativeSystemBars(
        statusBarStyle,
        navigationBarStyle,
        resolvedColorScheme,
      );
    });

    if (delayedTimerRef.current !== null) {
      clearTimeout(delayedTimerRef.current);
    }
    // Safety pass after Android Dialog/Activity transition settles (Oreo API 26-27 & API 35)
    delayedTimerRef.current = setTimeout(() => {
      applyNativeSystemBars(
        statusBarStyle,
        navigationBarStyle,
        resolvedColorScheme,
      );
    }, 90);
  }, [statusBarStyle, navigationBarStyle, resolvedColorScheme]);

  // Apply immediately when theme, hydration, route, overrides, or explicit resync change
  useEffect(() => {
    syncWithSafetyTicks();
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (delayedTimerRef.current !== null) {
        clearTimeout(delayedTimerRef.current);
        delayedTimerRef.current = null;
      }
    };
  }, [hydrated, pathname, segmentKey, resyncNonce, syncWithSafetyTicks]);

  // Re-apply when returning from background, Camera, Photo Picker, OAuth, or BiometricPrompt
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        syncWithSafetyTicks();
      }
    });
    return () => sub.remove();
  }, [syncWithSafetyTicks]);

  return (
    <>
      <StatusBar style={statusBarStyle} animated={false} />
      {Platform.OS === "android" && (
        <NavigationBar style={navigationBarStyle} />
      )}
    </>
  );
}

/**
 * Temporarily overrides the status bar and/or Android navigation bar icon contrast
 * while `active` is true (for dimmed backdrops, dark cameras/scanners, or locked overlays),
 * then strictly restores the underlying screen style on dismiss or unmount.
 */
export function useSystemBarOverride({
  id,
  active,
  statusBarStyle,
  navigationBarStyle,
}: {
  id: string;
  active: boolean;
  statusBarStyle?: ResolvedSystemBarStyle;
  navigationBarStyle?: ResolvedSystemBarStyle;
}) {
  const ctx = useContext(SystemBarsContext);

  useEffect(() => {
    if (!ctx) return;
    if (active) {
      ctx.setOverride({ id, statusBarStyle, navigationBarStyle });
    } else {
      ctx.removeOverride(id);
    }
    return () => {
      ctx.removeOverride(id);
    };
  }, [ctx, id, active, statusBarStyle, navigationBarStyle]);
}

export function useResolvedColorScheme(): "light" | "dark" {
  const ctx = useContext(SystemBarsContext);
  const osColorScheme = useColorScheme();
  if (ctx) return ctx.resolvedColorScheme;
  return osColorScheme === "dark" ? "dark" : "light";
}

/**
 * Triggers a SystemBarsController re-sync whenever a full-screen Modal opens or closes,
 * ensuring Android Activity & Dialog window flags never drift across Dialog lifecycles.
 */
export function useSystemBarSyncOnVisibility(visible: boolean) {
  const ctx = useContext(SystemBarsContext);
  const prevVisibleRef = useRef(visible);

  useEffect(() => {
    if (!ctx) return;
    if (visible !== prevVisibleRef.current || visible) {
      ctx.requestResync();
    }
    prevVisibleRef.current = visible;
    return () => {
      if (prevVisibleRef.current) {
        ctx.requestResync();
      }
    };
  }, [ctx, visible]);
}
