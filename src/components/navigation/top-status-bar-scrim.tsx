import { LinearGradient } from "expo-linear-gradient";
import React from "react";

const SCRIM_LOCATIONS = [0, 0.42, 0.76, 1] as const;

interface TopStatusBarScrimProps {
  height: number;
  isDark: boolean;
  lightSurfaceRgb?: string;
}

/**
 * Subtle top-edge gradient scrim behind edge-to-edge transparent status bar
 * so scrolled cards do not reduce icon contrast in Light or Dark Mode.
 */
export function TopStatusBarScrim({
  height,
  isDark,
  lightSurfaceRgb = "242, 242, 247",
}: TopStatusBarScrimProps) {
  const colors = isDark
    ? ([
        "rgba(0, 0, 0, 0.86)",
        "rgba(0, 0, 0, 0.50)",
        "rgba(0, 0, 0, 0.14)",
        "rgba(0, 0, 0, 0)",
      ] as const)
    : ([
        `rgba(${lightSurfaceRgb}, 0.90)`,
        `rgba(${lightSurfaceRgb}, 0.54)`,
        `rgba(${lightSurfaceRgb}, 0.16)`,
        `rgba(${lightSurfaceRgb}, 0)`,
      ] as const);

  return (
    <LinearGradient
      pointerEvents="none"
      colors={colors}
      locations={SCRIM_LOCATIONS}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height,
        zIndex: 900,
      }}
    />
  );
}
