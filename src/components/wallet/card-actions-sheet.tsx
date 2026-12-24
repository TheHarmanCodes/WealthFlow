import React, { useState } from "react";
import { Pressable, StyleSheet, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { HapticsController as Haptics } from "@/utils/haptics";
import {
  ArrowLeftRight,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react-native";
import { AnimatedBottomSheet } from "@/components/profile/animated-bottom-sheet";
import { formatMoney, isWholeAmount } from "@/utils/currency";
import {
  useWalletStore,
  type WalletAsset,
} from "@/lib/wallet-store";
import { BrandLogoMark } from "./brand-icons";

export interface CardActionsSheetProps {
  visible: boolean;
  asset: WalletAsset | null;
  balancesHidden?: boolean;
  canTransfer: boolean;
  onClose: () => void;
  onEdit: (asset: WalletAsset) => void;
  onTransferFrom: (asset: WalletAsset) => void;
}

export function CardActionsSheet({
  visible,
  asset,
  balancesHidden = false,
  canTransfer,
  onClose,
  onEdit,
  onTransferFrom,
}: CardActionsSheetProps) {
  const isDark = useColorScheme() === "dark";
  const { assets, setPrimaryAsset, deleteAsset } = useWalletStore();

  const liveAsset = asset
    ? assets.find((a) => a.id === asset.id) ?? asset
    : null;

  return (
    <AnimatedBottomSheet visible={visible && Boolean(liveAsset)} onClose={onClose}>
      {(requestClose) =>
        liveAsset ? (
          <CardActionsContent
            key={liveAsset.id}
            asset={liveAsset}
            balancesHidden={balancesHidden}
            canTransfer={canTransfer}
            isDark={isDark}
            onRequestClose={requestClose}
            onEdit={onEdit}
            onTransferFrom={onTransferFrom}
            onSetPrimary={async () => {
              await setPrimaryAsset(liveAsset.id);
              requestClose();
            }}
            onDelete={async () => {
              await deleteAsset(liveAsset.id);
              requestClose();
            }}
          />
        ) : null
      }
    </AnimatedBottomSheet>
  );
}

interface CardActionsContentProps {
  asset: WalletAsset;
  balancesHidden: boolean;
  canTransfer: boolean;
  isDark: boolean;
  onRequestClose: () => void;
  onEdit: (asset: WalletAsset) => void;
  onTransferFrom: (asset: WalletAsset) => void;
  onSetPrimary: () => Promise<void>;
  onDelete: () => Promise<void>;
}

function CardActionsContent({
  asset,
  balancesHidden,
  canTransfer,
  isDark,
  onRequestClose,
  onEdit,
  onTransferFrom,
  onSetPrimary,
  onDelete,
}: CardActionsContentProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const surfaceBg = isDark ? "#2C2C2E" : "#FFFFFF";
  const borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)";
  const dividerColor = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
  const textPrimary = isDark ? "#FFFFFF" : "#000000";
  const textMuted = isDark ? "#8E8E93" : "#6E6E73";

  const subtitle = asset.cardNumberLast4
    ? `•••• ${asset.cardNumberLast4}`
    : asset.holderName || "Asset";

  return (
    <View className="px-5 pb-4 gap-4">
      {/* Header Summary */}
      <View
        style={{ backgroundColor: surfaceBg, borderColor, borderWidth: 1 }}
        className="flex-row items-center justify-between p-4 rounded-2xl gap-3"
      >
        <View className="flex-row items-center gap-3 flex-1">
          <BrandLogoMark
            brandId={asset.brandId}
            customLogoUri={asset.customLogoUri}
            size={34}
            foreground={isDark ? "light" : "dark"}
          />
          <View className="flex-1">
            <Text
              numberOfLines={1}
              style={{ color: textPrimary }}
              className="text-[16px] font-jakarta-bold"
            >
              {asset.name}
            </Text>
            <Text
              numberOfLines={1}
              style={{ color: textMuted }}
              className="text-[12px] font-jakarta-medium mt-0.5"
            >
              {subtitle}
            </Text>
          </View>
        </View>

        <Text
          style={{ color: textPrimary, fontVariant: ["tabular-nums"] }}
          className="text-[15px] font-jakarta-bold"
        >
          {balancesHidden
            ? "••••••"
            : formatMoney(asset.balance, asset.currency, {
                decimals: isWholeAmount(asset.balance) ? 0 : undefined,
              })}
        </Text>
      </View>

      {/* Action Group */}
      <View
        style={{ backgroundColor: surfaceBg, borderColor, borderWidth: 1 }}
        className="rounded-2xl overflow-hidden"
      >
        {/* Edit Card */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onRequestClose();
            setTimeout(() => onEdit(asset), 220);
          }}
          className="flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-70"
        >
          <View className="w-8 h-8 rounded-full bg-[#007AFF]/12 items-center justify-center">
            <Pencil size={16} color="#007AFF" />
          </View>
          <Text
            style={{ color: textPrimary }}
            className="text-[15px] font-jakarta-semibold flex-1"
          >
            Edit Card
          </Text>
        </Pressable>

        {/* Set as Primary (only if not already primary) */}
        {!asset.isPrimary && (
          <>
            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: dividerColor,
              }}
              className="ml-15"
            />
            <Pressable
              disabled={busy}
              onPress={() => {
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success,
                ).catch(() => {});
                setBusy(true);
                void onSetPrimary().finally(() => setBusy(false));
              }}
              className="flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-70"
            >
              <View className="w-8 h-8 rounded-full bg-[#34C759]/14 items-center justify-center">
                <ShieldCheck size={16} color="#34C759" />
              </View>
              <Text
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-semibold flex-1"
              >
                Set as Primary
              </Text>
            </Pressable>
          </>
        )}

        {/* Transfer Money */}
        {canTransfer && (
          <>
            <View
              style={{
                height: StyleSheet.hairlineWidth,
                backgroundColor: dividerColor,
              }}
              className="ml-15"
            />
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onRequestClose();
                setTimeout(() => onTransferFrom(asset), 220);
              }}
              className="flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-70"
            >
              <View className="w-8 h-8 rounded-full bg-[#007AFF]/12 items-center justify-center">
                <ArrowLeftRight size={16} color="#007AFF" />
              </View>
              <Text
                style={{ color: textPrimary }}
                className="text-[15px] font-jakarta-semibold flex-1"
              >
                Transfer Money
              </Text>
            </Pressable>
          </>
        )}

        <View
          style={{
            height: StyleSheet.hairlineWidth,
            backgroundColor: dividerColor,
          }}
          className="ml-15"
        />

        {/* Delete Card */}
        {!confirmingDelete ? (
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setConfirmingDelete(true);
            }}
            className="flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-70"
          >
            <View className="w-8 h-8 rounded-full bg-[#FF3B30]/12 items-center justify-center">
              <Trash2 size={16} color="#FF3B30" />
            </View>
            <Text className="text-[15px] font-jakarta-semibold text-[#FF3B30] flex-1">
              Delete Card
            </Text>
          </Pressable>
        ) : (
          <View className="p-4 gap-3 bg-[#FF3B30]/10">
            <Text
              style={{ color: textPrimary }}
              className="text-[14px] font-jakarta-semibold"
            >
              Delete {asset.name}?
            </Text>
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => setConfirmingDelete(false)}
                style={{
                  backgroundColor: surfaceBg,
                  borderColor,
                  borderWidth: 1,
                }}
                className="flex-1 h-10 rounded-xl items-center justify-center"
              >
                <Text
                  style={{ color: textPrimary }}
                  className="text-[13px] font-jakarta-semibold"
                >
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => {
                  Haptics.notificationAsync(
                    Haptics.NotificationFeedbackType.Warning,
                  ).catch(() => {});
                  setBusy(true);
                  void onDelete().finally(() => setBusy(false));
                }}
                className="flex-1 h-10 rounded-xl bg-[#FF3B30] items-center justify-center"
              >
                <Text className="text-[13px] font-jakarta-bold text-white">
                  {busy ? "Deleting..." : "Confirm Delete"}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
