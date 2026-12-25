import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { BlurTargetView } from "expo-blur";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { HapticsController as Haptics } from "@/utils/haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUser } from "@clerk/expo";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowUpRightFromSquare,
  Calendar,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  ScanLine,
  Wallet,
} from "lucide-react-native";
import {
  ActionBtn,
  MiniBarChart,
  TxRow,
} from "@/components/finance/home-dashboard-components";
import { AccountDevicesPopover } from "@/components/navigation/account-devices-popover";
import {
  DateRangeDropdown,
  formatDateRangeLabel,
  startOfDay,
  type DateRange,
} from "@/components/navigation/date-range-dropdown";
import {
  DynamicScreenHeader,
  HEADER_TOP_MARGIN,
  type HeaderMenuItem,
} from "@/components/navigation/dynamic-screen-header";
import { HomeScreenHeader } from "@/components/navigation/home-screen-header";
import { useTabBlurTarget } from "@/components/navigation/tab-blur-target-context";
import { CurrencyOnboardingModal } from "@/components/CurrencyOnboardingModal";
import { CategoryBadge } from "@/components/transactions/CategoryBadge";
import { TransactionDetailSheet } from "@/components/transactions/TransactionDetailSheet";
import { TransactionFormSheet } from "@/components/transactions/TransactionFormSheet";
import { GlassCard } from "@/components/ui/glass-card";
import type { TransactionRecord } from "@/db/database";
import {
  chatAttachmentSchema,
  copyAiAttachmentToUploads,
  normalizeMimeType,
  resolvePickerAssetSize,
} from "@/lib/ai-chat-schema";
import { setPendingAiHandoff } from "@/lib/ai-handoff-store";
import {
  getCategoryById,
  type CategoryMeta,
  type TransactionType,
} from "@/lib/categories";
import { useFinanceStore } from "@/lib/finance-store";
import {
  groupTransactionsByDate,
  type TransactionDateSection,
} from "@/lib/format-date";
import { usePreferences } from "@/lib/preferences";
import {
  formatCompactMoney,
  formatMoney,
  isWholeAmount,
} from "@/utils/currency";

interface CategoryBucket {
  key: string;
  type: TransactionType;
  category: CategoryMeta;
  total: number;
  count: number;
  percentage: number;
  items: TransactionRecord[];
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isDark = useColorScheme() === "dark";
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { prefs } = usePreferences();
  const {
    assets,
    transactions,
    customCategories,
    hydrated,
    loadError,
    balancesHidden,
    totalLiquidBalance,
    totalCreditDue,
    displayCurrency,
    hasConfirmedCurrency,
    toggleBalancesHidden,
    retryHydration,
  } = useFinanceStore();

  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const scanBusyRef = useRef(false);
  const { setTabBlurTarget } = useTabBlurTarget();
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;

  useFocusEffect(
    useCallback(() => {
      if (hydrated && blurTargetRef.current) {
        setTabBlurTarget(blurTargetRef);
      }
    }, [hydrated, setTabBlurTarget]),
  );

  // Default to Last 30 Days (e.g. Nov 10 – Dec 9)
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = startOfDay(new Date());
    return {
      start: new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - 29,
      ),
      end: today,
      isAllTime: false,
    };
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [balanceColWidth, setBalanceColWidth] = useState(0);
  const [spentColWidth, setSpentColWidth] = useState(0);

  const effectiveBalanceColWidth =
    balanceColWidth > 0
      ? balanceColWidth
      : Math.max(120, windowWidth - 40 - 40 - 60 - 12);
  const effectiveSpentColWidth =
    spentColWidth > 0
      ? spentColWidth
      : Math.max(110, windowWidth - 40 - 40 - 110);
  const popoverTopOffset =
    headerHeight > 0 ? headerTop + 12 + headerHeight + 8 : headerTop + 62;

  // View Switcher: Recent | Category
  const [listMode, setListMode] = useState<"recent" | "category">("recent");
  const [expandedCategoryKey, setExpandedCategoryKey] = useState<string | null>(
    null,
  );

  // Transaction Form & Detail Sheets
  const [formOpen, setFormOpen] = useState(false);
  const [formType, setFormType] = useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [detailTx, setDetailTx] = useState<TransactionRecord | null>(null);
  const [currencyOnboardingOpen, setCurrencyOnboardingOpen] = useState(false);

  const openNewTransaction = useCallback(
    (mode: TransactionType) => {
      Haptics.selectionAsync().catch(() => {});
      if (!hasConfirmedCurrency) {
        setCurrencyOnboardingOpen(true);
        return;
      }
      setEditingTx(null);
      setFormType(mode);
      setFormOpen(true);
    },
    [hasConfirmedCurrency],
  );

  const openEditTransaction = useCallback((tx: TransactionRecord) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingTx(tx);
    setFormType(tx.type);
    setFormOpen(true);
  }, []);

  const handleScanReceipt = useCallback(async () => {
    if (scanBusyRef.current) return;
    Haptics.selectionAsync().catch(() => {});
    if (!hasConfirmedCurrency) {
      setCurrencyOnboardingOpen(true);
      return;
    }
    if (!user?.id) return;

    scanBusyRef.current = true;
    try {
      let perm = await ImagePicker.getCameraPermissionsAsync();
      if (!perm.granted) {
        perm = await ImagePicker.requestCameraPermissionsAsync();
      }
      if (!perm.granted) {
        Alert.alert(
          "Camera Access Required",
          "Camera access is needed to scan receipts and financial documents.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => {
                void Linking.openSettings();
              },
            },
          ],
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      const segment = asset.uri.split("/").pop()?.split("?")[0];
      const resolvedName =
        asset.fileName?.trim() ||
        (segment && segment.trim().length > 0 ? segment : "receipt.jpg");
      const resolvedMime = normalizeMimeType(
        asset.mimeType,
        resolvedName,
        asset.uri,
      );
      const resolvedSize = await resolvePickerAssetSize(
        asset.uri,
        asset.fileSize,
      );

      const parsed = chatAttachmentSchema.safeParse({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: "image",
        uri: asset.uri,
        name: resolvedName,
        mimeType: resolvedMime,
        size: resolvedSize,
      });

      if (!parsed.success) {
        const msg =
          parsed.error.issues[0]?.message ??
          "Please capture a valid JPG, PNG, WebP, or HEIC image (5 MB max).";
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {},
        );
        Alert.alert("Unable to Attach Image", msg);
        return;
      }

      const persisted = await copyAiAttachmentToUploads(parsed.data, user.id);

      setPendingAiHandoff({
        attachment: persisted,
        suggestedPrompt:
          "I uploaded a receipt/document image. Please scan it, extract all required values, and add it as an expense or income as per the document.",
        quickSuggestions: [
          "Scan & add as Expense",
          "Scan & add as Income",
          "Extract itemized bill details",
        ],
        createdAt: Date.now(),
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      router.navigate("/(tabs)/ai");
    } catch (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {},
      );
      Alert.alert(
        "Scan Failed",
        err instanceof Error && err.message.trim()
          ? err.message
          : "Could not capture receipt image. Please try again.",
      );
    } finally {
      scanBusyRef.current = false;
    }
  }, [hasConfirmedCurrency, router, user]);

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets],
  );

  const liquidAssetCount = useMemo(
    () => assets.filter((a) => a.type !== "credit").length,
    [assets],
  );

  // Real 7-day activity spark bars computed from user transactions
  const last7DayBars = useMemo(() => {
    const today = startOfDay(new Date());
    const totals = new Array<number>(7).fill(0);
    for (const tx of transactions) {
      const d = startOfDay(new Date(tx.occurredAt));
      const diff = Math.round((today.getTime() - d.getTime()) / 86_400_000);
      if (diff >= 0 && diff < 7) {
        totals[6 - diff] += tx.amount;
      }
    }
    const maxVal = Math.max(...totals);
    if (maxVal <= 0) return [16, 16, 16, 16, 16, 16, 16];
    return totals.map((val) =>
      val <= 0 ? 16 : Math.max(24, Math.round((val / maxVal) * 100)),
    );
  }, [transactions]);

  // Filter transactions by selected DateRange
  const periodTransactions = useMemo(() => {
    if (dateRange.isAllTime) {
      return transactions;
    }
    const rangeStartMs = startOfDay(dateRange.start).getTime();
    const rangeEndMs = startOfDay(dateRange.end).getTime() + 86_399_999;
    return transactions.filter((tx) => {
      const txMs = new Date(tx.occurredAt).getTime();
      return txMs >= rangeStartMs && txMs <= rangeEndMs;
    });
  }, [dateRange, transactions]);

  // Period Totals (Expense & Income)
  const { totalSpent, totalIncome } = useMemo(() => {
    let spent = 0;
    let income = 0;
    for (const tx of periodTransactions) {
      if (tx.type === "expense") spent += tx.amount;
      else income += tx.amount;
    }
    return {
      totalSpent: Math.round(spent * 100) / 100,
      totalIncome: Math.round(income * 100) / 100,
    };
  }, [periodTransactions]);

  // Expense Category Breakdown for Spending by Category card
  const expenseCategoriesBreakdown = useMemo(() => {
    const grouped = new Map<
      string,
      { category: CategoryMeta; amount: number; count: number }
    >();
    for (const tx of periodTransactions) {
      if (tx.type !== "expense") continue;
      const cat = getCategoryById(tx.categoryId, "expense", customCategories);
      const existing = grouped.get(cat.id);
      if (existing) {
        existing.amount += tx.amount;
        existing.count += 1;
      } else {
        grouped.set(cat.id, { category: cat, amount: tx.amount, count: 1 });
      }
    }

    const list = Array.from(grouped.values()).sort(
      (a, b) => b.amount - a.amount,
    );
    return list.map((item) => ({
      ...item,
      amount: Math.round(item.amount * 100) / 100,
      percentage:
        totalSpent > 0 ? Math.round((item.amount / totalSpent) * 100) : 0,
    }));
  }, [customCategories, periodTransactions, totalSpent]);

  // Grouped Category Buckets for the Category View in Recent section
  const groupedCategoryBuckets = useMemo<CategoryBucket[]>(() => {
    const map = new Map<string, CategoryBucket>();
    for (const tx of periodTransactions) {
      const key = `${tx.type}:${tx.categoryId}`;
      const existing = map.get(key);
      if (existing) {
        existing.total += tx.amount;
        existing.count += 1;
        existing.items.push(tx);
      } else {
        map.set(key, {
          key,
          type: tx.type,
          category: getCategoryById(tx.categoryId, tx.type, customCategories),
          total: tx.amount,
          count: 1,
          percentage: 0,
          items: [tx],
        });
      }
    }

    const buckets = Array.from(map.values()).map((bucket) => {
      const denom = bucket.type === "expense" ? totalSpent : totalIncome;
      return {
        ...bucket,
        total: Math.round(bucket.total * 100) / 100,
        percentage: denom > 0 ? Math.round((bucket.total / denom) * 100) : 0,
      };
    });

    // Expenses first (highest first), then Income (highest first)
    buckets.sort((a, b) => {
      if (a.type !== b.type) return a.type === "expense" ? -1 : 1;
      return b.total - a.total;
    });
    return buckets;
  }, [customCategories, periodTransactions, totalIncome, totalSpent]);

  const recentTransactions = useMemo(
    () => periodTransactions.slice(0, 12),
    [periodTransactions],
  );

  const recentDateSections = useMemo(
    () => groupTransactionsByDate(recentTransactions),
    [recentTransactions],
  );

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark ? "#8E8E93" : "#6E6E73";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const sectionBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const homeMenuItems: HeaderMenuItem[] = useMemo(
    () => [
      {
        id: "date-range",
        label: "Date Range Filter",
        icon: <Calendar size={15} color={textPrimary} strokeWidth={2} />,
        onPress: () => setCalendarOpen(true),
      },
      {
        id: "customization",
        label: "Customization",
        icon: <Palette size={15} color={textPrimary} strokeWidth={2} />,
        onPress: () => router.push("/customization"),
      },
    ],
    [router, textPrimary],
  );

  if (isLoaded && user?.id && loadError) {
    return (
      <View
        style={[
          styles.loadingRoot,
          { backgroundColor: isDark ? "#000000" : "#F8FAFC" },
        ]}
      >
        <View className="w-full max-w-[340px] bg-white dark:bg-[#1C1C1E] rounded-3xl p-7 border border-black/[0.04] dark:border-white/[0.08] items-center gap-4">
          <View className="w-14 h-14 rounded-full bg-[#FF3B30]/12 items-center justify-center">
            <AlertCircle size={26} color="#FF3B30" strokeWidth={1.9} />
          </View>
          <View className="items-center gap-1.5">
            <Text
              style={{ color: textPrimary }}
              className="text-[18px] font-jakarta-bold text-center"
            >
              Unable to Load Accounts
            </Text>
            <Text
              style={{ color: textSecondary }}
              className="text-[13px] font-jakarta text-center leading-[19px]"
            >
              {loadError}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              retryHydration();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading accounts"
            className="flex-row items-center gap-2 px-5 h-11 rounded-full bg-[#007AFF] active:opacity-85"
          >
            <RotateCcw size={15} color="#FFFFFF" strokeWidth={2.4} />
            <Text className="text-[14px] font-jakarta-bold text-white">
              Retry
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Clean loading state until Clerk user & SQLite store hydrate
  if (!isLoaded || !user?.id || !hydrated) {
    return (
      <View
        style={[
          styles.loadingRoot,
          { backgroundColor: isDark ? "#000000" : "#F8FAFC" },
        ]}
      >
        <ActivityIndicator size="large" color="#007AFF" />
        <Text
          style={{ color: textSecondary }}
          className="text-[14px] font-jakarta-medium mt-3"
        >
          Loading your accounts...
        </Text>
      </View>
    );
  }

  const topCategories = expenseCategoriesBreakdown.slice(0, 4);
  const periodLabel = formatDateRangeLabel(dateRange);

  return (
    <View
      style={[styles.root, { backgroundColor: isDark ? "#000000" : "#F8FAFC" }]}
    >
      <BlurTargetView ref={blurTargetRef} style={styles.root}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: headerTop + 12,
              paddingBottom: insets.bottom + 120,
            },
          ]}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
        >
          {/* Scrollable Home Header */}
          <HomeScreenHeader
            firstName={user.firstName}
            imageUrl={user.imageUrl}
            dateRange={dateRange}
            onPressDateRange={() => setCalendarOpen(true)}
            onPressProfile={() => setAccountOpen(true)}
            onHeaderLayout={setHeaderHeight}
          />

          {/* ── A. Live Total Balance Card ─────────────────────────────── */}
          <GlassCard
            tint={isDark ? "dark" : "light"}
            className="mb-4"
            contentClassName="p-5"
          >
            <View style={styles.balanceHeader}>
              <Text style={[styles.balanceLabel, { color: textSecondary }]}>
                Total Liquid Balance
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  void toggleBalancesHidden();
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  balancesHidden ? "Show balance" : "Hide balance"
                }
                hitSlop={12}
              >
                {balancesHidden ? (
                  <EyeOff size={18} color={textSecondary} />
                ) : (
                  <Eye size={18} color={textSecondary} />
                )}
              </Pressable>
            </View>

            <View style={styles.balanceRow}>
              <View
                className="flex-1 pr-3 min-w-0"
                onLayout={(e) => {
                  const next = Math.max(
                    0,
                    Math.round(e.nativeEvent.layout.width - 12),
                  );
                  if (Math.abs(next - balanceColWidth) >= 2) {
                    setBalanceColWidth(next);
                  }
                }}
              >
                <Text
                  variant="heroAmount"
                  minFontSize={22}
                  fitContainerWidth={effectiveBalanceColWidth}
                  fit
                  tabularNums
                  style={[styles.balanceAmountText, { color: textPrimary }]}
                >
                  {balancesHidden
                    ? "••••••"
                    : formatMoney(totalLiquidBalance, displayCurrency, {
                        decimals: isWholeAmount(totalLiquidBalance)
                          ? 0
                          : undefined,
                      })}
                </Text>

                <View className="flex-row items-center flex-wrap gap-2 mt-2">
                  <Pressable
                    onPress={() => router.push("/(tabs)/wallet")}
                    className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] active:opacity-75"
                  >
                    <Wallet size={12} color="#007AFF" />
                    <Text className="text-[11px] font-jakarta-semibold text-[#6E6E73] dark:text-[#8E8E93]">
                      {liquidAssetCount === 0
                        ? "Add an account in Wallet"
                        : `${liquidAssetCount} ${liquidAssetCount === 1 ? "account" : "accounts"}`}
                    </Text>
                  </Pressable>

                  {totalCreditDue > 0 && (
                    <View
                      style={{
                        backgroundColor: isDark
                          ? "rgba(255, 159, 10, 0.16)"
                          : "#FFF3E0",
                      }}
                      className="flex-row items-center gap-1 px-2.5 py-1 rounded-full"
                    >
                      <CreditCard size={11} color="#FF9500" />
                      <Text
                        style={{ fontVariant: ["tabular-nums"] }}
                        className="text-[11px] font-jakarta-semibold text-[#FF9500]"
                      >
                        Due{" "}
                        {balancesHidden
                          ? "••••"
                          : formatCompactMoney(totalCreditDue, displayCurrency)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              <MiniBarChart isDark={isDark} bars={last7DayBars} />
            </View>
          </GlassCard>

          {/* ── B. Updated 4-Button Quick Action Row ────────────────────── */}
          <View style={[styles.actionsRow, { marginBottom: 20 }]}>
            <ActionBtn
              icon={<Minus size={22} color="#FFFFFF" strokeWidth={2.6} />}
              label="Expense"
              isDark={isDark}
              accent
              onPress={() => openNewTransaction("expense")}
            />
            <ActionBtn
              icon={
                <ArrowDownLeft
                  size={22}
                  color={isDark ? "#FFFFFF" : "#1C1C1E"}
                  strokeWidth={2.4}
                />
              }
              label="Income"
              isDark={isDark}
              onPress={() => openNewTransaction("income")}
            />
            <ActionBtn
              icon={
                <Landmark
                  size={20}
                  color={isDark ? "#FFFFFF" : "#1C1C1E"}
                  strokeWidth={2.2}
                />
              }
              label="Tax"
              isDark={isDark}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                router.push("/tax");
              }}
            />
            <ActionBtn
              icon={
                <ScanLine
                  size={21}
                  color={isDark ? "#FFFFFF" : "#1C1C1E"}
                  strokeWidth={2.2}
                />
              }
              label="Scan"
              isDark={isDark}
              onPress={() => void handleScanReceipt()}
            />
          </View>

          {/* ── C. Spending by Category Card ────────────────────────────── */}
          <View
            style={{ borderCurve: "continuous" }}
            className="bg-[#F5F5F7] dark:bg-[#18181A] rounded-[28px] overflow-hidden p-5 border border-black/[0.08] dark:border-white/[0.14] mb-5 gap-4"
          >
            {isDark && (
              <LinearGradient
                pointerEvents="none"
                colors={["rgba(255,255,255,0.05)", "rgba(255,255,255,0.01)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}

            {/* Header Row */}
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <Text
                  style={{ color: textPrimary }}
                  className="text-[16px] font-jakarta-bold tracking-[-0.2px]"
                >
                  Spending by Category
                </Text>
              </View>

              <Pressable
                onPress={() => router.push("/(tabs)/stats")}
                accessibilityRole="button"
                accessibilityLabel="Open stats tab"
                className="w-8 h-8 rounded-full bg-white/90 dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] items-center justify-center active:opacity-75"
              >
                <ArrowUpRight size={15} color={textPrimary} strokeWidth={2.2} />
              </Pressable>
            </View>

            {/* Total Spent + Compact Income Badge */}
            <View className="flex-row items-baseline justify-between flex-wrap gap-2">
              <View
                style={{ flexShrink: 1, flexGrow: 1, minWidth: 0 }}
                onLayout={(e) => {
                  const next = Math.max(
                    0,
                    Math.round(e.nativeEvent.layout.width),
                  );
                  if (Math.abs(next - spentColWidth) >= 2) {
                    setSpentColWidth(next);
                  }
                }}
              >
                <Text
                  style={{ color: textSecondary }}
                  className="text-[12px] font-jakarta-medium mb-0.5"
                >
                  Spent · {periodLabel}
                </Text>
                <Text
                  numberOfLines={1}
                  fit
                  tabularNums
                  minFontSize={19}
                  fitContainerWidth={effectiveSpentColWidth}
                  style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
                  className="text-[30px] font-jakarta-bold tracking-[-0.8px]"
                >
                  {balancesHidden
                    ? "••••••"
                    : formatMoney(totalSpent, displayCurrency, {
                        decimals: isWholeAmount(totalSpent) ? 0 : undefined,
                      })}
                </Text>
              </View>

              <View className="px-3 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08]">
                <Text
                  style={{ fontVariant: ["tabular-nums"] }}
                  className="text-[12px] font-jakarta-semibold text-[#6E6E73] dark:text-[#8E8E93]"
                >
                  Income{" "}
                  <Text className="text-[#30D158] font-jakarta-bold">
                    {balancesHidden
                      ? "••••"
                      : formatMoney(totalIncome, displayCurrency, {
                          compact: true,
                          sign: "always",
                        })}
                  </Text>
                </Text>
              </View>
            </View>

            {/* Multi-Segment Horizontal Category Bar */}
            {expenseCategoriesBreakdown.length > 0 ? (
              <View className="w-full h-1.5 rounded-full overflow-hidden flex-row gap-[2px] bg-black/[0.06] dark:bg-white/10">
                {expenseCategoriesBreakdown.map((item) => (
                  <View
                    key={item.category.id}
                    style={{
                      flex: Math.max(item.amount, 0.01),
                      backgroundColor: item.category.color,
                    }}
                    className="h-full rounded-full"
                  />
                ))}
              </View>
            ) : (
              <View className="w-full h-1.5 rounded-full bg-[#E5E5EA] dark:bg-white/10" />
            )}

            {/* Top 3–4 Categories or Clean Empty State */}
            {topCategories.length === 0 ? (
              <View className="py-3 items-center">
                <Text
                  style={{ color: textSecondary }}
                  className="text-[13px] font-jakarta-medium"
                >
                  No expenses in this period
                </Text>
              </View>
            ) : (
              <View className="gap-3 pt-0.5">
                {topCategories.map((item) => (
                  <View
                    key={item.category.id}
                    className="flex-row items-center justify-between gap-3"
                  >
                    <View className="flex-row items-center gap-2.5 flex-1">
                      <CategoryBadge
                        category={item.category}
                        size={32}
                        borderRadius={11}
                      />
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={{ color: textPrimary }}
                        className="text-[14px] font-jakarta-semibold flex-1"
                      >
                        {item.category.label}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-2.5">
                      <Text
                        style={{
                          color: textSecondary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[12px] font-jakarta-medium"
                      >
                        {item.percentage}%
                      </Text>
                      <Text
                        style={{
                          color: textPrimary,
                          fontVariant: ["tabular-nums"],
                        }}
                        className="text-[14px] font-jakarta-bold min-w-[68px] text-right"
                      >
                        {balancesHidden
                          ? "••••"
                          : formatMoney(item.amount, displayCurrency, {
                              decimals: isWholeAmount(item.amount)
                                ? 0
                                : undefined,
                            })}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* ── D. Upgraded Recent Section (Recent | Category + View All) ── */}
          <View className="flex-row items-center justify-between gap-2 mb-3">
            <Text style={[styles.sectionTitle, { color: textPrimary }]}>
              Recent
            </Text>

            <View className="flex-row items-center gap-2.5">
              {/* Compact Apple Segmented Toggle */}
              <View
                style={{
                  backgroundColor: isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(118,118,128,0.12)",
                }}
                className="flex-row p-0.5 rounded-xl"
              >
                {(
                  [
                    { key: "recent", label: "Recent" },
                    { key: "category", label: "Category" },
                  ] as const
                ).map((tab) => {
                  const selected = listMode === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setListMode(tab.key);
                      }}
                      style={{
                        backgroundColor: selected
                          ? isDark
                            ? "#2C2C2E"
                            : "#FFFFFF"
                          : "transparent",
                      }}
                      className="px-2.5 py-1 rounded-[10px]"
                    >
                      <Text
                        style={{
                          color: selected ? textPrimary : textSecondary,
                        }}
                        className={`text-[11px] ${
                          selected ? "font-jakarta-bold" : "font-jakarta-medium"
                        }`}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  router.push({
                    pathname: "/transactions",
                    params: {
                      startMs: String(startOfDay(dateRange.start).getTime()),
                      endMs: String(
                        startOfDay(dateRange.end).getTime() + 86_399_999,
                      ),
                      isAllTime: dateRange.isAllTime ? "1" : "0",
                      periodLabel,
                    },
                  });
                }}
                style={styles.viewAllBtn}
                accessibilityRole="button"
                accessibilityLabel="View all transactions"
              >
                <Text style={styles.viewAllText}>View All</Text>
                <ArrowUpRightFromSquare
                  size={13}
                  color="#007AFF"
                  strokeWidth={2}
                />
              </Pressable>
            </View>
          </View>

          {/* List Body */}
          {periodTransactions.length === 0 ? (
            <View
              style={[
                styles.emptySection,
                {
                  backgroundColor: cardBg,
                  borderColor: sectionBorder,
                },
              ]}
            >
              <Text
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-bold"
              >
                No transactions in {periodLabel}
              </Text>
              <Text
                style={{ color: textSecondary }}
                className="text-[13px] font-jakarta text-center mt-1 max-w-[260px] leading-[18px]"
              >
                Log an expense or income to track your cashflow and category
                breakdown automatically.
              </Text>
              <Pressable
                onPress={() => openNewTransaction("expense")}
                className="mt-4 flex-row items-center gap-1.5 px-4 h-10 rounded-full bg-[#007AFF] active:opacity-85"
              >
                <Plus size={15} color="#FFFFFF" strokeWidth={2.5} />
                <Text className="text-[13px] font-jakarta-bold text-white">
                  Log Expense
                </Text>
              </Pressable>
            </View>
          ) : listMode === "recent" ? (
            prefs.transactionGrouping === "grouped" ? (
              <View className="gap-3.5">
                {recentDateSections.map((section: TransactionDateSection) => {
                  const hasExp = section.spentTotal > 0;
                  const hasInc = section.incomeTotal > 0;
                  const subText = balancesHidden
                    ? "••••"
                    : hasExp && !hasInc
                      ? formatMoney(-section.spentTotal, displayCurrency, {
                          decimals: isWholeAmount(section.spentTotal)
                            ? 0
                            : undefined,
                        })
                      : !hasExp && hasInc
                        ? formatMoney(section.incomeTotal, displayCurrency, {
                            sign: "always",
                            decimals: isWholeAmount(section.incomeTotal)
                              ? 0
                              : undefined,
                          })
                        : `${section.netTotal >= 0 ? "+" : "-"}${formatMoney(
                            Math.abs(section.netTotal),
                            displayCurrency,
                            {
                              decimals: isWholeAmount(section.netTotal)
                                ? 0
                                : undefined,
                            },
                          )}`;
                  const subColor = balancesHidden
                    ? textSecondary
                    : hasExp && !hasInc
                      ? isDark
                        ? "#FF453A"
                        : "#FF3B30"
                      : !hasExp && hasInc
                        ? "#30D158"
                        : section.netTotal >= 0
                          ? "#30D158"
                          : isDark
                            ? "#FF453A"
                            : "#FF3B30";

                  return (
                    <View key={section.key} className="gap-2">
                      <View className="flex-row items-center justify-between px-1">
                        <Text
                          style={{ color: textSecondary }}
                          className="text-[12px] font-jakarta-bold uppercase tracking-[0.6px]"
                        >
                          {section.label}
                        </Text>
                        <Text
                          style={{
                            color: subColor,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[12px] font-jakarta-bold"
                        >
                          {subText}
                        </Text>
                      </View>
                      <View style={styles.txList}>
                        {section.data.map((tx) => {
                          const asset = assetMap.get(tx.assetId);
                          return (
                            <TxRow
                              key={tx.id}
                              tx={tx}
                              assetName={asset?.name}
                              currencyCode={asset?.currency ?? displayCurrency}
                              includeTime={prefs.includeTransactionTime}
                              customCategories={customCategories}
                              showInlineDate={false}
                              balancesHidden={balancesHidden}
                              isDark={isDark}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                setDetailTx(tx);
                              }}
                            />
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.txList}>
                {recentTransactions.map((tx) => {
                  const asset = assetMap.get(tx.assetId);
                  return (
                    <TxRow
                      key={tx.id}
                      tx={tx}
                      assetName={asset?.name}
                      currencyCode={asset?.currency ?? displayCurrency}
                      includeTime={prefs.includeTransactionTime}
                      customCategories={customCategories}
                      showInlineDate
                      balancesHidden={balancesHidden}
                      isDark={isDark}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setDetailTx(tx);
                      }}
                    />
                  );
                })}
              </View>
            )
          ) : (
            <View style={styles.txList}>
              {groupedCategoryBuckets.map((bucket) => {
                const isExpanded = expandedCategoryKey === bucket.key;
                const isIncome = bucket.type === "income";
                const amountColor = isIncome
                  ? "#30D158"
                  : isDark
                    ? "#FF453A"
                    : "#FF3B30";

                return (
                  <View key={bucket.key} className="gap-2">
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setExpandedCategoryKey((prev) =>
                          prev === bucket.key ? null : bucket.key,
                        );
                      }}
                      style={{
                        backgroundColor: cardBg,
                        borderColor: isExpanded ? "#007AFF" : sectionBorder,
                        borderWidth: 1,
                        borderCurve: "continuous",
                      }}
                      className="flex-row items-center gap-3 p-3.5 rounded-[20px] active:opacity-85"
                    >
                      <CategoryBadge
                        category={bucket.category}
                        size={44}
                        borderRadius={14}
                      />

                      <View className="flex-1 min-w-0">
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={{ color: textPrimary }}
                          className="text-[15px] font-jakarta-semibold"
                        >
                          {bucket.category.label}
                        </Text>
                        <Text
                          style={{
                            color: textSecondary,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[12px] font-jakarta mt-0.5"
                        >
                          {bucket.count}{" "}
                          {bucket.count === 1 ? "transaction" : "transactions"}{" "}
                          · {bucket.percentage}%
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-2">
                        <Text
                          style={{
                            color: balancesHidden ? textSecondary : amountColor,
                            fontVariant: ["tabular-nums"],
                          }}
                          className="text-[15px] font-jakarta-bold"
                        >
                          {balancesHidden
                            ? "••••"
                            : formatMoney(
                                isIncome ? bucket.total : -bucket.total,
                                displayCurrency,
                                {
                                  sign: isIncome ? "always" : "auto",
                                  decimals: isWholeAmount(bucket.total)
                                    ? 0
                                    : undefined,
                                },
                              )}
                        </Text>
                        {isExpanded ? (
                          <ChevronUp size={16} color={textSecondary} />
                        ) : (
                          <ChevronDown size={16} color={textSecondary} />
                        )}
                      </View>
                    </Pressable>

                    {isExpanded && (
                      <View className="pl-4 gap-2">
                        {bucket.items.map((tx) => {
                          const asset = assetMap.get(tx.assetId);
                          return (
                            <TxRow
                              key={tx.id}
                              tx={tx}
                              assetName={asset?.name}
                              currencyCode={asset?.currency ?? displayCurrency}
                              includeTime={prefs.includeTransactionTime}
                              customCategories={customCategories}
                              showInlineDate
                              balancesHidden={balancesHidden}
                              isDark={isDark}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                setDetailTx(tx);
                              }}
                            />
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </BlurTargetView>

      {/* Fixed Top-Right Three-Dots Ring & Popover Overlay */}
      <DynamicScreenHeader
        blurTarget={blurTargetRef}
        topOffset={headerTop}
        menuItems={homeMenuItems}
      />

      {/* Calendar Custom Date-Range Dropdown */}
      <DateRangeDropdown
        visible={calendarOpen}
        value={dateRange}
        blurTarget={blurTargetRef}
        topOffset={popoverTopOffset}
        onApply={setDateRange}
        onClose={() => setCalendarOpen(false)}
      />

      {/* Profile Icon Quick Account & Devices Blur Card */}
      <AccountDevicesPopover
        visible={accountOpen}
        blurTarget={blurTargetRef}
        topOffset={popoverTopOffset}
        onClose={() => setAccountOpen(false)}
      />

      {/* Add / Edit Transaction Modal Sheet */}
      <TransactionFormSheet
        visible={formOpen}
        initialType={formType}
        editingTransaction={editingTx}
        onClose={() => {
          setFormOpen(false);
          setEditingTx(null);
        }}
      />

      {/* Transaction Detail Sheet (Read / Edit / Delete) */}
      <TransactionDetailSheet
        visible={Boolean(detailTx)}
        transaction={detailTx}
        onClose={() => setDetailTx(null)}
        onEdit={openEditTransaction}
      />

      <CurrencyOnboardingModal
        visible={currencyOnboardingOpen}
        onConfirmed={() => setCurrencyOnboardingOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20 },

  balanceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  balanceAmountText: {
    fontSize: 36,
    fontWeight: "700",
    letterSpacing: -1.2,
  },

  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllText: {
    color: "#007AFF",
    fontSize: 13,
    fontWeight: "600",
  },
  txList: { gap: 10 },
  emptySection: {
    borderRadius: 24,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
  },
});
