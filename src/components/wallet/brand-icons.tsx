import React, { useId } from "react";
import { Text as RNText, View } from "react-native";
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
  type SvgProps,
} from "react-native-svg";
import {
  AmericanExpress,
  DinersClub,
  Discover,
  JCB,
  Maestro,
  Mastercard,
  PayPal,
  UnionPay,
  Visa,
} from "react-svg-credit-card-payment-icons/icons/flat-rounded";
import { useResolvedColorScheme } from "@/components/navigation/system-bars-controller";
import {
  getWalletBrandById,
  type WalletBrandId,
} from "@/utils/wallet-brand-catalog";
import {
  AirtelBankLogo,
  AmazonPayLogo,
  AppleLogo,
  AuBankLogo,
  BandhanLogo,
  BarclaysLogo,
  BobLogo,
  BofaLogo,
  BoiLogo,
  CanaraLogo,
  CentralBankLogo,
  ChaseLogo,
  CitiLogo,
  CsbLogo,
  DbsLogo,
  FederalLogo,
  FiMoneyLogo,
  GPayLogo,
  HsbcLogo,
  IdbiLogo,
  IdfcLogo,
  IndianBankLogo,
  IndusIndLogo,
  IobLogo,
  IppbLogo,
  JioBankLogo,
  KarnatakaBankLogo,
  PaytmLogo,
  PhonePeLogo,
  PnbLogo,
  RblLogo,
  RevolutLogo,
  SibLogo,
  StandardCharteredLogo,
  UcoLogo,
  UjjivanLogo,
  UnionBankLogo,
  UpiLogo,
  WiseLogo,
  YesBankLogo,
} from "./bank-logos";

interface BrandIconProps {
  brandId: WalletBrandId;
  customLogoUri?: string;
  size?: number;
  variant?: "card" | "badge";
  foreground?: "light" | "dark";
}

type SvgLogoComponent = React.ComponentType<SvgProps>;

const PAYMENT_ICON_MAP: Partial<
  Record<WalletBrandId, { Component: SvgLogoComponent; lightBg?: boolean }>
> = {
  visa: { Component: Visa },
  mastercard: { Component: Mastercard },
  amex: { Component: AmericanExpress },
  diners: { Component: DinersClub },
  discover: { Component: Discover },
  maestro: { Component: Maestro },
  jcb: { Component: JCB },
  unionpay: { Component: UnionPay, lightBg: true },
  paypal: { Component: PayPal, lightBg: true },
};

const LIGHT_TILE_LOGO_MAP: Partial<Record<WalletBrandId, SvgLogoComponent>> = {
  bob: BobLogo,
  canara: CanaraLogo,
  unionbank: UnionBankLogo,
  indusind: IndusIndLogo,
  idfc: IdfcLogo,
  yesbank: YesBankLogo,
  federal: FederalLogo,
  boi: BoiLogo,
  indianbank: IndianBankLogo,
  rbl: RblLogo,
  idbi: IdbiLogo,
  au: AuBankLogo,
  centralbank: CentralBankLogo,
  iob: IobLogo,
  uco: UcoLogo,
  karnataka: KarnatakaBankLogo,
  sib: SibLogo,
  csb: CsbLogo,
  ujjivan: UjjivanLogo,
  airtel: AirtelBankLogo,
  jio: JioBankLogo,
  ippb: IppbLogo,
  hsbc: HsbcLogo,
  citibank: CitiLogo,
  sc: StandardCharteredLogo,
  dbs: DbsLogo,
  chase: ChaseLogo,
  bofa: BofaLogo,
  barclays: BarclaysLogo,
  revolut: RevolutLogo,
  gpay: GPayLogo,
  phonepe: PhonePeLogo,
  paytm: PaytmLogo,
  fi: FiMoneyLogo,
};

const FULL_BLEED_LOGO_MAP: Partial<Record<WalletBrandId, SvgLogoComponent>> = {
  pnb: PnbLogo,
  bandhan: BandhanLogo,
};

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
  const resolvedScheme = useResolvedColorScheme();
  const isDarkUi = resolvedScheme === "dark";
  const isMonoDark = foreground === "dark";
  const radius = Math.round(size * 0.26);

  if (customLogoUri) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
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

  // 1. Card networks & PayPal via react-svg-credit-card-payment-icons (flat-rounded)
  const paymentEntry = PAYMENT_ICON_MAP[brandId];
  if (paymentEntry) {
    const PaymentIcon = paymentEntry.Component;
    const cardW = Math.round(size * 1.44);
    const cardH = Math.round(size * 0.92);
    const cardRadius = Math.max(4, Math.round(cardH * 0.14));
    const showBorder = paymentEntry.lightBg || isDarkUi || isMonoDark;

    return (
      <View
        style={{
          width: cardW,
          height: cardH,
          borderRadius: cardRadius,
          overflow: "hidden",
          borderWidth: showBorder ? 0.75 : 0,
          borderColor: isMonoDark
            ? "rgba(29,29,31,0.16)"
            : isDarkUi
              ? "rgba(255,255,255,0.18)"
              : "rgba(0,0,0,0.10)",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: paymentEntry.lightBg ? "#FFFFFF" : "transparent",
        }}
      >
        <PaymentIcon width={cardW} height={cardH} />
      </View>
    );
  }

  // 2. Full-bleed verified offline bank SVGs
  const FullBleedLogo = FULL_BLEED_LOGO_MAP[brandId];
  if (FullBleedLogo) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: brandId === "bandhan" ? size / 2 : radius,
          overflow: "hidden",
          borderWidth: isDarkUi && !isMonoDark ? 0.75 : 0,
          borderColor: "rgba(255,255,255,0.18)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <FullBleedLogo width={size} height={size} />
      </View>
    );
  }

  // 3. Verified offline transparent SVGs on crisp soft-light rounded tile
  //    (prevents dark-navy/black marks disappearing in Dark Mode or on dark cards)
  const LightTileLogo = LIGHT_TILE_LOGO_MAP[brandId];
  if (LightTileLogo) {
    const innerSize = Math.round(size * 0.74);
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: isDarkUi ? "#F8FAFC" : "#FFFFFF",
          borderWidth: 1,
          borderColor: isMonoDark
            ? "rgba(29,29,31,0.14)"
            : isDarkUi
              ? "rgba(255,255,255,0.20)"
              : "rgba(0,0,0,0.08)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <LightTileLogo width={innerSize} height={innerSize} />
      </View>
    );
  }

  switch (brandId) {
    case "rupay":
      // RuPay is not bundled in react-svg-credit-card-payment-icons; keep local verified SVG
      // on a balanced pill (avoids glaring white box in Dark Mode).
      return (
        <View
          style={{
            height: Math.round(size * 0.94),
            minWidth: Math.round(size * 1.44),
            paddingHorizontal: Math.max(5, Math.round(size * 0.14)),
            borderRadius: radius,
            backgroundColor: isMonoDark
              ? "rgba(29,29,31,0.08)"
              : isDarkUi
                ? "#0F2D6B"
                : "#F1F5FB",
            borderWidth: 1,
            borderColor: isMonoDark
              ? "rgba(29,29,31,0.14)"
              : isDarkUi
                ? "rgba(255,255,255,0.20)"
                : "rgba(30,58,138,0.18)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={size * 1.28} height={size * 0.56} viewBox="0 0 72 24">
            <Polygon
              points="56,3 66,12 56,21 59,12"
              fill={isMonoDark ? "#1D1D1F" : "#F97316"}
            />
            <Polygon
              points="51,5 59,12 51,19 54,12"
              fill={isMonoDark ? "#515154" : "#22C55E"}
            />
            <SvgText
              x="26"
              y="17"
              textAnchor="middle"
              fill={
                isMonoDark ? "#1D1D1F" : isDarkUi ? "#FFFFFF" : "#1E3A8A"
              }
              fontSize="13.5"
              fontWeight="800"
              fontStyle="italic"
            >
              RuPay
            </SvgText>
          </Svg>
        </View>
      );

    case "upi": {
      const pillW = Math.round(size * 1.48);
      const pillH = Math.round(size * 0.94);
      return (
        <View
          style={{
            width: pillW,
            height: pillH,
            borderRadius: radius,
            backgroundColor: isDarkUi ? "#F8FAFC" : "#FFFFFF",
            borderWidth: 1,
            borderColor: isMonoDark
              ? "rgba(29,29,31,0.14)"
              : isDarkUi
                ? "rgba(255,255,255,0.20)"
                : "rgba(51,65,85,0.14)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <UpiLogo
            width={Math.round(pillW * 0.88)}
            height={Math.round(pillH * 0.84)}
          />
        </View>
      );
    }

    case "amazonpay": {
      const pillW = Math.round(size * 1.44);
      const pillH = Math.round(size * 0.92);
      return (
        <View
          style={{
            width: pillW,
            height: pillH,
            borderRadius: radius,
            backgroundColor: isDarkUi ? "#F8FAFC" : "#FFFFFF",
            borderWidth: 1,
            borderColor: isMonoDark
              ? "rgba(29,29,31,0.14)"
              : isDarkUi
                ? "rgba(255,255,255,0.20)"
                : "rgba(35,47,62,0.14)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AmazonPayLogo
            width={Math.round(pillW * 0.78)}
            height={Math.round(pillH * 0.78)}
            color="#232F3E"
          />
        </View>
      );
    }

    case "wise":
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: "#163300",
            borderWidth: isDarkUi && !isMonoDark ? 0.75 : 0,
            borderColor: "rgba(159,232,112,0.35)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <WiseLogo
            width={Math.round(size * 0.62)}
            height={Math.round(size * 0.62)}
          />
        </View>
      );

    case "applecard":
    case "applecash":
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: brandId === "applecard" ? "#2C2C2E" : "#1C1C1E",
            borderWidth: 1,
            borderColor:
              brandId === "applecash"
                ? "rgba(48,209,88,0.45)"
                : isDarkUi && !isMonoDark
                  ? "rgba(255,255,255,0.22)"
                  : "rgba(0,0,0,0.10)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppleLogo
            width={Math.round(size * 0.52)}
            height={Math.round(size * 0.62)}
            color="#FFFFFF"
          />
        </View>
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
          <Polygon
            points="18,7 28,27 22.5,27 18,17.5 13.5,27 8,27"
            fill="#FFFFFF"
          />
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

    default: {
      const meta = getWalletBrandById(brandId);
      if (meta?.logoKind === "monogram" && meta.monogram) {
        const label = meta.monogram;
        const fontSize =
          label.length >= 4
            ? Math.max(8, Math.round(size * 0.27))
            : label.length === 3
              ? Math.max(9, Math.round(size * 0.31))
              : Math.max(10, Math.round(size * 0.38));
        const tileBg = isMonoDark ? "#1D1D1F" : (meta.badgeBg ?? "#007AFF");
        const tileFg = isMonoDark ? "#FFFFFF" : (meta.badgeFg ?? "#FFFFFF");

        return (
          <View
            style={{
              width: size,
              height: size,
              borderRadius: radius,
              backgroundColor: tileBg,
              borderWidth: isDarkUi && !isMonoDark ? 1 : 0,
              borderColor: "rgba(255,255,255,0.18)",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 2,
            }}
          >
            <RNText
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              allowFontScaling={false}
              style={{
                color: tileFg,
                fontSize,
                fontWeight: "800",
                letterSpacing: label.length >= 4 ? -0.3 : 0.1,
                textAlign: "center",
              }}
            >
              {label}
            </RNText>
          </View>
        );
      }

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
}
