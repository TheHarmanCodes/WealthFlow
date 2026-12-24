import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { useUser } from "@clerk/expo";
import { HapticsController as Haptics } from "@/utils/haptics";
import { LinearGradient } from "expo-linear-gradient";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  AlertCircle,
  ArrowLeftRight,
  CreditCard,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Wallet as WalletIcon,
} from "lucide-react-native";
import { CurrencyOnboardingModal } from "@/components/CurrencyOnboardingModal";
import { TabScreenWrapper } from "@/components/navigation/tab-screen-wrapper";
import { AddEditCardSheet } from "@/components/wallet/add-edit-card-sheet";
import { CardActionsSheet } from "@/components/wallet/card-actions-sheet";
import { CardDeck } from "@/components/wallet/card-deck";
import { CardDetailSheet } from "@/components/wallet/card-detail-sheet";
import { HeroCornerPattern } from "@/components/wallet/card-patterns";
import { TransferMoneySheet } from "@/components/wallet/transfer-money-sheet";
import { WalletCard } from "@/components/wallet/wallet-card";
import { usePreferences } from "@/lib/preferences";
import {
  formatCompactMoney,
  formatMoney,
  isWholeAmount,
} from "@/utils/currency";
import {
  useWalletStore,
  type WalletAsset,
} from "@/lib/wallet-store";

export default function WalletScreen() {
  const isDark = useColorScheme() === "dark";
  const { user, isLoaded } = useUser();
  const { prefs } = usePreferences();
  const {
    assets,
    hydrated,
    loadError,
    balancesHidden,
    primaryAsset,
    bankTotal,
    cashTotal,
    walletTotal,
    totalLiquidBalance,
    totalCreditDue,
    displayCurrency,
    hasConfirmedCurrency,
    toggleBalancesHidden,
    retryHydration,
  } = useWalletStore();

  const [activeAssetId, setActiveAssetId] = useState<string | null>(null);
  const [addEditOpen, setAddEditOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<WalletAsset | null>(null);
  const [detailAsset, setDetailAsset] = useState<WalletAsset | null>(null);
  const [actionsAsset, setActionsAsset] = useState<WalletAsset | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferFromId, setTransferFromId] = useState<string | null>(null);
  const [currencyOnboardingOpen, setCurrencyOnboardingOpen] = useState(false);

  const resolvedActiveId =
    activeAssetId && assets.some((a) => a.id === activeAssetId)
      ? activeAssetId
      : primaryAsset?.id ?? assets[0]?.id ?? null;

  const defaultHolderName =
    user?.fullName?.trim().toUpperCase() || "Account Holder";

  const openAddAsset = () => {
    Haptics.selectionAsync().catch(() => {});
    if (!hasConfirmedCurrency) {
      setCurrencyOnboardingOpen(true);
      return;
    }
    setEditingAsset(null);
    setAddEditOpen(true);
  };

  const openEditAsset = (asset: WalletAsset) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingAsset(asset);
    setAddEditOpen(true);
  };

  const openTransfer = (fromId?: string | null) => {
    Haptics.selectionAsync().catch(() => {});
    setTransferFromId(fromId ?? resolvedActiveId);
    setTransferOpen(true);
  };

  const breakdownSegments = [
    {
      key: "bank",
      label: "Bank",
      amount: bankTotal,
      color: "#007AFF",
      present: bankTotal > 0 || assets.some((a) => a.type === "bank"),
    },
    {
      key: "cash",
      label: "Cash",
      amount: cashTotal,
      color: "#34C759",
      present: cashTotal > 0 || assets.some((a) => a.type === "cash"),
    },
    {
      key: "wallet",
      label: "Wallet",
      amount: walletTotal,
      color: "#AF52DE",
      present: walletTotal > 0 || assets.some((a) => a.type === "wallet"),
    },
  ].filter((seg) => seg.present);

  const activeBarSegments = breakdownSegments.filter((seg) => seg.amount > 0);
  const canTransfer = assets.length >= 2;

  if (isLoaded && user?.id && loadError) {
    return (
      <TabScreenWrapper
        title="Wallet"
        lightBackgroundColor="#F2F2F7"
        menuItems={[]}
      >
        <View className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-7 border border-black/[0.04] dark:border-white/[0.08] items-center gap-4 mt-4">
          <View className="w-16 h-16 rounded-full bg-[#FF3B30]/12 items-center justify-center">
            <AlertCircle size={28} color="#FF3B30" strokeWidth={1.9} />
          </View>
          <View className="items-center gap-1.5">
            <Text className="text-[19px] font-jakarta-bold tracking-[-0.3px] text-black dark:text-white text-center">
              Unable to Load Wallet
            </Text>
            <Text className="text-[14px] font-jakarta text-[#6E6E73] dark:text-[#8E8E93] text-center leading-[20px] max-w-[280px]">
              {loadError}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              retryHydration();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading wallet"
            className="flex-row items-center gap-2 px-5 h-11 rounded-full bg-[#007AFF] active:opacity-85 mt-1"
          >
            <RotateCcw size={15} color="#FFFFFF" strokeWidth={2.4} />
            <Text className="text-[14px] font-jakarta-bold text-white">
              Retry
            </Text>
          </Pressable>
        </View>
      </TabScreenWrapper>
    );
  }

  if (!isLoaded || !user?.id || !hydrated) {
    return (
      <TabScreenWrapper
        title="Wallet"
        lightBackgroundColor="#F2F2F7"
        menuItems={[]}
      >
        <View className="py-24 items-center justify-center gap-3">
          <ActivityIndicator size="large" color="#007AFF" />
          <Text className="text-[14px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]">
            Loading your wallet...
          </Text>
        </View>
      </TabScreenWrapper>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TabScreenWrapper
        title="Wallet"
        lightBackgroundColor="#F2F2F7"
        menuItems={[]}
      >
        <View className="gap-5">
          {/* ── 1. Apple Card–Inspired Net Balance Hero Widget ────────────── */}
          <View className="bg-[#F5F5F7] dark:bg-[#18181A] rounded-[28px] overflow-hidden p-5 border border-black/[0.08] dark:border-white/[0.14] gap-4">
            {/* Subtle Dark-Mode LinearGradient Satin Sheen */}
            {isDark && (
              <LinearGradient
                pointerEvents="none"
                colors={["rgba(255,255,255,0.05)", "rgba(255,255,255,0.01)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            )}

            {/* Artistic Top-Right Corner Orbital & Constellation Pattern */}
            <HeroCornerPattern isDark={isDark} />

            {/* Top Row: Total Balance kicker + Circular Privacy Toggle */}
            <View className="gap-1">
              <View className="flex-row items-center justify-between">
                <Text className="text-[13px] font-jakarta-semibold text-[#6E6E73] dark:text-[#8E8E93]">
                  Total Balance
                </Text>

                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    void toggleBalancesHidden();
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={
                    balancesHidden ? "Show balances" : "Hide balances"
                  }
                  className="w-9 h-9 rounded-full bg-white/95 dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/[0.08] items-center justify-center active:opacity-75"
                >
                  {balancesHidden ? (
                    <EyeOff size={16} color={isDark ? "#FFFFFF" : "#000000"} />
                  ) : (
                    <Eye size={16} color={isDark ? "#FFFFFF" : "#000000"} />
                  )}
                </Pressable>
              </View>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ fontVariant: ["tabular-nums"] }}
                className="text-[34px] font-jakarta-bold tracking-[-1px] text-black dark:text-white"
              >
                {balancesHidden
                  ? "••••••"
                  : formatMoney(totalLiquidBalance, displayCurrency, {
                      decimals: isWholeAmount(totalLiquidBalance)
                        ? 0
                        : undefined,
                    })}
              </Text>
            </View>

            {/* Sleek 6px Horizontal Segmented Asset Breakdown Bar */}
            <View className="gap-2.5">
              {activeBarSegments.length > 0 ? (
                <View className="w-full h-1.5 rounded-full overflow-hidden flex-row gap-[2px] bg-black/[0.06] dark:bg-white/10">
                  {activeBarSegments.map((seg) => (
                    <View
                      key={seg.key}
                      style={{
                        flex: seg.amount,
                        backgroundColor: seg.color,
                      }}
                      className="h-full rounded-full"
                    />
                  ))}
                </View>
              ) : (
                <View className="w-full h-1.5 rounded-full bg-[#E5E5EA] dark:bg-white/10" />
              )}

              {/* Compact Inline Legend + Credit Due Pill */}
              <View className="flex-row items-center justify-between flex-wrap gap-2">
                <View className="flex-row items-center flex-wrap gap-x-3.5 gap-y-1.5">
                  {breakdownSegments.map((seg) => (
                    <View
                      key={seg.key}
                      className="flex-row items-center gap-1.5"
                    >
                      <View
                        style={{ backgroundColor: seg.color }}
                        className="w-2 h-2 rounded-full"
                      />
                      <Text
                        style={{ fontVariant: ["tabular-nums"] }}
                        className="text-[12px] font-jakarta-medium text-[#6E6E73] dark:text-[#8E8E93]"
                      >
                        {seg.label}{" "}
                        <Text className="font-jakarta-semibold text-black dark:text-white">
                          {balancesHidden
                            ? "••••"
                            : formatCompactMoney(seg.amount, displayCurrency)}
                        </Text>
                      </Text>
                    </View>
                  ))}
                </View>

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
                      Credit Due{" "}
                      {balancesHidden
                        ? "••••"
                        : formatCompactMoney(totalCreditDue, displayCurrency)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* ── 2. Two Equal-Width Action Pill Buttons ────────────────────── */}
          <View className="flex-row items-center gap-3">
            <Pressable
              onPress={openAddAsset}
              accessibilityRole="button"
              accessibilityLabel="Add Asset"
              className="flex-1 h-12 rounded-full bg-[#007AFF] flex-row items-center justify-center gap-2 active:opacity-85"
            >
              <Plus size={17} color="#FFFFFF" strokeWidth={2.5} />
              <Text className="text-[15px] font-jakarta-bold text-white">
                Add Asset
              </Text>
            </Pressable>

            <Pressable
              onPress={() => openTransfer()}
              disabled={!canTransfer}
              accessibilityRole="button"
              accessibilityLabel="Transfer"
              style={{ opacity: canTransfer ? 1 : 0.5 }}
              className="flex-1 h-12 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.04] dark:border-white/[0.08] flex-row items-center justify-center gap-2 active:opacity-75"
            >
              <ArrowLeftRight
                size={16}
                color={isDark ? "#FFFFFF" : "#000000"}
                strokeWidth={2.2}
              />
              <Text className="text-[15px] font-jakarta-semibold text-black dark:text-white">
                Transfer
              </Text>
            </Pressable>
          </View>

          {/* ── 3. Cards & Assets Section ─────────────────────────────────── */}
          {hydrated && !loadError && assets.length === 0 ? (
            <View className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-7 border border-black/[0.04] dark:border-white/[0.08] items-center gap-4">
              <View className="w-16 h-16 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] items-center justify-center">
                <WalletIcon size={28} color="#007AFF" strokeWidth={1.8} />
              </View>

              <View className="items-center gap-1.5">
                <Text className="text-[20px] font-jakarta-bold tracking-[-0.3px] text-black dark:text-white text-center">
                  Your Wallet is Empty
                </Text>
                <Text className="text-[14px] font-jakarta text-[#6E6E73] dark:text-[#8E8E93] text-center leading-[20px] max-w-[280px]">
                  Add your bank accounts, credit cards, cash, or digital wallets
                  to track your net balance cleanly.
                </Text>
              </View>

              <Pressable
                onPress={openAddAsset}
                className="flex-row items-center gap-2 px-5 h-11 rounded-full bg-[#007AFF] active:opacity-85 mt-1"
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text className="text-[14px] font-jakarta-bold text-white">
                  Add Your First Asset
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-3.5">
              {/* Section Header */}
              <View className="flex-row items-center justify-between px-0.5">
                <Text className="text-[17px] font-jakarta-bold tracking-[-0.3px] text-black dark:text-white">
                  Your Cards & Assets
                </Text>
                <View className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.04] dark:border-white/[0.08]">
                  <Text
                    style={{ fontVariant: ["tabular-nums"] }}
                    className="text-[12px] font-jakarta-semibold text-[#6E6E73] dark:text-[#8E8E93]"
                  >
                    {assets.length}
                  </Text>
                </View>
              </View>

              {prefs.walletLayout === "stack" ? (
                <CardDeck
                  assets={assets}
                  activeAssetId={resolvedActiveId}
                  onChangeActiveAsset={(id) => setActiveAssetId(id)}
                  balancesHidden={balancesHidden}
                  onPressCardDetails={(asset) => setDetailAsset(asset)}
                  onLongPressCard={(asset) => setActionsAsset(asset)}
                />
              ) : (
                <View className="gap-4">
                  {assets.map((asset) => (
                    <WalletCard
                      key={asset.id}
                      asset={asset}
                      balancesHidden={balancesHidden}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setDetailAsset(asset);
                      }}
                      onLongPress={() => setActionsAsset(asset)}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </TabScreenWrapper>

      {/* ── Sheets & Modals ─────────────────────────────────────────────── */}
      <AddEditCardSheet
        visible={addEditOpen}
        editingAsset={editingAsset}
        defaultHolderName={defaultHolderName}
        onClose={() => {
          setAddEditOpen(false);
          setEditingAsset(null);
        }}
        onSaved={(savedId) => setActiveAssetId(savedId)}
      />

      <CardDetailSheet
        visible={Boolean(detailAsset)}
        asset={detailAsset}
        balancesHidden={balancesHidden}
        onClose={() => setDetailAsset(null)}
        onEdit={(asset) => {
          setDetailAsset(null);
          openEditAsset(asset);
        }}
      />

      <CardActionsSheet
        visible={Boolean(actionsAsset)}
        asset={actionsAsset}
        balancesHidden={balancesHidden}
        canTransfer={canTransfer}
        onClose={() => setActionsAsset(null)}
        onEdit={openEditAsset}
        onTransferFrom={(asset) => openTransfer(asset.id)}
      />

      <TransferMoneySheet
        visible={transferOpen}
        initialFromId={transferFromId}
        onClose={() => {
          setTransferOpen(false);
          setTransferFromId(null);
        }}
      />

      <CurrencyOnboardingModal
        visible={currencyOnboardingOpen}
        onConfirmed={() => setCurrencyOnboardingOpen(false)}
      />
    </GestureHandlerRootView>
  );
}
