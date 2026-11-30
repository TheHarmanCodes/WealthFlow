import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { BlurTargetView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useUser } from "@clerk/expo";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  Camera,
  Eye,
  EyeOff,
  TrendingUp,
  Plus,
  ArrowUpRightFromSquare,
  Wallet,
} from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { AccountDevicesPopover } from "@/components/navigation/account-devices-popover";
import {
  DynamicScreenHeader,
  HEADER_TOP_MARGIN,
} from "@/components/navigation/dynamic-screen-header";
import {
  DateRangeDropdown,
  startOfDay,
  type DateRange,
} from "@/components/navigation/date-range-dropdown";
import { HomeScreenHeader } from "@/components/navigation/home-screen-header";
import { AnimatedBottomSheet } from "@/components/profile/animated-bottom-sheet";
import { GlassCard } from "@/components/ui/glass-card";
import { CategoryIconBadge } from "@/components/ui/badge";
import {
  MOCK_TRANSACTIONS,
  TOTAL_BALANCE,
  TOTAL_INCOME,
  TOTAL_EXPENSES,
  NET_CASHFLOW,
  PRIOR_INCOME,
  PRIOR_EXPENSES,
  formatCurrency,
  pctChange,
  type MockTransaction,
} from "@/constants/mock-transactions";

// ── Mini Bar Chart ─────────────────────────────────────────────────────────────
const BAR_DATA = [42, 65, 50, 78, 55, 90, 68]; // mock weekly heights %

function MiniBarChart({ isDark }: { isDark: boolean }) {
  const barColor = isDark ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.65)";
  return (
    <View style={styles.miniChart}>
      {BAR_DATA.map((h, i) => (
        <View
          key={i}
          style={[
            styles.miniBar,
            {
              height: `${h}%` as `${number}%`,
              backgroundColor: barColor,
              opacity: i === BAR_DATA.length - 1 ? 1 : 0.5 + i * 0.08,
            },
          ]}
        />
      ))}
    </View>
  );
}

// ── Quick Action Button ────────────────────────────────────────────────────────
interface ActionBtnProps {
  icon: React.ReactNode;
  label: string;
  isDark: boolean;
  onPress: () => void;
  accent?: boolean;
}

function ActionBtn({ icon, label, isDark, onPress, accent }: ActionBtnProps) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  return (
    <Pressable
      onPressIn={() => scale.set(withTiming(0.93, { duration: 80 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 160 }))}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.actionBtnOuter}
    >
      <Animated.View style={animStyle}>
        <View
          style={[
            styles.actionBtnCircle,
            {
              backgroundColor: accent
                ? "#007AFF"
                : isDark
                  ? "#1C1C1E"
                  : "#F0F0F5",
            },
          ]}
        >
          {icon}
        </View>
        <Text
          style={[
            styles.actionBtnLabel,
            { color: isDark ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.6)" },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// ── Cashflow Segmented Tick Strip ─────────────────────────────────────────────
const TICK_COUNT = 22;
const TICK_INDICES = Array.from({ length: TICK_COUNT }, (_, i) => i);

function CashflowTicks({ color }: { color: string }) {
  return (
    <View style={styles.cfTicksRow}>
      {TICK_INDICES.map((i) => (
        <View
          key={i}
          style={[styles.cfTick, { backgroundColor: color }]}
        />
      ))}
    </View>
  );
}

// ── Transaction Row (in Recent list) ──────────────────────────────────────────
interface TxRowProps {
  tx: MockTransaction;
  isDark: boolean;
  onPress: () => void;
}

function TxRow({ tx, isDark, onPress }: TxRowProps) {
  const { dollars, cents, sign } = formatCurrency(tx.amount);
  const isIncome = tx.type === "income";
  const amountColor = isIncome ? "#30D158" : isDark ? "#FF453A" : "#FF3B30";

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const Icon = tx.Icon;

  return (
    <Pressable
      onPressIn={() => scale.set(withTiming(0.98, { duration: 70 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 150 }))}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tx.merchant} ${sign}${dollars}${cents}`}
    >
      <Animated.View
        style={[
          styles.txRow,
          {
            backgroundColor: isDark ? "#1C1C1E" : "#FFFFFF",
            borderColor: isDark
              ? "rgba(255,255,255,0.07)"
              : "rgba(0,0,0,0.06)",
          },
          animStyle,
        ]}
      >
        <CategoryIconBadge
          icon={<Icon size={18} color={isIncome ? "#30D158" : isDark ? "#FFFFFF" : "#1C1C1E"} />}
          theme={tx.categoryTheme}
          size={42}
        />
        <View style={styles.txMeta}>
          <Text
            style={[
              styles.txTitle,
              { color: isDark ? "#FFFFFF" : "#000000" },
            ]}
            numberOfLines={1}
          >
            {tx.merchant}
          </Text>
          <Text
            style={[
              styles.txSub,
              { color: isDark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)" },
            ]}
          >
            {tx.displayDate} · {tx.category}
          </Text>
        </View>
        <View style={styles.txRight}>
          <Text style={[styles.txAmount, { color: amountColor }]}>
            {isIncome ? "+" : "-"}{dollars}
            <Text style={[styles.txCents, { color: amountColor }]}>{cents}</Text>
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

// ── Transaction Detail Sheet ───────────────────────────────────────────────────
interface TxDetailProps {
  tx: MockTransaction;
  isDark: boolean;
}

function TxDetail({ tx, isDark }: TxDetailProps) {
  const { dollars, cents } = formatCurrency(tx.amount);
  const isIncome = tx.type === "income";
  const amountColor = isIncome ? "#30D158" : isDark ? "#FF453A" : "#FF3B30";
  const labelColor = isDark ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.45)";
  const valueColor = isDark ? "#FFFFFF" : "#000000";
  const dividerColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
  const Icon = tx.Icon;

  const rows: { label: string; value: string }[] = [
    { label: "Date & Time", value: tx.displayDate },
    { label: "Category", value: tx.category },
    { label: "Payment Method", value: tx.paymentMethod },
    { label: "Status", value: tx.status.charAt(0).toUpperCase() + tx.status.slice(1) },
    ...(tx.notes ? [{ label: "Notes", value: tx.notes }] : []),
  ];

  return (
    <View style={styles.detailRoot}>
      {/* Amount hero */}
      <View style={styles.detailHero}>
        <CategoryIconBadge
          icon={<Icon size={22} color={isIncome ? "#30D158" : isDark ? "#FFFFFF" : "#1C1C1E"} />}
          theme={tx.categoryTheme}
          size={52}
        />
        <View style={styles.detailHeroText}>
          <Text style={[styles.detailMerchant, { color: valueColor }]}>
            {tx.merchant}
          </Text>
          <Text style={[styles.detailAmount, { color: amountColor }]}>
            {isIncome ? "+" : "-"}{dollars}
            <Text style={[styles.detailCents, { color: amountColor }]}>{cents}</Text>
          </Text>
        </View>
      </View>

      {/* Info rows */}
      <View
        style={[styles.detailCard, { backgroundColor: isDark ? "#1C1C1E" : "#F5F5F7" }]}
      >
        {rows.map((row, i) => (
          <View key={row.label}>
            {i > 0 && (
              <View style={[styles.detailDivider, { backgroundColor: dividerColor }]} />
            )}
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: labelColor }]}>
                {row.label}
              </Text>
              <Text style={[styles.detailValue, { color: valueColor }]} numberOfLines={2}>
                {row.value}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const router = useRouter();
  const { user } = useUser();
  const blurTargetRef = useRef<View | null>(null);
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;

  const [balanceVisible, setBalanceVisible] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const now = new Date();
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: startOfDay(now),
    };
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<MockTransaction | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleTxPress = useCallback((tx: MockTransaction) => {
    setSelectedTx(tx);
    setSheetOpen(true);
  }, []);

  const handleSheetClose = useCallback(() => {
    setSheetOpen(false);
  }, []);

  // Computed display
  const balance = formatCurrency(TOTAL_BALANCE);
  const netCF = formatCurrency(NET_CASHFLOW);
  const incCF = formatCurrency(TOTAL_INCOME);
  const expCF = formatCurrency(TOTAL_EXPENSES);
  const incPct = pctChange(TOTAL_INCOME, PRIOR_INCOME);
  const expPct = pctChange(TOTAL_EXPENSES, PRIOR_EXPENSES);
  const balancePct = 8.2; // mock month-over-month
  const incomeBarPct =
    (TOTAL_INCOME / (TOTAL_INCOME + TOTAL_EXPENSES)) * 100;
  const expenseBarPct =
    (TOTAL_EXPENSES / (TOTAL_INCOME + TOTAL_EXPENSES)) * 100;

  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textSecondary = isDark
    ? "rgba(255,255,255,0.45)"
    : "rgba(0,0,0,0.45)";
  const cardBg = isDark ? "#1C1C1E" : "#FFFFFF";
  const sectionBorder = isDark
    ? "rgba(255,255,255,0.08)"
    : "rgba(0,0,0,0.07)";
  const inAccent = "#0094ff";
  const outGrey = isDark ? "rgba(255,255,255,0.28)" : "#D1D5DB";
  const iconBoxBg = isDark ? "rgba(255,255,255,0.06)" : "#F8FAFC";

  const filteredTransactions = useMemo(() => {
    const rangeStartMs = startOfDay(dateRange.start).getTime();
    const rangeEndMs = startOfDay(dateRange.end).getTime() + 86_399_999;
    return MOCK_TRANSACTIONS.filter((tx) => {
      const txMs = new Date(tx.date).getTime();
      return txMs >= rangeStartMs && txMs <= rangeEndMs;
    });
  }, [dateRange]);

  const RECENT = filteredTransactions.slice(0, 6);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: isDark ? "#000000" : "#F8FAFC" },
      ]}
    >
      <BlurTargetView ref={blurTargetRef} style={styles.root}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            {
              // Aligns scrollable Home header with the fixed 40×40 three-dot ring
              paddingTop: headerTop + 12,
              paddingBottom: insets.bottom + 120,
            },
          ]}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
        >
          {/* Scrollable Home Header — moves with content while three-dot ring stays fixed */}
          <HomeScreenHeader
            firstName={user?.firstName}
            imageUrl={user?.imageUrl}
            dateRange={dateRange}
            onPressDateRange={() => setCalendarOpen(true)}
            onPressProfile={() => setAccountOpen(true)}
          />

          {/* ── A. Balance Card ─────────────────────────────────────────── */}
          <GlassCard
            tint={isDark ? "dark" : "light"}
            className="mb-4"
            contentClassName="p-5"
          >
            {/* Header row */}
            <View style={styles.balanceHeader}>
              <Text style={[styles.balanceLabel, { color: textSecondary }]}>
                Total Balance
              </Text>
              <Pressable
                onPress={() => setBalanceVisible((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={
                  balanceVisible ? "Hide balance" : "Show balance"
                }
                hitSlop={12}
              >
                {balanceVisible ? (
                  <EyeOff size={18} color={textSecondary} />
                ) : (
                  <Eye size={18} color={textSecondary} />
                )}
              </Pressable>
            </View>

            {/* Balance + mini chart */}
            <View style={styles.balanceRow}>
              <View>
                {balanceVisible ? (
                  <Text style={styles.balanceAmount}>
                    <Text
                      style={[styles.balanceDollars, { color: textPrimary }]}
                    >
                      {balance.dollars}
                    </Text>
                    <Text
                      style={[
                        styles.balanceCents,
                        { color: textSecondary },
                      ]}
                    >
                      {balance.cents}
                    </Text>
                  </Text>
                ) : (
                  <Text style={[styles.balanceDollars, { color: textPrimary }]}>
                    ••••••
                  </Text>
                )}

                {/* Trend pill */}
                <View style={styles.trendRow}>
                  <TrendingUp size={13} color="#30D158" strokeWidth={2.5} />
                  <Text style={styles.trendText}>
                    +{balancePct}% this month
                  </Text>
                </View>
              </View>

              <MiniBarChart isDark={isDark} />
            </View>
          </GlassCard>

          {/* ── B. Quick Actions ────────────────────────────────────────── */}
          <View style={[styles.actionsRow, { marginBottom: 20 }]}>
            <ActionBtn
              icon={<Plus size={22} color="#FFFFFF" strokeWidth={2.5} />}
              label="Add Money"
              isDark={isDark}
              accent
              onPress={() => {
                // TODO: open add-money sheet
              }}
            />
            <ActionBtn
              icon={
                <ArrowUpRight
                  size={22}
                  color={isDark ? "#FFFFFF" : "#1C1C1E"}
                  strokeWidth={2.5}
                />
              }
              label="Send"
              isDark={isDark}
              onPress={() => {
                // TODO: open send sheet
              }}
            />
            <ActionBtn
              icon={
                <ArrowDownLeft
                  size={22}
                  color={isDark ? "#FFFFFF" : "#1C1C1E"}
                  strokeWidth={2.5}
                />
              }
              label="Receive"
              isDark={isDark}
              onPress={() => {
                // TODO: open receive sheet
              }}
            />
            <ActionBtn
              icon={
                <Camera
                  size={22}
                  color={isDark ? "#FFFFFF" : "#1C1C1E"}
                  strokeWidth={2.5}
                />
              }
              label="Scan"
              isDark={isDark}
              onPress={() => {
                // TODO: navigate to camera → AI expense flow
                router.push("/scan-receipt" as never);
              }}
            />
          </View>

          {/* ── C. Cashflow ─────────────────────────────────────────────── */}
          <View
            style={[
              styles.section,
              {
                backgroundColor: cardBg,
                borderColor: sectionBorder,
                marginBottom: 16,
              },
            ]}
          >
            {/* Header Row: Wallet Icon + Title left, ↗ Box Button right */}
            <Pressable
              onPress={() => router.push("/(tabs)/stats")}
              style={styles.cfHeaderRow}
              accessibilityRole="button"
              accessibilityLabel="View cashflow stats"
            >
              <View style={styles.cfTitleGroup}>
                <View
                  style={[
                    styles.cfIconBox,
                    {
                      backgroundColor: iconBoxBg,
                      borderColor: sectionBorder,
                    },
                  ]}
                >
                  <Wallet size={15} color={textSecondary} strokeWidth={2} />
                </View>
                <Text style={[styles.cfTitleText, { color: textPrimary }]}>
                  Cashflow
                </Text>
              </View>

              <View
                style={[
                  styles.cfArrowBox,
                  {
                    backgroundColor: iconBoxBg,
                    borderColor: sectionBorder,
                  },
                ]}
              >
                <ArrowUpRight size={15} color={textPrimary} strokeWidth={2.2} />
              </View>
            </Pressable>

            {/* Net total */}
            <Text style={styles.cfNet}>
              <Text style={[styles.cfNetDollars, { color: textPrimary }]}>
                {netCF.dollars}
              </Text>
              <Text style={[styles.cfNetCents, { color: textSecondary }]}>
                {netCF.cents}
              </Text>
            </Text>

            {/* Income + Outflow Columns */}
            <View style={styles.cfCols}>
              {/* In */}
              <View style={[styles.cfCol, { borderLeftColor: inAccent }]}>
                <View>
                  <Text style={styles.cfAmountLine}>
                    <Text style={[styles.cfAmount, { color: textPrimary }]}>
                      {incCF.dollars}
                    </Text>
                    <Text style={[styles.cfInOutTag, { color: textSecondary }]}>
                      {" "}In
                    </Text>
                  </Text>
                  <View style={styles.cfBadge}>
                    {incPct >= 0 ? (
                      <ArrowUp size={11} color="#30D158" strokeWidth={2.5} />
                    ) : (
                      <ArrowDown size={11} color={textSecondary} strokeWidth={2.5} />
                    )}
                    <Text style={[styles.cfBadgeText, { color: textSecondary }]}>
                      {Math.abs(incPct)}% vs last month
                    </Text>
                  </View>
                </View>

                <View style={styles.cfBottomGroup}>
                  <Text style={[styles.cfPct, { color: textPrimary }]}>
                    {Math.round(incomeBarPct)}%
                  </Text>
                  <CashflowTicks color={inAccent} />
                </View>
              </View>

              {/* Out (grey instead of red) */}
              <View style={[styles.cfCol, { borderLeftColor: outGrey }]}>
                <View>
                  <Text style={styles.cfAmountLine}>
                    <Text style={[styles.cfAmount, { color: textPrimary }]}>
                      {expCF.dollars}
                    </Text>
                    <Text style={[styles.cfInOutTag, { color: textSecondary }]}>
                      {" "}Out
                    </Text>
                  </Text>
                  <View style={styles.cfBadge}>
                    {expPct >= 0 ? (
                      <ArrowUp size={11} color="#30D158" strokeWidth={2.5} />
                    ) : (
                      <ArrowDown size={11} color={textSecondary} strokeWidth={2.5} />
                    )}
                    <Text style={[styles.cfBadgeText, { color: textSecondary }]}>
                      {Math.abs(expPct)}% vs last month
                    </Text>
                  </View>
                </View>

                <View style={styles.cfBottomGroup}>
                  <Text style={[styles.cfPct, { color: textPrimary }]}>
                    {Math.round(expenseBarPct)}%
                  </Text>
                  <CashflowTicks color={outGrey} />
                </View>
              </View>
            </View>
          </View>

          {/* ── D. Recent Transactions ───────────────────────────────────── */}
          <View style={styles.recentHeader}>
            <Text style={[styles.sectionTitle, { color: textPrimary }]}>
              Recent
            </Text>
            <Pressable
              onPress={() => router.push("/(tabs)/stats")}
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

          <View style={styles.txList}>
            {RECENT.length > 0 ? (
              RECENT.map((tx) => (
                <TxRow
                  key={tx.id}
                  tx={tx}
                  isDark={isDark}
                  onPress={() => handleTxPress(tx)}
                />
              ))
            ) : (
              <View
                style={[
                  styles.section,
                  {
                    backgroundColor: cardBg,
                    borderColor: sectionBorder,
                    alignItems: "center",
                    paddingVertical: 24,
                  },
                ]}
              >
                <Text
                  style={{
                    color: textSecondary,
                    fontSize: 14,
                    fontFamily: "PlusJakartaSans-Medium",
                  }}
                >
                  No transactions in this date range
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </BlurTargetView>

      {/* Fixed Top-Right Three-Dots Ring & Popover Overlay */}
      <DynamicScreenHeader
        blurTarget={blurTargetRef}
        topOffset={headerTop}
        onSelectOption={(optionId) => {
          if (optionId === "date-range") {
            setCalendarOpen(true);
          }
        }}
      />

      {/* Calendar Custom Date-Range Dropdown */}
      <DateRangeDropdown
        visible={calendarOpen}
        value={dateRange}
        blurTarget={blurTargetRef}
        topOffset={headerTop + 62}
        onApply={setDateRange}
        onClose={() => setCalendarOpen(false)}
      />

      {/* Profile Icon Quick Account & Devices Blur Card */}
      <AccountDevicesPopover
        visible={accountOpen}
        blurTarget={blurTargetRef}
        topOffset={headerTop + 62}
        onClose={() => setAccountOpen(false)}
      />

      {/* Transaction Detail Sheet */}
      {selectedTx && (
        <AnimatedBottomSheet
          visible={sheetOpen}
          onClose={handleSheetClose}
        >
          {() => <TxDetail tx={selectedTx} isDark={isDark} />}
        </AnimatedBottomSheet>
      )}
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20 },

  // Balance card
  balanceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  balanceLabel: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Medium",
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  balanceAmount: { flexDirection: "row", alignItems: "baseline" },
  balanceDollars: {
    fontSize: 40,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -1.5,
  },
  balanceCents: {
    fontSize: 24,
    fontFamily: "PlusJakartaSans-SemiBold",
    letterSpacing: -0.5,
  },
  trendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 8,
    backgroundColor: "rgba(48,209,88,0.12)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  trendText: {
    color: "#30D158",
    fontSize: 12,
    fontFamily: "PlusJakartaSans-SemiBold",
  },

  // Mini chart
  miniChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 52,
    paddingBottom: 2,
  },
  miniBar: {
    width: 6,
    borderRadius: 3,
    minHeight: 4,
  },

  // Quick actions
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  actionBtnOuter: {
    alignItems: "center",
    flex: 1,
  },
  actionBtnCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  actionBtnLabel: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-Medium",
    textAlign: "center",
  },

  // Section card (Cashflow)
  section: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.3,
  },

  // Cashflow
  cfHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  cfTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cfIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cfTitleText: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans-SemiBold",
    letterSpacing: -0.2,
  },
  cfArrowBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cfNet: { flexDirection: "row", alignItems: "baseline", marginBottom: 18 },
  cfNetDollars: {
    fontSize: 32,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -1,
  },
  cfNetCents: {
    fontSize: 28,
    fontFamily: "PlusJakartaSans-SemiBold",
    letterSpacing: -0.6,
  },
  cfCols: { flexDirection: "row", gap: 14 },
  cfCol: {
    flex: 1,
    borderLeftWidth: 2,
    paddingLeft: 10,
    justifyContent: "space-between",
  },
  cfAmountLine: {
    marginBottom: 2,
  },
  cfAmount: {
    fontSize: 17,
    fontFamily: "PlusJakartaSans-SemiBold",
    letterSpacing: -0.3,
  },
  cfInOutTag: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Medium",
  },
  cfBadge: { flexDirection: "row", alignItems: "center", gap: 3 },
  cfBadgeText: { fontSize: 11, fontFamily: "PlusJakartaSans-Medium" },
  cfBottomGroup: {
    marginTop: 14,
    gap: 6,
  },
  cfPct: { fontSize: 13, fontFamily: "PlusJakartaSans-SemiBold" },
  cfTicksRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 14,
  },
  cfTick: {
    width: 2.5,
    height: 14,
    borderRadius: 1.5,
  },

  // Recent transactions
  recentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllText: {
    color: "#007AFF",
    fontSize: 13,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  txList: { gap: 10 },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  txMeta: { flex: 1, gap: 2 },
  txTitle: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  txSub: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
  },
  txRight: { alignItems: "flex-end" },
  txAmount: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-Bold",
  },
  txCents: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-SemiBold",
  },

  // Transaction detail sheet
  detailRoot: { paddingBottom: 24 },
  detailHero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  detailHeroText: { flex: 1 },
  detailMerchant: {
    fontSize: 20,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  detailAmount: {
    fontSize: 28,
    fontFamily: "PlusJakartaSans-Bold",
    letterSpacing: -0.8,
  },
  detailCents: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans-SemiBold",
  },
  detailCard: {
    marginHorizontal: 20,
    borderRadius: 16,
    overflow: "hidden",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  detailLabel: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Medium",
  },
  detailValue: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-SemiBold",
    textAlign: "right",
    maxWidth: "55%",
  },
  detailDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
});
