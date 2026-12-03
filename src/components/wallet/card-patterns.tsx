import React, { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import type { WalletPatternId } from "@/lib/wallet-store";

interface CardPatternOverlayProps {
  patternId?: WalletPatternId;
  foreground?: "light" | "dark";
  isBrightOrGold?: boolean;
  isSwatch?: boolean;
}

const DOT_POSITIONS: [number, number, number][] = [];
for (let row = 0; row < 8; row++) {
  for (let col = 0; col < 14; col++) {
    const x = 14 + col * 25 + (row % 2 === 1 ? 12 : 0);
    const y = 14 + row * 26;
    const dx = (x - 270) / 270;
    const dy = (y - 60) / 160;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const r = Math.max(1.1, 2.5 - dist * 1.15);
    DOT_POSITIONS.push([x, y, Number(r.toFixed(2))]);
  }
}

export function CardPatternOverlay({
  patternId = "none",
  foreground = "light",
  isBrightOrGold = false,
  isSwatch = false,
}: CardPatternOverlayProps) {
  if (!patternId || patternId === "none") return null;

  const isLightForeground = foreground === "light";
  const ink = isLightForeground ? "#FFFFFF" : "#1D1D1F";
  const baseOpacity = isSwatch
    ? isLightForeground
      ? 0.24
      : 0.2
    : isLightForeground
      ? 0.13
      : 0.095;

  const tigerFill = isBrightOrGold ? "#000000" : "#FFFFFF";
  const tigerOpacity = isSwatch
    ? isBrightOrGold
      ? 0.34
      : 0.24
    : isBrightOrGold
      ? 0.22
      : 0.11;

  return (
    <View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={StyleSheet.absoluteFill}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 360 214"
        preserveAspectRatio="xMidYMid slice"
      >
        {patternId === "tiger" && (
          <G fill={tigerFill} opacity={tigerOpacity}>
            {/* Left staggered column of tapered, flame-like tiger stripes */}
            <Path d="M-6 18 C24 12, 62 18, 88 30 C56 32, 22 30, -6 32 Z" />
            <Path d="M-6 58 C30 50, 68 58, 108 76 C78 74, 52 70, 32 72 C56 78, 82 88, 102 98 C66 94, 28 84, -6 76 Z" />
            <Path d="M-4 114 C28 106, 66 114, 96 130 C64 132, 30 128, -4 128 Z" />
            <Path d="M-6 156 C26 148, 60 156, 92 174 C68 172, 46 168, 28 170 C48 178, 70 188, 86 198 C52 192, 20 182, -6 172 Z" />
            <Path d="M14 204 C44 196, 78 200, 106 212 C74 214, 42 214, 14 204 Z" />

            {/* Center staggered column */}
            <Path d="M122 -4 C144 12, 178 22, 212 18 C184 30, 152 28, 122 10 Z" />
            <Path d="M118 44 C156 32, 202 38, 238 56 C204 54, 178 52, 156 54 C180 60, 206 68, 226 78 C188 74, 148 64, 118 44 Z" />
            <Path d="M130 96 C168 84, 208 92, 242 108 C206 112, 166 108, 130 96 Z" />
            <Path d="M114 138 C154 126, 198 134, 236 152 C202 150, 176 146, 154 148 C178 156, 204 166, 224 176 C184 170, 144 156, 114 138 Z" />
            <Path d="M134 188 C168 178, 204 184, 234 200 C198 202, 164 198, 134 188 Z" />

            {/* Right staggered column */}
            <Path d="M264 18 C298 6, 336 12, 366 26 C336 28, 298 26, 264 18 Z" />
            <Path d="M246 58 C286 44, 328 50, 366 64 L366 80 C332 70, 304 68, 282 70 C310 78, 338 86, 366 96 C322 92, 280 78, 246 58 Z" />
            <Path d="M262 114 C298 102, 334 108, 366 122 C334 126, 298 124, 262 114 Z" />
            <Path d="M248 154 C286 142, 326 148, 366 164 L366 176 C334 168, 306 164, 286 166 C312 174, 338 184, 364 194 C320 188, 280 174, 248 154 Z" />
            <Path d="M270 202 C302 192, 336 196, 366 208 C334 214, 300 212, 270 202 Z" />
          </G>
        )}

        {patternId === "camo" && (
          <G opacity={baseOpacity}>
            <Path
              d="M-20 40 C25 10, 75 25, 95 62 C115 98, 68 128, 30 120 C-10 112, -35 72, -20 40 Z"
              fill={ink}
            />
            <Path
              d="M118 -12 C168 -18, 212 18, 204 60 C196 98, 152 108, 122 86 C94 64, 88 12, 118 -12 Z"
              fill={ink}
              opacity={0.72}
            />
            <Path
              d="M235 28 C275 8, 338 14, 368 55 C392 88, 372 145, 326 142 C282 138, 260 110, 240 84 C222 60, 212 40, 235 28 Z"
              fill={ink}
              opacity={0.85}
            />
            <Path
              d="M42 138 C86 122, 138 140, 152 178 C166 216, 124 236, 76 226 C34 218, 14 154, 42 138 Z"
              fill={ink}
              opacity={0.68}
            />
            <Path
              d="M174 108 C215 92, 265 112, 276 154 C286 192, 248 225, 204 214 C162 204, 142 126, 174 108 Z"
              fill={ink}
              opacity={0.9}
            />
            <Path
              d="M292 152 C328 138, 372 158, 378 194 C384 224, 338 232, 302 216 C272 202, 268 164, 292 152 Z"
              fill={ink}
              opacity={0.62}
            />
          </G>
        )}

        {patternId === "topographic" && (
          <G
            fill="none"
            stroke={ink}
            strokeLinecap="round"
            opacity={baseOpacity}
          >
            <Path
              d="M-30 56 C30 22, 85 88, 148 56 C210 24, 245 -18, 325 14 C355 26, 376 42, 390 52"
              strokeWidth={1.6}
            />
            <Path
              d="M-30 92 C42 52, 98 122, 165 84 C228 48, 266 12, 342 46 C365 56, 380 68, 392 78"
              strokeWidth={1.5}
            />
            <Path
              d="M-24 132 C55 88, 110 156, 184 114 C248 76, 286 44, 358 82 C376 92, 386 102, 395 112"
              strokeWidth={1.4}
            />
            <Path
              d="M-18 176 C62 128, 126 190, 202 146 C264 110, 302 82, 372 124"
              strokeWidth={1.35}
            />
            <Path
              d="M12 220 C84 176, 148 216, 224 176 C284 144, 322 124, 382 164"
              strokeWidth={1.25}
            />
            <Path
              d="M204 28 C236 10, 288 18, 300 50 C312 80, 272 104, 232 94 C196 84, 178 46, 204 28 Z"
              strokeWidth={1.35}
            />
            <Path
              d="M226 42 C246 30, 274 36, 280 54 C286 70, 262 82, 240 76 C222 70, 214 52, 226 42 Z"
              strokeWidth={1.2}
            />
          </G>
        )}

        {patternId === "waves" && (
          <G fill="none" stroke={ink} opacity={baseOpacity}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
              const r = 46 + i * 24;
              return (
                <Circle
                  key={i}
                  cx={326}
                  cy={28}
                  r={r}
                  strokeWidth={1.25}
                />
              );
            })}
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const r = 40 + i * 26;
              return (
                <Circle
                  key={`l_${i}`}
                  cx={28}
                  cy={196}
                  r={r}
                  strokeWidth={1.1}
                  opacity={0.7}
                />
              );
            })}
          </G>
        )}

        {patternId === "dots" && (
          <G fill={ink} opacity={baseOpacity * 1.15}>
            {DOT_POSITIONS.map(([cx, cy, r], idx) => (
              <Circle key={idx} cx={cx} cy={cy} r={r} />
            ))}
          </G>
        )}

        {patternId === "carbon" && (
          <G fill="none" stroke={ink} strokeWidth={1.4} opacity={baseOpacity}>
            {Array.from({ length: 24 }, (_, idx) => {
              const x = idx * 24 - 180;
              return (
                <Path
                  key={`a_${idx}`}
                  d={`M${x} 220 L${x + 220} -6`}
                />
              );
            })}
            {Array.from({ length: 24 }, (_, idx) => {
              const x = idx * 24 - 180;
              return (
                <Path
                  key={`b_${idx}`}
                  d={`M${x} -6 L${x + 220} 220`}
                  opacity={0.55}
                />
              );
            })}
          </G>
        )}
      </Svg>
    </View>
  );
}

export function HeroCornerPattern({ isDark }: { isDark: boolean }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `hero_corner_${uid}`;
  const strokeTint = isDark ? "#FFFFFF" : "#1D1D1F";
  const layerOpacity = isDark ? 0.09 : 0.07;

  return (
    <View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        width: 224,
        height: 156,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 224 156">
        <Defs>
          <RadialGradient
            id={gradId}
            cx="192"
            cy="24"
            rx="156"
            ry="124"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={strokeTint} stopOpacity="1" />
            <Stop offset="0.55" stopColor={strokeTint} stopOpacity="0.48" />
            <Stop offset="1" stopColor={strokeTint} stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <G opacity={layerOpacity}>
          {/* Concentric orbital arcs anchored behind the top-right toggle */}
          {[32, 54, 78, 104, 132, 160].map((r) => (
            <Circle
              key={r}
              cx={192}
              cy={24}
              r={r}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={1.2}
            />
          ))}

          {/* Subtle constellation micro-nodes along the orbital paths */}
          <Circle cx={154} cy={38} r={2.3} fill={`url(#${gradId})`} />
          <Circle cx={138} cy={62} r={1.8} fill={`url(#${gradId})`} />
          <Circle cx={176} cy={76} r={2.2} fill={`url(#${gradId})`} />
          <Circle cx={118} cy={36} r={1.7} fill={`url(#${gradId})`} />
          <Circle cx={152} cy={98} r={1.9} fill={`url(#${gradId})`} />
          <Circle cx={94} cy={72} r={1.5} fill={`url(#${gradId})`} />
          <Circle cx={188} cy={102} r={1.8} fill={`url(#${gradId})`} />
        </G>
      </Svg>
    </View>
  );
}
