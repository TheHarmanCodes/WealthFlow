import {
  Award,
  Baby,
  Bike,
  BookOpen,
  Briefcase,
  Bus,
  Camera,
  Car,
  Coffee,
  Coins,
  Dog,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartHandshake,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  LineChart,
  MoreHorizontal,
  Music,
  PiggyBank,
  Pizza,
  Plane,
  PlusCircle,
  Repeat,
  RotateCcw,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Ticket,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { formatSmartTransactionDate } from "@/lib/format-date";

export type TransactionType = "expense" | "income";

export type PaymentMethodId =
  | "upi"
  | "card"
  | "cash"
  | "netbanking"
  | "autodebit";

export interface PaymentMethodMeta {
  id: PaymentMethodId;
  label: string;
}

export const PAYMENT_METHODS: readonly PaymentMethodMeta[] = [
  { id: "upi", label: "UPI" },
  { id: "card", label: "Card" },
  { id: "cash", label: "Cash" },
  { id: "netbanking", label: "NetBanking" },
  { id: "autodebit", label: "Auto-Debit" },
] as const;

export function getPaymentMethodLabel(method?: PaymentMethodId | null): string {
  if (!method) return "Unspecified";
  return PAYMENT_METHODS.find((m) => m.id === method)?.label ?? method;
}

export interface AppleCategoryColor {
  id: string;
  label: string;
  hex: string;
}

export const APPLE_CATEGORY_COLORS: readonly AppleCategoryColor[] = [
  { id: "blue", label: "Blue", hex: "#007AFF" },
  { id: "green", label: "Green", hex: "#34C759" },
  { id: "indigo", label: "Indigo", hex: "#5856D6" },
  { id: "orange", label: "Orange", hex: "#FF9500" },
  { id: "pink", label: "Pink", hex: "#FF2D55" },
  { id: "purple", label: "Purple", hex: "#AF52DE" },
  { id: "red", label: "Red", hex: "#FF3B30" },
  { id: "teal", label: "Teal", hex: "#00C7BE" },
  { id: "yellow", label: "Yellow", hex: "#EAB308" },
  { id: "slate", label: "Slate", hex: "#64748B" },
] as const;

export interface CategoryIconEntry {
  name: string;
  label: string;
  icon: LucideIcon;
  keywords: string;
}

export const CATEGORY_ICON_LIBRARY: readonly CategoryIconEntry[] = [
  { name: "Coffee", label: "Coffee", icon: Coffee, keywords: "cafe tea drink" },
  { name: "Pizza", label: "Pizza", icon: Pizza, keywords: "food fast dining" },
  { name: "Utensils", label: "Dining", icon: Utensils, keywords: "restaurant meal food" },
  { name: "ShoppingBag", label: "Bag", icon: ShoppingBag, keywords: "groceries retail" },
  { name: "ShoppingCart", label: "Cart", icon: ShoppingCart, keywords: "supermarket store" },
  { name: "Bus", label: "Bus", icon: Bus, keywords: "transit commute metro" },
  { name: "Car", label: "Car", icon: Car, keywords: "cab uber transport" },
  { name: "Fuel", label: "Fuel", icon: Fuel, keywords: "petrol diesel gas" },
  { name: "Bike", label: "Bike", icon: Bike, keywords: "cycle scooter ride" },
  { name: "Plane", label: "Plane", icon: Plane, keywords: "flight travel trip" },
  { name: "Home", label: "Home", icon: Home, keywords: "rent house apartment" },
  { name: "Zap", label: "Bills", icon: Zap, keywords: "electricity utility power" },
  { name: "Wifi", label: "Internet", icon: Wifi, keywords: "broadband network" },
  { name: "Smartphone", label: "Phone", icon: Smartphone, keywords: "mobile recharge" },
  { name: "BookOpen", label: "Books", icon: BookOpen, keywords: "study supplies notes" },
  { name: "GraduationCap", label: "Education", icon: GraduationCap, keywords: "tuition college stipend" },
  { name: "Gamepad2", label: "Gaming", icon: Gamepad2, keywords: "games play console" },
  { name: "Music", label: "Music", icon: Music, keywords: "spotify concert audio" },
  { name: "Film", label: "Movies", icon: Film, keywords: "cinema streaming entertainment" },
  { name: "Ticket", label: "Tickets", icon: Ticket, keywords: "events shows pass" },
  { name: "Dumbbell", label: "Fitness", icon: Dumbbell, keywords: "gym workout sport" },
  { name: "HeartPulse", label: "Health", icon: HeartPulse, keywords: "medical doctor pharmacy" },
  { name: "Baby", label: "Kids", icon: Baby, keywords: "child family baby" },
  { name: "Dog", label: "Pets", icon: Dog, keywords: "dog cat vet pet" },
  { name: "Shirt", label: "Clothing", icon: Shirt, keywords: "fashion apparel wear" },
  { name: "Sparkles", label: "Care", icon: Sparkles, keywords: "salon beauty skincare" },
  { name: "Wrench", label: "Repair", icon: Wrench, keywords: "maintenance tools service" },
  { name: "Camera", label: "Photo", icon: Camera, keywords: "gear media studio" },
  { name: "Repeat", label: "Recurring", icon: Repeat, keywords: "subscription membership" },
  { name: "Tag", label: "Shopping", icon: Tag, keywords: "retail purchase deal" },
  { name: "Gift", label: "Gift", icon: Gift, keywords: "present celebration" },
  { name: "Award", label: "Bonus", icon: Award, keywords: "prize scholarship reward" },
  { name: "Coins", label: "Coins", icon: Coins, keywords: "cashback change allowance" },
  { name: "HandCoins", label: "Allowance", icon: HandCoins, keywords: "support pocket money" },
  { name: "PiggyBank", label: "Savings", icon: PiggyBank, keywords: "stash reserve fund" },
  { name: "Landmark", label: "Bank", icon: Landmark, keywords: "deposit transfer finance" },
  { name: "Briefcase", label: "Salary", icon: Briefcase, keywords: "job work payroll" },
  { name: "Laptop", label: "Freelance", icon: Laptop, keywords: "remote gig client" },
  { name: "Store", label: "Business", icon: Store, keywords: "shop sales revenue" },
  { name: "TrendingUp", label: "Invest", icon: TrendingUp, keywords: "stocks mutual fund" },
  { name: "Wallet", label: "Wallet", icon: Wallet, keywords: "cash pocket money" },
  { name: "HeartHandshake", label: "Family", icon: HeartHandshake, keywords: "parents support care" },
] as const;

const ICON_LIBRARY_MAP = new Map<string, LucideIcon>(
  CATEGORY_ICON_LIBRARY.map((item) => [item.name, item.icon]),
);

export function getLucideIconByName(name?: string | null): LucideIcon {
  if (name && ICON_LIBRARY_MAP.has(name)) {
    return ICON_LIBRARY_MAP.get(name)!;
  }
  return Tag;
}

export function hexToSoftBg(hex: string, isDark: boolean): string {
  const clean = hex.replace("#", "");
  if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `rgba(${r}, ${g}, ${b}, ${isDark ? 0.2 : 0.14})`;
    }
  }
  return isDark ? "rgba(0, 122, 255, 0.2)" : "rgba(0, 122, 255, 0.14)";
}

export interface CategoryMeta {
  id: string;
  label: string;
  type: TransactionType;
  icon: LucideIcon;
  iconName: string;
  color: string;
  softBgLight: string;
  softBgDark: string;
  iconSource: "lucide" | "image";
  customImageUri?: string;
  isCustom?: boolean;
}

export interface CustomCategoryRecord {
  id: string;
  userId: string;
  type: TransactionType;
  name: string;
  color: string;
  iconSource: "lucide" | "image";
  iconName?: string;
  customImageUri?: string;
  createdAt: string;
  updatedAt: string;
}

function makeBuiltIn(
  id: string,
  label: string,
  type: TransactionType,
  icon: LucideIcon,
  iconName: string,
  color: string,
): CategoryMeta {
  return {
    id,
    label,
    type,
    icon,
    iconName,
    color,
    softBgLight: hexToSoftBg(color, false),
    softBgDark: hexToSoftBg(color, true),
    iconSource: "lucide",
    isCustom: false,
  };
}

export const EXPENSE_CATEGORIES: readonly CategoryMeta[] = [
  makeBuiltIn("food_dining", "Dining", "expense", Utensils, "Utensils", "#FF9500"),
  makeBuiltIn("groceries", "Groceries", "expense", ShoppingBag, "ShoppingBag", "#34C759"),
  makeBuiltIn("transport_fuel", "Transport", "expense", Car, "Car", "#007AFF"),
  makeBuiltIn("shopping", "Shopping", "expense", Tag, "Tag", "#AF52DE"),
  makeBuiltIn("bills_utilities", "Bills", "expense", Zap, "Zap", "#EAB308"),
  makeBuiltIn("rent_housing", "Rent", "expense", Home, "Home", "#5856D6"),
  makeBuiltIn("entertainment", "Entertainment", "expense", Film, "Film", "#FF2D55"),
  makeBuiltIn("health_medical", "Health", "expense", HeartPulse, "HeartPulse", "#FF3B30"),
  makeBuiltIn("travel", "Travel", "expense", Plane, "Plane", "#00C7BE"),
  makeBuiltIn("education", "Education", "expense", GraduationCap, "GraduationCap", "#0A84FF"),
  makeBuiltIn("books_supplies", "Books & Supplies", "expense", BookOpen, "BookOpen", "#5AC8FA"),
  makeBuiltIn("subscriptions", "Subscriptions", "expense", Repeat, "Repeat", "#BF5AF2"),
  makeBuiltIn("personal_care", "Personal Care", "expense", Sparkles, "Sparkles", "#FF6482"),
  makeBuiltIn("fitness", "Fitness", "expense", Dumbbell, "Dumbbell", "#30D158"),
  makeBuiltIn("investments", "Investments", "expense", TrendingUp, "TrendingUp", "#34C759"),
  makeBuiltIn("other_expense", "Other", "expense", MoreHorizontal, "MoreHorizontal", "#8E8E93"),
] as const;

export const INCOME_CATEGORIES: readonly CategoryMeta[] = [
  makeBuiltIn("parents_family", "Parents / Family", "income", HeartHandshake, "HeartHandshake", "#FF2D55"),
  makeBuiltIn("allowance", "Allowance", "income", Wallet, "Wallet", "#FF9500"),
  makeBuiltIn("stipend_scholarship", "Stipend", "income", GraduationCap, "GraduationCap", "#5856D6"),
  makeBuiltIn("salary", "Salary", "income", Briefcase, "Briefcase", "#30D158"),
  makeBuiltIn("freelance", "Freelance", "income", Laptop, "Laptop", "#007AFF"),
  makeBuiltIn("business", "Business", "income", Store, "Store", "#00C7BE"),
  makeBuiltIn("investment_return", "Investments", "income", LineChart, "LineChart", "#32ADE6"),
  makeBuiltIn("refund", "Refund / Cashback", "income", RotateCcw, "RotateCcw", "#EAB308"),
  makeBuiltIn("gift_other", "Gift", "income", Gift, "Gift", "#AF52DE"),
  makeBuiltIn("other_income", "Other", "income", PlusCircle, "PlusCircle", "#8E8E93"),
] as const;

export const ALL_CATEGORIES: readonly CategoryMeta[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
];

const BUILT_IN_CATEGORY_MAP = new Map<string, CategoryMeta>(
  ALL_CATEGORIES.map((c) => [c.id, c]),
);

export function customRecordToCategoryMeta(
  rec: CustomCategoryRecord,
): CategoryMeta {
  return {
    id: rec.id,
    label: rec.name,
    type: rec.type,
    icon: getLucideIconByName(rec.iconName),
    iconName: rec.iconName ?? "Tag",
    color: rec.color,
    softBgLight: hexToSoftBg(rec.color, false),
    softBgDark: hexToSoftBg(rec.color, true),
    iconSource: rec.iconSource,
    customImageUri: rec.customImageUri,
    isCustom: true,
  };
}

export function getCategoriesByType(
  type: TransactionType,
  customCategories: readonly CustomCategoryRecord[] = [],
): CategoryMeta[] {
  const builtIn = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const customForType = customCategories
    .filter((c) => c.type === type)
    .map(customRecordToCategoryMeta);
  return [...builtIn, ...customForType];
}

export function getDefaultCategoryId(type: TransactionType): string {
  return type === "income" ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id;
}

export function getOtherCategoryId(type: TransactionType): string {
  return type === "income" ? "other_income" : "other_expense";
}

export function getCategoryById(
  categoryId: string,
  fallbackType: TransactionType = "expense",
  customCategories: readonly CustomCategoryRecord[] = [],
): CategoryMeta {
  const customMatch = customCategories.find((c) => c.id === categoryId);
  if (customMatch) {
    return customRecordToCategoryMeta(customMatch);
  }
  const found = BUILT_IN_CATEGORY_MAP.get(categoryId);
  if (found) return found;
  if (categoryId === "other") {
    return fallbackType === "income"
      ? INCOME_CATEGORIES[INCOME_CATEGORIES.length - 1]
      : EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
  }
  return fallbackType === "income"
    ? INCOME_CATEGORIES[INCOME_CATEGORIES.length - 1]
    : EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export const PRESET_TRANSACTION_TAGS = [
  "Work",
  "Weekend",
  "Family",
  "Recurring",
] as const;

export function formatTransactionDisplayDate(
  isoDate: string,
  includeTime = false,
): string {
  return formatSmartTransactionDate(isoDate, includeTime);
}

export function formatFormDateLabel(date: Date): string {
  const now = new Date();
  const startOfPicked = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const dayDiff = Math.round(
    (startOfToday.getTime() - startOfPicked.getTime()) / 86_400_000,
  );

  const full = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (dayDiff === 0) return `Today, ${full}`;
  if (dayDiff === 1) return `Yesterday, ${full}`;
  return full;
}

export function formatFormTimeLabel(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
