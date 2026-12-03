import React, { useId } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import type { WalletBrandId } from "@/lib/wallet-store";

interface BrandIconProps {
  brandId: WalletBrandId;
  customLogoUri?: string;
  size?: number;
  variant?: "card" | "badge";
  foreground?: "light" | "dark";
}

export function EmvChipSvg({
  size = 38,
  tone = "gold",
}: {
  size?: number;
  tone?: "gold" | "silver";
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `chip_${uid}`;
  const width = size;
  const height = Math.round(size * 0.74);

  const stops =
    tone === "gold"
      ? ["#FDE68A", "#F59E0B", "#B45309"]
      : ["#F4F4F5", "#D4D4D8", "#71717A"];
  const lineStroke =
    tone === "gold" ? "rgba(120, 53, 15, 0.55)" : "rgba(39, 39, 42, 0.45)";

  return (
    <Svg width={width} height={height} viewBox="0 0 42 31">
      <Defs>
        <SvgLinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.55" stopColor={stops[1]} />
          <Stop offset="1" stopColor={stops[2]} />
        </SvgLinearGradient>
      </Defs>
      <Rect
        x={0.5}
        y={0.5}
        width={41}
        height={30}
        rx={5.5}
        fill={`url(#${gradId})`}
        stroke="rgba(255,255,255,0.4)"
        strokeWidth={0.8}
      />
      <Path
        d="M14 1 V30 M28 1 V30 M1 10.5 H14 M28 10.5 H41 M1 20.5 H14 M28 20.5 H41 M14 15.5 H28"
        stroke={lineStroke}
        strokeWidth={1.1}
        fill="none"
      />
      <Rect
        x={15.5}
        y={9}
        width={11}
        height={13}
        rx={2.5}
        stroke={lineStroke}
        strokeWidth={1.1}
        fill="none"
      />
    </Svg>
  );
}

export function NfcWaveSvg({
  size = 18,
  color = "rgba(255,255,255,0.82)",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 14.5C7.6 13.1 7.6 10.9 6.5 9.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M10 16.8C11.9 14.1 11.9 9.9 10 7.2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M13.6 19C16.4 14.9 16.4 9.1 13.6 5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M17.2 21C20.8 15.6 20.8 8.4 17.2 3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function BrandLogoMark({
  brandId,
  customLogoUri,
  size = 34,
  foreground = "light",
}: BrandIconProps) {
  const isMonoDark = foreground === "dark";

  if (customLogoUri) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          overflow: "hidden",
          backgroundColor: isMonoDark
            ? "rgba(29,29,31,0.08)"
            : "rgba(255,255,255,0.16)",
          borderWidth: 1,
          borderColor: isMonoDark
            ? "rgba(29,29,31,0.16)"
            : "rgba(255,255,255,0.28)",
        }}
      >
        <Image
          source={{ uri: customLogoUri }}
          style={{ width: size, height: size }}
          contentFit="cover"
        />
      </View>
    );
  }

  switch (brandId) {
    case "visa":
      return (
        <View
          style={{
            height: size,
            paddingHorizontal: 8,
            borderRadius: 10,
            backgroundColor: isMonoDark
              ? "rgba(29,29,31,0.08)"
              : "rgba(255,255,255,0.16)",
            borderWidth: isMonoDark ? 1 : 0,
            borderColor: "rgba(29,29,31,0.12)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={size * 1.45} height={size * 0.56} viewBox="0 0 64 22">
            <SvgText
              x="32"
              y="17"
              textAnchor="middle"
              fill={isMonoDark ? "#1D1D1F" : "#FFFFFF"}
              fontSize="18"
              fontWeight="800"
              fontStyle="italic"
              letterSpacing="1"
            >
              VISA
            </SvgText>
          </Svg>
        </View>
      );

    case "mastercard":
      return (
        <Svg width={size * 1.38} height={size * 0.9} viewBox="0 0 46 30">
          <Circle
            cx={16}
            cy={15}
            r={11.5}
            fill={isMonoDark ? "#1D1D1F" : "#EB001B"}
            opacity={isMonoDark ? 0.84 : 0.94}
          />
          <Circle
            cx={30}
            cy={15}
            r={11.5}
            fill={isMonoDark ? "#515154" : "#F79E1B"}
            opacity={isMonoDark ? 0.72 : 0.92}
          />
          <Path
            d="M23 5.8C25.9 8.1 27.6 11.4 27.6 15C27.6 18.6 25.9 21.9 23 24.2C20.1 21.9 18.4 18.6 18.4 15C18.4 11.4 20.1 8.1 23 5.8Z"
            fill={isMonoDark ? "#3A3A3C" : "#FF5F00"}
          />
        </Svg>
      );

    case "rupay":
      return (
        <View
          style={{
            height: size,
            paddingHorizontal: 8,
            borderRadius: 10,
            backgroundColor: isMonoDark
              ? "rgba(29,29,31,0.08)"
              : "rgba(255,255,255,0.92)",
            borderWidth: isMonoDark ? 1 : 0,
            borderColor: "rgba(29,29,31,0.12)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={size * 1.6} height={size * 0.65} viewBox="0 0 72 24">
            <Polygon
              points="56,3 66,12 56,21 59,12"
              fill={isMonoDark ? "#1D1D1F" : "#F97316"}
            />
            <Polygon
              points="51,5 59,12 51,19 54,12"
              fill={isMonoDark ? "#515154" : "#16A34A"}
            />
            <SvgText
              x="26"
              y="17"
              textAnchor="middle"
              fill={isMonoDark ? "#1D1D1F" : "#1E3A8A"}
              fontSize="13.5"
              fontWeight="800"
              fontStyle="italic"
            >
              RuPay
            </SvgText>
          </Svg>
        </View>
      );

    case "amex":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={8}
            fill={isMonoDark ? "#1D1D1F" : "#006FCF"}
          />
          <Rect
            x={2.5}
            y={2.5}
            width={31}
            height={31}
            rx={6.5}
            stroke="rgba(255,255,255,0.5)"
            strokeWidth={1}
            fill="none"
          />
          <SvgText
            x="18"
            y="21.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            letterSpacing="0.5"
          >
            AMEX
          </SvgText>
        </Svg>
      );

    case "hdfc":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#004C8F"}
          />
          <Rect
            x={8}
            y={8}
            width={20}
            height={20}
            rx={2}
            fill={isMonoDark ? "#515154" : "#ED232A"}
          />
          <Rect x={13} y={13} width={10} height={10} fill="#FFFFFF" />
          <Rect
            x={15.5}
            y={15.5}
            width={5}
            height={5}
            fill={isMonoDark ? "#1D1D1F" : "#004C8F"}
          />
          <Path d="M17 8 V28 M8 17 H28" stroke="#FFFFFF" strokeWidth={2.2} />
        </Svg>
      );

    case "sbi":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#2563EB"}
          />
          <Circle cx={18} cy={18} r={10.5} fill="#FFFFFF" />
          <Circle
            cx={18}
            cy={16.5}
            r={3.4}
            fill={isMonoDark ? "#1D1D1F" : "#2563EB"}
          />
          <Rect
            x={16.6}
            y={19}
            width={2.8}
            height={9.5}
            fill={isMonoDark ? "#1D1D1F" : "#2563EB"}
          />
        </Svg>
      );

    case "icici":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#B91C1C"}
          />
          <Path
            d="M11 26 C11 19 14 14 20 11 C17 15 16 19 17 24 C20 20 22 15 24 10 C26 15 25 22 21 26 Z"
            fill={isMonoDark ? "#D4D4D8" : "#F97316"}
          />
          <Circle
            cx={20}
            cy={10}
            r={2.2}
            fill={isMonoDark ? "#FFFFFF" : "#FDE047"}
          />
        </Svg>
      );

    case "axis":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#97144D"}
          />
          <Polygon points="18,7 28,27 22.5,27 18,17.5 13.5,27 8,27" fill="#FFFFFF" />
          <Polygon
            points="18,17.5 22.5,27 13.5,27"
            fill={isMonoDark ? "#A1A1AA" : "#F472B6"}
            opacity={0.45}
          />
        </Svg>
      );

    case "kotak":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#DC2626"}
          />
          <Path
            d="M12 22 C8.5 22 7 18.5 9.5 15.5 C12 12.5 16 14 18 18 C20 14 24 12.5 26.5 15.5 C29 18.5 27.5 22 24 22 C21.5 22 19.5 20.3 18 18 C16.5 20.3 14.5 22 12 22 Z"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case "upi":
      return (
        <View
          style={{
            height: size,
            paddingHorizontal: 8,
            borderRadius: 10,
            backgroundColor: isMonoDark
              ? "rgba(29,29,31,0.08)"
              : "rgba(255,255,255,0.94)",
            borderWidth: isMonoDark ? 1 : 0,
            borderColor: "rgba(29,29,31,0.12)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={size * 1.35} height={size * 0.65} viewBox="0 0 54 24">
            <Polygon
              points="38,3 46,12 38,21 41,12"
              fill={isMonoDark ? "#1D1D1F" : "#F97316"}
            />
            <Polygon
              points="33,5 40,12 33,19 36,12"
              fill={isMonoDark ? "#515154" : "#16A34A"}
            />
            <SvgText
              x="17"
              y="17"
              textAnchor="middle"
              fill={isMonoDark ? "#1D1D1F" : "#334155"}
              fontSize="14"
              fontWeight="800"
            >
              UPI
            </SvgText>
          </Svg>
        </View>
      );

    case "cash":
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#10B981"}
          />
          <Rect
            x={7}
            y={11}
            width={22}
            height={14}
            rx={3}
            stroke="#FFFFFF"
            strokeWidth={2}
            fill="rgba(255,255,255,0.16)"
          />
          <Circle cx={18} cy={18} r={3.5} fill="#FFFFFF" />
          <Circle cx={11} cy={18} r={1.2} fill="#FFFFFF" />
          <Circle cx={25} cy={18} r={1.2} fill="#FFFFFF" />
        </Svg>
      );

    case "wallet":
    case "custom":
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36">
          <Rect
            x={1}
            y={1}
            width={34}
            height={34}
            rx={9}
            fill={isMonoDark ? "#1D1D1F" : "#007AFF"}
          />
          <Rect
            x={7}
            y={10}
            width={22}
            height={16}
            rx={4}
            stroke="#FFFFFF"
            strokeWidth={2}
            fill="rgba(255,255,255,0.14)"
          />
          <Rect x={21} y={15.5} width={8} height={5} rx={2} fill="#FFFFFF" />
          <Circle
            cx={23.5}
            cy={18}
            r={1}
            fill={isMonoDark ? "#1D1D1F" : "#007AFF"}
          />
        </Svg>
      );
  }
}
