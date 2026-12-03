import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@clerk/expo";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getCurrencyByCode } from "@/constants/currencies";
import { usePreferences } from "@/lib/preferences";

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

export type WalletActivityKind = "expense" | "income" | "transfer";

export interface WalletActivity {
  id: string;
  kind: WalletActivityKind;
  amount: number;
  assetId: string;
  toAssetId?: string;
  title: string;
  note?: string;
  date: string;
  createdAt: string;
}

export type NewWalletAssetInput = Omit<
  WalletAsset,
  "id" | "createdAt" | "patternId"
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

export interface RecordTransactionMeta {
  title?: string;
  note?: string;
  date?: string;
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

const ASSETS_KEY = "wealthflow_wallet_assets_v1";
const ASSETS_BACKUP_KEY = "wealthflow_wallet_assets_corrupt_backup_v1";
const ACTIVITIES_KEY = "wealthflow_wallet_activities_v1";
const SEEDED_KEY = "wealthflow_wallet_seeded_v1";
const PRIVACY_KEY = "wealthflow_wallet_privacy_v1";

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function formatMoney(
  amount: number,
  currencyCode = "USD",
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

function createStarterAssets(currencyCode: string): WalletAsset[] {
  const now = new Date().toISOString();
  return [
    {
      id: "starter_bank_account",
      name: "Bank Account",
      type: "bank",
      balance: 0,
      holderName: "Account Holder",
      brandId: "hdfc",
      themeId: "midnight",
      patternId: "none",
      isUpiLinked: true,
      isPrimary: true,
      currency: currencyCode,
      createdAt: now,
    },
    {
      id: "starter_everyday_cash",
      name: "Everyday Cash",
      type: "cash",
      balance: 0,
      holderName: "Physical Wallet",
      brandId: "cash",
      themeId: "mint",
      patternId: "none",
      isUpiLinked: false,
      isPrimary: false,
      currency: currencyCode,
      createdAt: now,
    },
  ];
}

function sanitizeStoredAsset(raw: Record<string, unknown>): {
  asset: WalletAsset;
  changed: boolean;
} {
  const hasRemovedFields =
    "cvv" in raw || "fullCardNumber" in raw || "isFrozen" in raw;
  const name = String(raw.name ?? "Asset");
  const holderName = String(raw.holderName ?? "");
  const cardNumberLast4 =
    typeof raw.cardNumberLast4 === "string" && raw.cardNumberLast4.trim()
      ? raw.cardNumberLast4.replace(/\D/g, "").slice(-4)
      : undefined;
  const changed = hasRemovedFields;

  const asset: WalletAsset = {
    id: String(raw.id ?? createId("asset")),
    name,
    type:
      raw.type === "credit" ||
      raw.type === "cash" ||
      raw.type === "wallet" ||
      raw.type === "bank"
        ? raw.type
        : "bank",
    balance:
      typeof raw.balance === "number" && Number.isFinite(raw.balance)
        ? raw.balance
        : 0,
    creditLimit:
      typeof raw.creditLimit === "number" && Number.isFinite(raw.creditLimit)
        ? raw.creditLimit
        : undefined,
    billingDay:
      typeof raw.billingDay === "number" && Number.isFinite(raw.billingDay)
        ? raw.billingDay
        : undefined,
    holderName,
    cardNumberLast4,
    expiry:
      typeof raw.expiry === "string" && raw.expiry.trim()
        ? raw.expiry.trim()
        : undefined,
    brandId:
      typeof raw.brandId === "string" && raw.brandId
        ? (raw.brandId as WalletBrandId)
        : "wallet",
    customLogoUri:
      typeof raw.customLogoUri === "string" && raw.customLogoUri
        ? raw.customLogoUri
        : undefined,
    themeId:
      typeof raw.themeId === "string" && raw.themeId in WALLET_THEMES
        ? (raw.themeId as WalletThemeId)
        : "midnight",
    patternId: normalizeWalletPattern(raw.patternId),
    isUpiLinked: Boolean(raw.isUpiLinked),
    isPrimary: Boolean(raw.isPrimary),
    currency:
      typeof raw.currency === "string" && raw.currency ? raw.currency : "USD",
    createdAt:
      typeof raw.createdAt === "string"
        ? raw.createdAt
        : new Date().toISOString(),
  };

  return { asset, changed };
}

function getWalletStorageKeys(accountId: string) {
  const safeScope = encodeURIComponent(accountId);
  return {
    assetsKey: `${ASSETS_KEY}_${safeScope}`,
    backupKey: `${ASSETS_BACKUP_KEY}_${safeScope}`,
    activitiesKey: `${ACTIVITIES_KEY}_${safeScope}`,
    seededKey: `${SEEDED_KEY}_${safeScope}`,
    privacyKey: `${PRIVACY_KEY}_${safeScope}`,
  };
}

// ─── Module-level reactive store (works both via Context & imperative calls) ──
interface WalletSnapshot {
  accountId: string | null;
  assets: WalletAsset[];
  activities: WalletActivity[];
  hydrated: boolean;
  balancesHidden: boolean;
}

let state: WalletSnapshot = {
  accountId: null,
  assets: [],
  activities: [],
  hydrated: false,
  balancesHidden: false,
};

let hydratePromise: Promise<WalletSnapshot> | null = null;
let hydratingAccountId: string | null = null;
const listeners = new Set<(next: WalletSnapshot) => void>();

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (e) {
      console.warn("[WalletStore] Listener error:", e);
    }
  });
}

export function resetWalletStore(): void {
  hydratePromise = null;
  hydratingAccountId = null;
  if (
    state.accountId === null &&
    state.assets.length === 0 &&
    state.activities.length === 0 &&
    !state.hydrated &&
    !state.balancesHidden
  ) {
    return;
  }
  state = {
    accountId: null,
    assets: [],
    activities: [],
    hydrated: false,
    balancesHidden: false,
  };
  emit();
}

async function persistAssets(
  assets: WalletAsset[],
  accountId: string,
): Promise<void> {
  if (state.accountId !== accountId) return;
  const keys = getWalletStorageKeys(accountId);
  try {
    await AsyncStorage.setItem(keys.assetsKey, JSON.stringify(assets));
    await AsyncStorage.setItem(keys.seededKey, "1");
  } catch (e) {
    console.warn("[WalletStore] Failed to persist assets:", e);
  }
}

async function persistActivities(
  activities: WalletActivity[],
  accountId: string,
): Promise<void> {
  if (state.accountId !== accountId) return;
  const keys = getWalletStorageKeys(accountId);
  try {
    await AsyncStorage.setItem(keys.activitiesKey, JSON.stringify(activities));
  } catch (e) {
    console.warn("[WalletStore] Failed to persist activities:", e);
  }
}

export async function hydrateWalletStore(
  defaultCurrencyCode = "USD",
  accountId?: string | null,
): Promise<WalletSnapshot> {
  const targetAccountId =
    accountId !== undefined ? accountId : state.accountId;

  if (!targetAccountId) {
    resetWalletStore();
    return state;
  }

  if (state.hydrated && state.accountId === targetAccountId) {
    return state;
  }

  if (state.accountId !== targetAccountId) {
    hydratePromise = null;
    hydratingAccountId = null;
    state = {
      accountId: targetAccountId,
      assets: [],
      activities: [],
      hydrated: false,
      balancesHidden: false,
    };
    emit();
  }

  if (hydratePromise && hydratingAccountId === targetAccountId) {
    return hydratePromise;
  }

  hydratingAccountId = targetAccountId;
  const keys = getWalletStorageKeys(targetAccountId);

  hydratePromise = (async () => {
    try {
      const [rawAssets, rawActivities, seededFlag, privacyFlag] =
        await Promise.all([
          AsyncStorage.getItem(keys.assetsKey),
          AsyncStorage.getItem(keys.activitiesKey),
          AsyncStorage.getItem(keys.seededKey),
          AsyncStorage.getItem(keys.privacyKey),
        ]);

      if (state.accountId !== targetAccountId) {
        return state;
      }

      let loadedAssets: WalletAsset[] = [];
      let loadedActivities: WalletActivity[] = [];

      if (rawAssets !== null) {
        let parsedAssets: unknown;
        try {
          parsedAssets = JSON.parse(rawAssets);
        } catch (parseErr) {
          console.warn("[WalletStore] Failed to parse stored assets:", parseErr);
          try {
            await AsyncStorage.setItem(keys.backupKey, rawAssets);
          } catch (backupErr) {
            console.warn("[WalletStore] Failed to back up raw assets:", backupErr);
          }
          if (hydratingAccountId === targetAccountId) {
            hydratePromise = null;
            hydratingAccountId = null;
          }
          return state;
        }

        if (!Array.isArray(parsedAssets)) {
          console.warn("[WalletStore] Stored assets payload is not an array.");
          try {
            await AsyncStorage.setItem(keys.backupKey, rawAssets);
          } catch (backupErr) {
            console.warn("[WalletStore] Failed to back up raw assets:", backupErr);
          }
          if (hydratingAccountId === targetAccountId) {
            hydratePromise = null;
            hydratingAccountId = null;
          }
          return state;
        }

        let needsMigration = false;
        loadedAssets = parsedAssets
          .filter(
            (item): item is Record<string, unknown> =>
              typeof item === "object" && item !== null,
          )
          .map((item) => {
            const res = sanitizeStoredAsset(item);
            if (res.changed) needsMigration = true;
            return res.asset;
          });
        if (needsMigration) {
          await persistAssets(loadedAssets, targetAccountId);
        }
      } else if (!seededFlag) {
        loadedAssets = createStarterAssets(defaultCurrencyCode);
        await persistAssets(loadedAssets, targetAccountId);
      }

      if (state.accountId !== targetAccountId) {
        return state;
      }

      if (rawActivities !== null) {
        try {
          const parsed = JSON.parse(rawActivities);
          if (Array.isArray(parsed)) {
            loadedActivities = parsed as WalletActivity[];
          }
        } catch {
          loadedActivities = [];
        }
      }

      state = {
        accountId: targetAccountId,
        assets: loadedAssets,
        activities: loadedActivities,
        hydrated: true,
        balancesHidden: privacyFlag === "1",
      };
      emit();
    } catch (e) {
      console.warn("[WalletStore] Hydration read error:", e);
      if (hydratingAccountId === targetAccountId) {
        hydratePromise = null;
        hydratingAccountId = null;
      }
    }
    return state;
  })();

  return hydratePromise;
}

export function getWalletState(): WalletSnapshot {
  return state;
}

function normalizePrimary(
  assets: WalletAsset[],
  preferredPrimaryId?: string,
): WalletAsset[] {
  if (assets.length === 0) return assets;
  const targetId =
    preferredPrimaryId && assets.some((a) => a.id === preferredPrimaryId)
      ? preferredPrimaryId
      : (assets.find((a) => a.isPrimary)?.id ?? assets[0].id);

  return assets.map((a) => ({
    ...a,
    isPrimary: a.id === targetId,
  }));
}

export async function addAsset(
  input: NewWalletAssetInput,
): Promise<WalletAsset> {
  if (!state.hydrated) await hydrateWalletStore(input.currency);
  if (!state.hydrated || !state.accountId) {
    throw new Error("Wallet storage failed to hydrate. Cannot add asset.");
  }

  const accountId = state.accountId;
  const newAsset: WalletAsset = {
    ...input,
    patternId: normalizeWalletPattern(input.patternId),
    id: createId("asset"),
    createdAt: new Date().toISOString(),
  };

  const nextAssets = normalizePrimary(
    [newAsset, ...state.assets],
    newAsset.isPrimary || state.assets.length === 0 ? newAsset.id : undefined,
  );

  state = { ...state, assets: nextAssets };
  emit();
  await persistAssets(nextAssets, accountId);
  return nextAssets.find((a) => a.id === newAsset.id) ?? newAsset;
}

export async function updateAsset(
  id: string,
  patch: Partial<Omit<WalletAsset, "id" | "createdAt">>,
): Promise<void> {
  if (!state.hydrated) await hydrateWalletStore();
  if (!state.hydrated || !state.accountId) return;

  const accountId = state.accountId;
  const updated = state.assets.map((asset) =>
    asset.id === id ? { ...asset, ...patch } : asset,
  );
  const nextAssets = normalizePrimary(
    updated,
    patch.isPrimary === true ? id : undefined,
  );

  state = { ...state, assets: nextAssets };
  emit();
  await persistAssets(nextAssets, accountId);
}

export async function deleteAsset(id: string): Promise<void> {
  if (!state.hydrated) await hydrateWalletStore();
  if (!state.hydrated || !state.accountId) return;

  const accountId = state.accountId;
  const remaining = state.assets.filter((a) => a.id !== id);
  const nextAssets = normalizePrimary(remaining);
  const remainingIds = new Set(nextAssets.map((a) => a.id));
  const nextActivities = state.activities.filter(
    (act) =>
      remainingIds.has(act.assetId) ||
      (act.toAssetId ? remainingIds.has(act.toAssetId) : false),
  );

  state = { ...state, assets: nextAssets, activities: nextActivities };
  emit();
  await Promise.all([
    persistAssets(nextAssets, accountId),
    persistActivities(nextActivities, accountId),
  ]);
}

export async function setPrimaryAsset(id: string): Promise<void> {
  if (!state.hydrated) await hydrateWalletStore();
  if (!state.hydrated || !state.accountId) return;
  if (!state.assets.some((a) => a.id === id)) return;

  const accountId = state.accountId;
  const nextAssets = normalizePrimary(state.assets, id);
  state = { ...state, assets: nextAssets };
  emit();
  await persistAssets(nextAssets, accountId);
}

export async function recordTransactionOnAsset(
  assetId: string,
  amount: number,
  kind: "expense" | "income",
  meta?: RecordTransactionMeta,
): Promise<boolean> {
  if (!state.hydrated) await hydrateWalletStore();
  if (!state.hydrated || !state.accountId) return false;
  if (!Number.isFinite(amount) || amount <= 0) return false;

  const accountId = state.accountId;
  const target = state.assets.find((a) => a.id === assetId);
  if (!target) return false;

  const nextAssets = state.assets.map((asset) => {
    if (asset.id !== assetId) return asset;
    if (asset.type === "credit") {
      // Credit card balance represents current unpaid bill
      const nextBill =
        kind === "expense"
          ? asset.balance + amount
          : Math.max(0, asset.balance - amount);
      return { ...asset, balance: Math.round(nextBill * 100) / 100 };
    }
    const nextBalance =
      kind === "expense"
        ? Math.max(0, asset.balance - amount)
        : asset.balance + amount;
    return { ...asset, balance: Math.round(nextBalance * 100) / 100 };
  });

  const now = new Date().toISOString();
  const activity: WalletActivity = {
    id: createId("act"),
    kind,
    amount: Math.round(amount * 100) / 100,
    assetId,
    title:
      meta?.title?.trim() ||
      (kind === "expense" ? "Card Expense" : "Card Inflow"),
    note: meta?.note?.trim() || undefined,
    date: meta?.date ?? now,
    createdAt: now,
  };

  const nextActivities = [activity, ...state.activities];
  state = { ...state, assets: nextAssets, activities: nextActivities };
  emit();
  await Promise.all([
    persistAssets(nextAssets, accountId),
    persistActivities(nextActivities, accountId),
  ]);
  return true;
}

export async function transferBetweenAssets({
  fromId,
  toId,
  amount,
  note,
  date,
}: TransferBetweenAssetsInput): Promise<{ ok: boolean; error?: string }> {
  if (!state.hydrated) await hydrateWalletStore();
  if (!state.hydrated || !state.accountId) {
    return { ok: false, error: "Wallet storage is unavailable. Please try again." };
  }

  const accountId = state.accountId;

  if (fromId === toId) {
    return {
      ok: false,
      error: "Source and destination cards must be different.",
    };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      error: "Enter a valid transfer amount greater than 0.",
    };
  }

  const fromAsset = state.assets.find((a) => a.id === fromId);
  const toAsset = state.assets.find((a) => a.id === toId);
  if (!fromAsset || !toAsset) {
    return { ok: false, error: "Selected asset could not be found." };
  }
  if (fromAsset.currency !== toAsset.currency) {
    return {
      ok: false,
      error: `Transfers between different currencies (${fromAsset.currency} → ${toAsset.currency}) are not supported.`,
    };
  }

  const available = getAvailableBalance(fromAsset);
  if (amount > available) {
    return {
      ok: false,
      error: `Insufficient available balance (${formatMoney(available, fromAsset.currency)}).`,
    };
  }
  if (toAsset.type === "credit" && amount > Math.max(0, toAsset.balance)) {
    return {
      ok: false,
      error: `Amount exceeds the current bill (${formatMoney(Math.max(0, toAsset.balance), toAsset.currency)}).`,
    };
  }
  const roundedAmount = Math.round(amount * 100) / 100;
  const nextAssets = state.assets.map((asset) => {
    if (asset.id === fromId) {
      const nextBalance =
        asset.type === "credit"
          ? asset.balance + roundedAmount
          : Math.max(0, asset.balance - roundedAmount);
      return { ...asset, balance: Math.round(nextBalance * 100) / 100 };
    }
    if (asset.id === toId) {
      const nextBalance =
        asset.type === "credit"
          ? Math.max(0, asset.balance - roundedAmount)
          : asset.balance + roundedAmount;
      return { ...asset, balance: Math.round(nextBalance * 100) / 100 };
    }
    return asset;
  });

  const now = new Date().toISOString();
  const activity: WalletActivity = {
    id: createId("xfer"),
    kind: "transfer",
    amount: roundedAmount,
    assetId: fromId,
    toAssetId: toId,
    title: `${fromAsset.name} → ${toAsset.name}`,
    note: note?.trim() || undefined,
    date: date ?? now,
    createdAt: now,
  };

  const nextActivities = [activity, ...state.activities];
  state = { ...state, assets: nextAssets, activities: nextActivities };
  emit();
  await Promise.all([
    persistAssets(nextAssets, accountId),
    persistActivities(nextActivities, accountId),
  ]);
  return { ok: true };
}

export async function setBalancesHidden(hidden: boolean): Promise<void> {
  if (!state.accountId) return;
  const keys = getWalletStorageKeys(state.accountId);
  state = { ...state, balancesHidden: hidden };
  emit();
  try {
    await AsyncStorage.setItem(keys.privacyKey, hidden ? "1" : "0");
  } catch (e) {
    console.warn("[WalletStore] Failed to persist privacy toggle:", e);
  }
}

export interface WalletStoreValue {
  assets: WalletAsset[];
  activities: WalletActivity[];
  hydrated: boolean;
  balancesHidden: boolean;
  primaryAsset: WalletAsset | null;
  bankTotal: number;
  cashTotal: number;
  walletTotal: number;
  totalLiquidBalance: number;
  totalCreditDue: number;
  hasCreditCards: boolean;
  displayCurrency: string;
  toggleBalancesHidden: () => Promise<void>;
  addAsset: (input: NewWalletAssetInput) => Promise<WalletAsset>;
  updateAsset: (
    id: string,
    patch: Partial<Omit<WalletAsset, "id" | "createdAt">>,
  ) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  setPrimaryAsset: (id: string) => Promise<void>;
  recordTransactionOnAsset: (
    assetId: string,
    amount: number,
    kind: "expense" | "income",
    meta?: RecordTransactionMeta,
  ) => Promise<boolean>;
  transferBetweenAssets: (
    input: TransferBetweenAssetsInput,
  ) => Promise<{ ok: boolean; error?: string }>;
}

const WalletContext = createContext<WalletStoreValue | null>(null);

function useWalletStoreInternal(): WalletStoreValue {
  const { userId, isLoaded } = useAuth();
  const { prefs, hydrated: prefsHydrated } = usePreferences();
  const [snapshot, setSnapshot] = useState<WalletSnapshot>(state);

  useEffect(() => {
    const onChange = (next: WalletSnapshot) => setSnapshot(next);
    listeners.add(onChange);

    if (isLoaded) {
      if (!userId) {
        resetWalletStore();
      } else if (prefsHydrated) {
        void hydrateWalletStore(prefs.currencyCode, userId).then(() =>
          setSnapshot(getWalletState()),
        );
      }
    }

    return () => {
      listeners.delete(onChange);
    };
  }, [isLoaded, userId, prefsHydrated, prefs.currencyCode]);

  const toggleBalancesHidden = useCallback(async () => {
    await setBalancesHidden(!state.balancesHidden);
  }, []);

  return useMemo(() => {
    const { assets, activities, hydrated, balancesHidden } = snapshot;
    const primaryAsset = assets.find((a) => a.isPrimary) ?? assets[0] ?? null;
    const safeAmount = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);

    const bankTotal = assets
      .filter((a) => a.type === "bank")
      .reduce((sum, a) => sum + safeAmount(a.balance), 0);
    const cashTotal = assets
      .filter((a) => a.type === "cash")
      .reduce((sum, a) => sum + safeAmount(a.balance), 0);
    const walletTotal = assets
      .filter((a) => a.type === "wallet")
      .reduce((sum, a) => sum + safeAmount(a.balance), 0);
    const totalLiquidBalance = bankTotal + cashTotal + walletTotal;

    const creditCards = assets.filter((a) => a.type === "credit");
    const totalCreditDue = creditCards.reduce(
      (sum, a) => sum + safeAmount(a.balance),
      0,
    );
    const displayCurrency =
      primaryAsset?.currency ?? prefs.currencyCode ?? "USD";

    return {
      assets,
      activities,
      hydrated,
      balancesHidden,
      primaryAsset,
      bankTotal,
      cashTotal,
      walletTotal,
      totalLiquidBalance,
      totalCreditDue,
      hasCreditCards: creditCards.length > 0,
      displayCurrency,
      toggleBalancesHidden,
      addAsset,
      updateAsset,
      deleteAsset,
      setPrimaryAsset,
      recordTransactionOnAsset,
      transferBetweenAssets,
    };
  }, [snapshot, prefs.currencyCode, toggleBalancesHidden]);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const value = useWalletStoreInternal();
  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
}

export function useWalletStore(): WalletStoreValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useWalletStore must be used inside WalletProvider");
  }
  return ctx;
}
