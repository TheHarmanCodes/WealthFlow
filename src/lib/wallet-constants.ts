import { getCurrencyByCode } from "@/constants/currencies";

export type WalletAssetType = "bank" | "credit" | "cash" | "wallet";

export type WalletBrandId =
  | "visa"
  | "mastercard"
  | "rupay"
  | "amex"
  | "sbi"
  | "hdfc"
  | "icici"
  | "axis"
  | "kotak"
  | "cash"
  | "upi"
  | "wallet"
  | "custom";

export type WalletThemeId =
  | "appleTitanium"
  | "naturalTitanium"
  | "desertTitanium"
  | "blackTitanium"
  | "bengalGold"
  | "midnight"
  | "aurora"
  | "sunset"
  | "mint"
  | "sky"
  | "obsidian";

export type WalletPatternId =
  | "none"
  | "tiger"
  | "camo"
  | "topographic"
  | "waves"
  | "dots"
  | "carbon";

export interface WalletPatternMeta {
  id: WalletPatternId;
  label: string;
}

export const WALLET_PATTERN_LIST: WalletPatternMeta[] = [
  { id: "none", label: "Smooth" },
  { id: "tiger", label: "Tiger" },
  { id: "camo", label: "Camo" },
  { id: "topographic", label: "Topo" },
  { id: "waves", label: "Waves" },
  { id: "dots", label: "Dots" },
  { id: "carbon", label: "Carbon" },
];

export function normalizeWalletPattern(value: unknown): WalletPatternId {
  switch (value) {
    case "tiger":
    case "camo":
    case "topographic":
    case "waves":
    case "dots":
    case "carbon":
    case "none":
      return value;
    default:
      return "none";
  }
}

export interface WalletAsset {
  id: string;
  userId?: string;
  name: string;
  type: WalletAssetType;
  balance: number;
  creditLimit?: number;
  billingDay?: number;
  holderName: string;
  cardNumberLast4?: string;
  expiry?: string;
  brandId: WalletBrandId;
  customLogoUri?: string;
  themeId: WalletThemeId;
  patternId: WalletPatternId;
  isUpiLinked?: boolean;
  isPrimary: boolean;
  currency: string;
  createdAt: string;
}

export type NewWalletAssetInput = Omit<
  WalletAsset,
  "id" | "userId" | "createdAt" | "patternId"
> & {
  patternId?: WalletPatternId;
};

export interface TransferBetweenAssetsInput {
  fromId: string;
  toId: string;
  amount: number;
  note?: string;
  date?: string;
}

export interface AssetTransfer {
  id: string;
  userId: string;
  fromAssetId: string | null;
  toAssetId: string | null;
  amount: number;
  note?: string;
  occurredAt: string;
}

export interface WalletThemeConfig {
  id: WalletThemeId;
  label: string;
  foreground: "light" | "dark";
  colors: readonly [string, string, ...string[]];
  locations?: readonly [number, number, ...number[]];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  swatchColor: string;
  accentColor: string;
  primaryTextColor: string;
  secondaryTextColor: string;
  pillBg: string;
  pillBorder: string;
  rimColor: string;
  isTitanium?: boolean;
  isBrightOrGold?: boolean;
  hasDarkScrim?: boolean;
}

export const WALLET_THEMES: Record<WalletThemeId, WalletThemeConfig> = {
  appleTitanium: {
    id: "appleTitanium",
    label: "Titanium",
    foreground: "dark",
    colors: ["#F7F8FA", "#E6E8ED", "#D4D7DF"],
    swatchColor: "#E6E8ED",
    accentColor: "#FFFFFF",
    primaryTextColor: "#1D1D1F",
    secondaryTextColor: "#515154",
    pillBg: "rgba(29, 29, 31, 0.08)",
    pillBorder: "rgba(29, 29, 31, 0.14)",
    rimColor: "rgba(0, 0, 0, 0.12)",
    isTitanium: true,
    isBrightOrGold: true,
  },
  naturalTitanium: {
    id: "naturalTitanium",
    label: "Natural Ti",
    foreground: "light",
    colors: ["#9E9992", "#7C7770", "#5D5953"],
    swatchColor: "#7C7770",
    accentColor: "#E7E5E4",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.78)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.28)",
    rimColor: "rgba(255, 255, 255, 0.28)",
    isTitanium: true,
  },
  desertTitanium: {
    id: "desertTitanium",
    label: "Desert Ti",
    foreground: "dark",
    colors: ["#DFCBB6", "#C0A88E", "#9D856C"],
    swatchColor: "#C0A88E",
    accentColor: "#FEF3C7",
    primaryTextColor: "#1F1A16",
    secondaryTextColor: "rgba(31, 26, 22, 0.72)",
    pillBg: "rgba(31, 26, 22, 0.09)",
    pillBorder: "rgba(31, 26, 22, 0.16)",
    rimColor: "rgba(31, 26, 22, 0.14)",
    isTitanium: true,
    isBrightOrGold: true,
  },
  blackTitanium: {
    id: "blackTitanium",
    label: "Black Ti",
    foreground: "light",
    colors: ["#262629", "#151517", "#09090B"],
    swatchColor: "#151517",
    accentColor: "#A1A1AA",
    primaryTextColor: "#F5F5F7",
    secondaryTextColor: "rgba(245, 245, 247, 0.70)",
    pillBg: "rgba(255, 255, 255, 0.14)",
    pillBorder: "rgba(255, 255, 255, 0.22)",
    rimColor: "rgba(255, 255, 255, 0.18)",
    isTitanium: true,
  },
  bengalGold: {
    id: "bengalGold",
    label: "Bengal",
    foreground: "light",
    colors: ["#B96B16", "#E39B3B", "#F6CF86", "#D98A2B", "#9E560D"],
    locations: [0, 0.28, 0.5, 0.74, 1],
    start: { x: 0, y: 0.2 },
    end: { x: 1, y: 0.8 },
    swatchColor: "#E39B3B",
    accentColor: "#FDE68A",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.82)",
    pillBg: "rgba(0, 0, 0, 0.22)",
    pillBorder: "rgba(255, 255, 255, 0.28)",
    rimColor: "rgba(255, 232, 179, 0.42)",
    isTitanium: true,
    isBrightOrGold: true,
    hasDarkScrim: true,
  },
  midnight: {
    id: "midnight",
    label: "Midnight",
    foreground: "light",
    colors: ["#0B132B", "#1C2541", "#0F2942"],
    swatchColor: "#1C2541",
    accentColor: "#38BDF8",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.72)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.25)",
    rimColor: "rgba(255, 255, 255, 0.22)",
  },
  aurora: {
    id: "aurora",
    label: "Aurora",
    foreground: "light",
    colors: ["#2E1065", "#4C1D95", "#0F766E"],
    swatchColor: "#4C1D95",
    accentColor: "#A78BFA",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.72)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.25)",
    rimColor: "rgba(255, 255, 255, 0.22)",
  },
  sunset: {
    id: "sunset",
    label: "Sunset",
    foreground: "light",
    colors: ["#7C2D12", "#C2410C", "#BE185D"],
    swatchColor: "#C2410C",
    accentColor: "#FDBA74",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.74)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.25)",
    rimColor: "rgba(255, 255, 255, 0.22)",
  },
  mint: {
    id: "mint",
    label: "Mint",
    foreground: "light",
    colors: ["#064E3B", "#047857", "#0F766E"],
    swatchColor: "#047857",
    accentColor: "#6EE7B7",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.74)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.25)",
    rimColor: "rgba(255, 255, 255, 0.22)",
  },
  sky: {
    id: "sky",
    label: "Sky",
    foreground: "light",
    colors: ["#0C4A6E", "#0284C7", "#1D4ED8"],
    swatchColor: "#0284C7",
    accentColor: "#7DD3FC",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.74)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.25)",
    rimColor: "rgba(255, 255, 255, 0.22)",
  },
  obsidian: {
    id: "obsidian",
    label: "Obsidian",
    foreground: "light",
    colors: ["#18181B", "#27272A", "#09090B"],
    swatchColor: "#27272A",
    accentColor: "#D4D4D8",
    primaryTextColor: "#FFFFFF",
    secondaryTextColor: "rgba(255, 255, 255, 0.72)",
    pillBg: "rgba(255, 255, 255, 0.18)",
    pillBorder: "rgba(255, 255, 255, 0.25)",
    rimColor: "rgba(255, 255, 255, 0.20)",
  },
};

export const WALLET_THEME_LIST: WalletThemeConfig[] =
  Object.values(WALLET_THEMES);

export interface WalletBrandMeta {
  id: WalletBrandId;
  label: string;
  shortLabel: string;
  category: "network" | "bank" | "cash" | "digital";
  keywords: string;
}

export const WALLET_BRANDS: WalletBrandMeta[] = [
  {
    id: "visa",
    label: "Visa",
    shortLabel: "VISA",
    category: "network",
    keywords: "visa card debit credit",
  },
  {
    id: "mastercard",
    label: "Mastercard",
    shortLabel: "MC",
    category: "network",
    keywords: "mastercard debit credit",
  },
  {
    id: "rupay",
    label: "RuPay",
    shortLabel: "RuPay",
    category: "network",
    keywords: "rupay npci india debit credit",
  },
  {
    id: "amex",
    label: "American Express",
    shortLabel: "AMEX",
    category: "network",
    keywords: "amex american express credit",
  },
  {
    id: "hdfc",
    label: "HDFC Bank",
    shortLabel: "HDFC",
    category: "bank",
    keywords: "hdfc millennia regalia bank",
  },
  {
    id: "sbi",
    label: "State Bank of India",
    shortLabel: "SBI",
    category: "bank",
    keywords: "sbi state bank india",
  },
  {
    id: "icici",
    label: "ICICI Bank",
    shortLabel: "ICICI",
    category: "bank",
    keywords: "icici coral amazon bank",
  },
  {
    id: "axis",
    label: "Axis Bank",
    shortLabel: "AXIS",
    category: "bank",
    keywords: "axis flipkart ace bank",
  },
  {
    id: "kotak",
    label: "Kotak Mahindra",
    shortLabel: "KOTAK",
    category: "bank",
    keywords: "kotak 811 mahindra bank",
  },
  {
    id: "upi",
    label: "UPI Lite / Account",
    shortLabel: "UPI",
    category: "digital",
    keywords: "upi gpay phonepe paytm digital",
  },
  {
    id: "cash",
    label: "Physical Cash",
    shortLabel: "CASH",
    category: "cash",
    keywords: "cash wallet notes currency",
  },
  {
    id: "wallet",
    label: "Digital Wallet",
    shortLabel: "WALLET",
    category: "digital",
    keywords: "digital wallet apple pay",
  },
];

export function formatMoney(
  amount: number,
  currencyCode = "INR",
  options?: { compact?: boolean; maximumFractionDigits?: number },
): string {
  const currency = getCurrencyByCode(currencyCode);
  const abs = Math.abs(Number.isFinite(amount) ? amount : 0);
  const sign = amount < 0 ? "-" : "";

  if (options?.compact && abs >= 1000) {
    if (abs >= 1_000_000) {
      const m = abs / 1_000_000;
      return `${sign}${currency.symbol}${m % 1 === 0 ? m.toFixed(0) : m.toFixed(2)}M`;
    }
    const k = abs / 1000;
    return `${sign}${currency.symbol}${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
  }

  const maxDigits =
    options?.maximumFractionDigits ??
    (currency.code === "JPY" || currency.code === "KRW" ? 0 : 2);
  const locale = currency.code === "INR" ? "en-IN" : "en-US";

  try {
    const formatted = abs.toLocaleString(locale, {
      minimumFractionDigits: abs % 1 === 0 ? 0 : Math.min(2, maxDigits),
      maximumFractionDigits: maxDigits,
    });
    return `${sign}${currency.symbol}${formatted}`;
  } catch {
    return `${sign}${currency.symbol}${abs.toFixed(maxDigits)}`;
  }
}

export function getAvailableBalance(asset: WalletAsset): number {
  if (asset.type === "credit") {
    const limit = Math.max(0, asset.creditLimit ?? 0);
    return Math.max(0, limit - Math.max(0, asset.balance));
  }
  return Math.max(0, asset.balance);
}
