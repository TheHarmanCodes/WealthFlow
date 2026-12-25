import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUser } from "@clerk/expo";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  confirmUserInitialCurrency,
  createAssetTransfer,
  createCustomCategory as dbCreateCustomCategory,
  createDefaultProfileSettings,
  createTransaction as dbCreateTransaction,
  createTransactionsBatch as dbCreateTransactionsBatch,
  createWalletAsset,
  deleteCustomCategory as dbDeleteCustomCategory,
  deleteTaxCalculation as dbDeleteTaxCalculation,
  deleteTransaction as dbDeleteTransaction,
  deleteWalletAsset,
  getAssetHistory as dbGetAssetHistory,
  getAssetTransfers,
  getCustomCategories,
  getFinancialYearTaxPrefill as dbGetFinancialYearTaxPrefill,
  getOrInitUserCurrencySettings,
  getTaxCalculations,
  getTransactions,
  getUserProfileSettings,
  getWalletAssets,
  migrateLegacyAsyncStorageWallet,
  resetUserDataAndChangeCurrency,
  saveTaxCalculation as dbSaveTaxCalculation,
  setPrimaryWalletAsset,
  updateCustomCategory as dbUpdateCustomCategory,
  updateTransaction as dbUpdateTransaction,
  updateUserHapticsEnabled as dbUpdateUserHapticsEnabled,
  updateUserPrimaryCurrencyOnly,
  updateWalletAsset,
  upsertUserProfileSettings,
  type AssetHistoryEntry,
  type CreateTaxCalculationInput,
  type CreateTransactionInput,
  type FinancialYearTaxPrefill,
  type TaxCalculationRecord,
  type TransactionRecord,
  type UpdateTransactionInput,
  type UpsertCustomCategoryInput,
  type UserProfileSettings,
} from "@/db/database";
import type { CustomCategoryRecord } from "@/lib/categories";
import { getCurrencySymbol } from "@/utils/currency";
import { usePreferences } from "@/lib/preferences";
import { hapticLight, setHapticsEnabledCache } from "@/utils/haptics";
import {
  copyAttachmentToDocuments,
  deleteLocalAttachmentFiles,
  isManagedDocumentAttachmentUri,
  type TransactionAttachment,
} from "@/lib/transaction-schema";
import {
  type AssetTransfer,
  type NewWalletAssetInput,
  type TransferBetweenAssetsInput,
  type WalletAsset,
} from "@/lib/wallet-constants";

const PRIVACY_KEY_PREFIX = "wealthflow_wallet_privacy_v1";

function getPrivacyKey(userId: string): string {
  return `${PRIVACY_KEY_PREFIX}_${encodeURIComponent(userId)}`;
}

interface FinanceSnapshot {
  userId: string | null;
  assets: WalletAsset[];
  transactions: TransactionRecord[];
  transfers: AssetTransfer[];
  customCategories: CustomCategoryRecord[];
  taxCalculations: TaxCalculationRecord[];
  profileSettings: UserProfileSettings;
  primaryCurrency: string;
  hasConfirmedCurrency: boolean;
  hapticsEnabled: boolean;
  hydrated: boolean;
  loadError: string | null;
  balancesHidden: boolean;
}

const EMPTY_SNAPSHOT: FinanceSnapshot = {
  userId: null,
  assets: [],
  transactions: [],
  transfers: [],
  customCategories: [],
  taxCalculations: [],
  profileSettings: createDefaultProfileSettings(""),
  primaryCurrency: "INR",
  hasConfirmedCurrency: false,
  hapticsEnabled: true,
  hydrated: false,
  loadError: null,
  balancesHidden: false,
};

export interface FinanceStoreValue {
  userId: string | null;
  userLoaded: boolean;
  assets: WalletAsset[];
  transactions: TransactionRecord[];
  transfers: AssetTransfer[];
  customCategories: CustomCategoryRecord[];
  taxCalculations: TaxCalculationRecord[];
  profileSettings: UserProfileSettings;
  hydrated: boolean;
  loadError: string | null;
  balancesHidden: boolean;
  primaryAsset: WalletAsset | null;
  bankTotal: number;
  cashTotal: number;
  walletTotal: number;
  totalLiquidBalance: number;
  totalCreditDue: number;
  hasCreditCards: boolean;
  displayCurrency: string;
  currency: string;
  currencySymbol: string;
  hasConfirmedCurrency: boolean;
  hapticsEnabled: boolean;
  confirmInitialCurrency: (code: string) => Promise<void>;
  setHapticsEnabled: (enabled: boolean) => Promise<{ ok: boolean; error?: string }>;
  resetDataAndChangeCurrency: (newCode: string) => Promise<void>;
  toggleBalancesHidden: () => Promise<void>;
  refresh: () => void;
  retryHydration: () => void;
  addAsset: (input: NewWalletAssetInput) => Promise<WalletAsset>;
  updateAsset: (
    id: string,
    patch: Partial<Omit<WalletAsset, "id" | "userId" | "createdAt">>,
  ) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  setPrimaryAsset: (id: string) => Promise<void>;
  quickCreateCashWallet: (holderName?: string) => Promise<WalletAsset>;
  createTransaction: (
    input: CreateTransactionInput,
  ) => Promise<TransactionRecord>;
  createTransactionsBatch: (
    inputs: CreateTransactionInput[],
  ) => Promise<TransactionRecord[]>;
  updateTransaction: (
    id: string,
    updatedInput: UpdateTransactionInput,
  ) => Promise<TransactionRecord>;
  deleteTransaction: (id: string) => Promise<boolean>;
  transferBetweenAssets: (
    input: TransferBetweenAssetsInput,
  ) => Promise<{ ok: boolean; error?: string }>;
  getAssetHistory: (assetId: string) => AssetHistoryEntry[];
  createCustomCategory: (
    input: UpsertCustomCategoryInput,
  ) => Promise<CustomCategoryRecord>;
  updateCustomCategory: (
    id: string,
    input: UpsertCustomCategoryInput,
  ) => Promise<CustomCategoryRecord>;
  deleteCustomCategory: (id: string) => Promise<boolean>;
  updateProfileSettings: (
    patch: Partial<Omit<UserProfileSettings, "userId" | "updatedAt">>,
  ) => Promise<UserProfileSettings>;
  saveTaxCalculation: (
    input: CreateTaxCalculationInput,
  ) => Promise<TaxCalculationRecord>;
  deleteTaxCalculation: (id: string) => Promise<boolean>;
  getFinancialYearTaxPrefill: (
    fyStart: string,
    fyEnd: string,
  ) => FinancialYearTaxPrefill | null;
}

const FinanceContext = createContext<FinanceStoreValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoaded } = useUser();
  const { prefs, hydrated: prefsHydrated, update: updatePrefs } = usePreferences();
  const activeUserId = user?.id ?? null;

  const [snapshot, setSnapshot] = useState<FinanceSnapshot>(EMPTY_SNAPSHOT);
  const [hydrationNonce, setHydrationNonce] = useState(0);
  const activeUserIdRef = useRef<string | null>(activeUserId);
  const prefsCurrencyRef = useRef<string>(prefs.currencyCode || "INR");

  useEffect(() => {
    activeUserIdRef.current = activeUserId;
  }, [activeUserId]);

  useEffect(() => {
    prefsCurrencyRef.current = prefs.currencyCode || "INR";
  }, [prefs.currencyCode]);

  const reloadFromDb = useCallback((uid: string) => {
    if (activeUserIdRef.current !== uid) {
      return;
    }
    const assets = getWalletAssets(uid);
    const transactions = getTransactions(uid);
    const transfers = getAssetTransfers(uid);
    const customCategories = getCustomCategories(uid);
    const taxCalculations = getTaxCalculations(uid);
    const profileSettings =
      getUserProfileSettings(uid) ?? createDefaultProfileSettings(uid);
    const currencySettings = getOrInitUserCurrencySettings(
      uid,
      prefsCurrencyRef.current,
    );
    setHapticsEnabledCache(currencySettings.hapticsEnabled);
    setSnapshot((prev) => {
      if (activeUserIdRef.current !== uid) {
        return prev;
      }
      return {
        ...prev,
        userId: uid,
        assets,
        transactions,
        transfers,
        customCategories,
        taxCalculations,
        profileSettings,
        primaryCurrency: currencySettings.primaryCurrency,
        hasConfirmedCurrency: currencySettings.currencyConfirmed,
        hapticsEnabled: currencySettings.hapticsEnabled,
        hydrated: true,
        loadError: null,
      };
    });
  }, []);

  const retryHydration = useCallback(() => {
    setSnapshot((prev) => ({
      ...prev,
      hydrated: false,
      loadError: null,
    }));
    setHydrationNonce((n) => n + 1);
  }, []);

  const unsafeMetaRef = useRef<Record<string, unknown>>(
    (user?.unsafeMetadata ?? {}) as Record<string, unknown>,
  );
  useEffect(() => {
    unsafeMetaRef.current = (user?.unsafeMetadata ?? {}) as Record<
      string,
      unknown
    >;
  }, [user?.unsafeMetadata]);

  useEffect(() => {
    let cancelled = false;

    if (!isLoaded || !activeUserId || !prefsHydrated) {
      if (isLoaded && !activeUserId) {
        setHapticsEnabledCache(true);
      }
      return;
    }

    void (async () => {
      try {
        await migrateLegacyAsyncStorageWallet(activeUserId);
        const privacyRaw = await AsyncStorage.getItem(
          getPrivacyKey(activeUserId),
        ).catch(() => null);

        if (cancelled || activeUserIdRef.current !== activeUserId) return;

        const assets = getWalletAssets(activeUserId);
        const transactions = getTransactions(activeUserId);
        const transfers = getAssetTransfers(activeUserId);
        const customCategories = getCustomCategories(activeUserId);
        const taxCalculations = getTaxCalculations(activeUserId);

        let profileSettings = getUserProfileSettings(activeUserId);
        if (!profileSettings) {
          const meta = unsafeMetaRef.current;
          profileSettings = upsertUserProfileSettings(activeUserId, {
            profileVisibility:
              meta.profileVisibility === "shared" ? "shared" : "private",
            bio: typeof meta.bio === "string" ? meta.bio : "",
            location: typeof meta.location === "string" ? meta.location : "",
            monthlyGoal:
              typeof meta.monthlyGoal === "string" ? meta.monthlyGoal : "",
            showEmailHandle:
              typeof meta.showEmailHandle === "boolean"
                ? meta.showEmailHandle
                : true,
            showBioLocation:
              typeof meta.showBioLocation === "boolean"
                ? meta.showBioLocation
                : true,
            showMemberBadge:
              typeof meta.showMemberBadge === "boolean"
                ? meta.showMemberBadge
                : true,
            showActivityInsights:
              typeof meta.showActivityInsights === "boolean"
                ? meta.showActivityInsights
                : true,
            maskBalancesOnLaunch:
              typeof meta.maskBalancesOnLaunch === "boolean"
                ? meta.maskBalancesOnLaunch
                : false,
          });
        }

        const initialHidden =
          profileSettings.maskBalancesOnLaunch || privacyRaw === "1";
        const currencySettings = getOrInitUserCurrencySettings(
          activeUserId,
          prefsCurrencyRef.current,
        );

        setHapticsEnabledCache(currencySettings.hapticsEnabled);
        setSnapshot({
          userId: activeUserId,
          assets,
          transactions,
          transfers,
          customCategories,
          taxCalculations,
          profileSettings,
          primaryCurrency: currencySettings.primaryCurrency,
          hasConfirmedCurrency: currencySettings.currencyConfirmed,
          hapticsEnabled: currencySettings.hapticsEnabled,
          hydrated: true,
          loadError: null,
          balancesHidden: initialHidden,
        });
      } catch (e) {
        console.warn("[FinanceStore] Failed to hydrate SQLite store:", e);
        if (!cancelled && activeUserIdRef.current === activeUserId) {
          const message =
            e instanceof Error && e.message.trim()
              ? e.message
              : "Unable to read local database. Please try again.";
          // Fail closed so an unread opt-out does not vibrate on the recovery screen.
          // Successful retry hydration restores the user's saved haptics preference.
          setHapticsEnabledCache(false);
          setSnapshot({
            ...EMPTY_SNAPSHOT,
            userId: activeUserId,
            profileSettings: createDefaultProfileSettings(activeUserId),
            hydrated: false,
            loadError: message,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, activeUserId, prefsHydrated, hydrationNonce]);

  const requireUserId = useCallback((): string => {
    const uid = activeUserId ?? activeUserIdRef.current;
    if (!uid) {
      throw new Error("No authenticated user loaded.");
    }
    return uid;
  }, [activeUserId]);

  const refresh = useCallback(() => {
    const uid = activeUserId ?? activeUserIdRef.current;
    if (!uid) return;
    reloadFromDb(uid);
  }, [activeUserId, reloadFromDb]);

  const toggleBalancesHidden = useCallback(async () => {
    const uid = activeUserId ?? activeUserIdRef.current;
    if (!uid) return;
    let nextHidden = false;
    setSnapshot((prev) => {
      nextHidden = !prev.balancesHidden;
      return { ...prev, balancesHidden: nextHidden };
    });
    try {
      await AsyncStorage.setItem(getPrivacyKey(uid), nextHidden ? "1" : "0");
    } catch (e) {
      console.warn("[FinanceStore] Failed to persist privacy flag:", e);
    }
  }, [activeUserId]);

  const addAsset = useCallback(
    async (input: NewWalletAssetInput): Promise<WalletAsset> => {
      const uid = requireUserId();
      const created = createWalletAsset(uid, input);
      reloadFromDb(uid);
      return created;
    },
    [requireUserId, reloadFromDb],
  );

  const updateAsset = useCallback(
    async (
      id: string,
      patch: Partial<Omit<WalletAsset, "id" | "userId" | "createdAt">>,
    ): Promise<void> => {
      const uid = requireUserId();
      updateWalletAsset(uid, id, patch);
      reloadFromDb(uid);
    },
    [requireUserId, reloadFromDb],
  );

  const deleteAsset = useCallback(
    async (id: string): Promise<void> => {
      const uid = requireUserId();
      await deleteWalletAsset(uid, id);
      reloadFromDb(uid);
    },
    [requireUserId, reloadFromDb],
  );

  const setPrimaryAsset = useCallback(
    async (id: string): Promise<void> => {
      const uid = requireUserId();
      setPrimaryWalletAsset(uid, id);
      reloadFromDb(uid);
    },
    [requireUserId, reloadFromDb],
  );

  const quickCreateCashWallet = useCallback(
    async (holderName?: string): Promise<WalletAsset> => {
      const uid = requireUserId();
      const currencySettings = getOrInitUserCurrencySettings(
        uid,
        prefsCurrencyRef.current,
      );
      const created = createWalletAsset(uid, {
        name: "Cash",
        type: "cash",
        balance: 0,
        holderName: holderName?.trim() || "Physical Wallet",
        brandId: "cash",
        themeId: "mint",
        isUpiLinked: false,
        isPrimary: true,
        currency: currencySettings.primaryCurrency,
      });
      reloadFromDb(uid);
      return created;
    },
    [requireUserId, reloadFromDb],
  );

async function prepareTransactionOwnedAttachments(
  uid: string,
  attachments?: TransactionAttachment[],
): Promise<{
  attachments: TransactionAttachment[] | undefined;
  newlyCopied: TransactionAttachment[];
}> {
  if (!attachments || attachments.length === 0) {
    return { attachments, newlyCopied: [] };
  }

  const newlyCopied: TransactionAttachment[] = [];
  const nextAttachments: TransactionAttachment[] = [];

  try {
    for (const att of attachments) {
      if (isManagedDocumentAttachmentUri(att.uri)) {
        nextAttachments.push(att);
        continue;
      }

      const uniqueId = `txatt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const copied = await copyAttachmentToDocuments(
        { ...att, id: uniqueId },
        uid,
      );
      if (copied.uri !== att.uri) {
        newlyCopied.push(copied);
      }
      nextAttachments.push(copied);
    }
  } catch (err) {
    if (newlyCopied.length > 0) {
      await deleteLocalAttachmentFiles(newlyCopied);
    }
    throw err;
  }

  return { attachments: nextAttachments, newlyCopied };
}

  const createTransaction = useCallback(
    async (input: CreateTransactionInput): Promise<TransactionRecord> => {
      const uid = requireUserId();
      const { attachments, newlyCopied } =
        await prepareTransactionOwnedAttachments(uid, input.attachments);

      let created: TransactionRecord;
      try {
        created = dbCreateTransaction(uid, {
          ...input,
          attachments,
        });
      } catch (err) {
        if (newlyCopied.length > 0) {
          await deleteLocalAttachmentFiles(newlyCopied);
        }
        throw err;
      }

      try {
        reloadFromDb(uid);
      } catch (refreshErr) {
        console.warn(
          "[FinanceStore] Transaction committed, but UI refresh failed:",
          refreshErr,
        );
      }
      return created;
    },
    [requireUserId, reloadFromDb],
  );

  const createTransactionsBatch = useCallback(
    async (inputs: CreateTransactionInput[]): Promise<TransactionRecord[]> => {
      const uid = requireUserId();
      const allNewlyCopied: TransactionAttachment[] = [];
      const preparedInputs: CreateTransactionInput[] = [];

      try {
        for (const input of inputs) {
          const { attachments, newlyCopied } =
            await prepareTransactionOwnedAttachments(uid, input.attachments);
          allNewlyCopied.push(...newlyCopied);
          preparedInputs.push({
            ...input,
            attachments,
          });
        }
      } catch (err) {
        if (allNewlyCopied.length > 0) {
          await deleteLocalAttachmentFiles(allNewlyCopied);
        }
        throw err;
      }

      let created: TransactionRecord[];
      try {
        created = dbCreateTransactionsBatch(uid, preparedInputs);
      } catch (err) {
        if (allNewlyCopied.length > 0) {
          await deleteLocalAttachmentFiles(allNewlyCopied);
        }
        throw err;
      }

      try {
        reloadFromDb(uid);
      } catch (refreshErr) {
        console.warn(
          "[FinanceStore] Batch committed, but UI refresh failed:",
          refreshErr,
        );
      }
      return created;
    },
    [requireUserId, reloadFromDb],
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      updatedInput: UpdateTransactionInput,
    ): Promise<TransactionRecord> => {
      const uid = requireUserId();
      const { attachments, newlyCopied } =
        await prepareTransactionOwnedAttachments(uid, updatedInput.attachments);

      let updated: TransactionRecord;
      try {
        updated = await dbUpdateTransaction(uid, id, {
          ...updatedInput,
          attachments,
        });
      } catch (err) {
        if (newlyCopied.length > 0) {
          await deleteLocalAttachmentFiles(newlyCopied);
        }
        throw err;
      }

      try {
        reloadFromDb(uid);
      } catch (refreshErr) {
        console.warn(
          "[FinanceStore] Update committed, but UI refresh failed:",
          refreshErr,
        );
      }
      return updated;
    },
    [requireUserId, reloadFromDb],
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = requireUserId();
      const deleted = await dbDeleteTransaction(uid, id);
      try {
        reloadFromDb(uid);
      } catch (refreshErr) {
        console.warn(
          "[FinanceStore] Delete committed, but UI refresh failed:",
          refreshErr,
        );
      }
      return deleted;
    },
    [requireUserId, reloadFromDb],
  );

  const transferBetweenAssets = useCallback(
    async (
      input: TransferBetweenAssetsInput,
    ): Promise<{ ok: boolean; error?: string }> => {
      const uid = requireUserId();
      const result = createAssetTransfer(uid, input);
      if (result.ok) {
        reloadFromDb(uid);
        return { ok: true };
      }
      return { ok: false, error: result.error };
    },
    [requireUserId, reloadFromDb],
  );

  const activeSnapshot =
    activeUserId && snapshot.userId === activeUserId
      ? snapshot
      : EMPTY_SNAPSHOT;

  const getAssetHistory = useCallback(
    (assetId: string): AssetHistoryEntry[] => {
      if (!activeUserId) return [];
      return dbGetAssetHistory(activeUserId, assetId);
    },
    // Re-run consumers when transactions or transfers change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeUserId, activeSnapshot.transactions, activeSnapshot.transfers],
  );

  const createCustomCategory = useCallback(
    async (
      input: UpsertCustomCategoryInput,
    ): Promise<CustomCategoryRecord> => {
      const uid = requireUserId();
      const created = dbCreateCustomCategory(uid, input);
      reloadFromDb(uid);
      return created;
    },
    [requireUserId, reloadFromDb],
  );

  const updateCustomCategory = useCallback(
    async (
      id: string,
      input: UpsertCustomCategoryInput,
    ): Promise<CustomCategoryRecord> => {
      const uid = requireUserId();
      const updated = await dbUpdateCustomCategory(uid, id, input);
      reloadFromDb(uid);
      return updated;
    },
    [requireUserId, reloadFromDb],
  );

  const deleteCustomCategory = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = requireUserId();
      const deleted = await dbDeleteCustomCategory(uid, id);
      reloadFromDb(uid);
      return deleted;
    },
    [requireUserId, reloadFromDb],
  );

  const updateProfileSettings = useCallback(
    async (
      patch: Partial<Omit<UserProfileSettings, "userId" | "updatedAt">>,
    ): Promise<UserProfileSettings> => {
      const uid = requireUserId();
      const updated = upsertUserProfileSettings(uid, patch);
      reloadFromDb(uid);
      return updated;
    },
    [requireUserId, reloadFromDb],
  );

  const setHapticsEnabled = useCallback(
    async (enabled: boolean): Promise<{ ok: boolean; error?: string }> => {
      const uid = activeUserId ?? activeUserIdRef.current;
      const prevEnabled = activeSnapshot.hapticsEnabled;

      setHapticsEnabledCache(enabled);
      setSnapshot((prev) => ({ ...prev, hapticsEnabled: enabled }));

      if (!uid) {
        if (enabled) hapticLight();
        return { ok: true };
      }

      try {
        dbUpdateUserHapticsEnabled(uid, enabled);
        // Play a single confirmation tap ONLY when switching ON; silent when OFF
        if (enabled) hapticLight();
        return { ok: true };
      } catch (e) {
        console.warn("[FinanceStore] Failed to persist haptics setting:", e);
        setHapticsEnabledCache(prevEnabled);
        setSnapshot((prev) =>
          prev.userId === uid ? { ...prev, hapticsEnabled: prevEnabled } : prev,
        );
        return {
          ok: false,
          error: "Could not save vibration preference. Please try again.",
        };
      }
    },
    [activeUserId, activeSnapshot.hapticsEnabled],
  );

  const confirmInitialCurrency = useCallback(
    async (code: string): Promise<void> => {
      const uid = requireUserId();
      const updated = confirmUserInitialCurrency(uid, code);
      await updatePrefs({ currencyCode: updated.primaryCurrency });
      reloadFromDb(uid);
    },
    [requireUserId, reloadFromDb, updatePrefs],
  );

  const resetDataAndChangeCurrency = useCallback(
    async (newCode: string): Promise<void> => {
      const uid = requireUserId();
      const normalized = newCode.trim().toUpperCase() || "INR";
      const existingAssets = getWalletAssets(uid);
      const existingTransactions = getTransactions(uid);
      const updated =
        existingAssets.length === 0 && existingTransactions.length === 0
          ? updateUserPrimaryCurrencyOnly(uid, normalized)
          : await resetUserDataAndChangeCurrency(uid, normalized);
      await updatePrefs({ currencyCode: updated.primaryCurrency });
      reloadFromDb(uid);
    },
    [requireUserId, reloadFromDb, updatePrefs],
  );

  const saveTaxCalculation = useCallback(
    async (input: CreateTaxCalculationInput): Promise<TaxCalculationRecord> => {
      const uid = requireUserId();
      const created = dbSaveTaxCalculation(uid, input);
      reloadFromDb(uid);
      return created;
    },
    [requireUserId, reloadFromDb],
  );

  const deleteTaxCalculation = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = requireUserId();
      const deleted = dbDeleteTaxCalculation(uid, id);
      reloadFromDb(uid);
      return deleted;
    },
    [requireUserId, reloadFromDb],
  );

  const getFinancialYearTaxPrefill = useCallback(
    (fyStart: string, fyEnd: string): FinancialYearTaxPrefill | null => {
      if (!activeUserId) return null;
      return dbGetFinancialYearTaxPrefill(activeUserId, fyStart, fyEnd);
    },
    // Re-evaluate when transactions update
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeUserId, activeSnapshot.transactions],
  );

  const value = useMemo<FinanceStoreValue>(() => {
    const {
      assets,
      transactions,
      transfers,
      customCategories,
      taxCalculations,
      profileSettings,
      primaryCurrency,
      hasConfirmedCurrency,
      hapticsEnabled,
      hydrated,
      loadError,
      balancesHidden,
    } = activeSnapshot;
    const primaryAsset = assets.find((a) => a.isPrimary) ?? assets[0] ?? null;
    const safeLiquidAmount = (v: number) => (Number.isFinite(v) ? v : 0);
    const safePositive = (v: number) =>
      Number.isFinite(v) ? Math.max(0, v) : 0;

    const bankTotal = assets
      .filter((a) => a.type === "bank")
      .reduce((sum, a) => sum + safeLiquidAmount(a.balance), 0);
    const cashTotal = assets
      .filter((a) => a.type === "cash")
      .reduce((sum, a) => sum + safeLiquidAmount(a.balance), 0);
    const walletTotal = assets
      .filter((a) => a.type === "wallet")
      .reduce((sum, a) => sum + safeLiquidAmount(a.balance), 0);
    const totalLiquidBalance =
      Math.round((bankTotal + cashTotal + walletTotal) * 100) / 100;

    const creditCards = assets.filter((a) => a.type === "credit");
    const totalCreditDue = creditCards.reduce(
      (sum, a) => sum + safePositive(a.balance),
      0,
    );
    const displayCurrency = primaryCurrency || prefs.currencyCode || "INR";
    const currencySymbol = getCurrencySymbol(displayCurrency);

    return {
      userId: activeSnapshot.userId,
      userLoaded: isLoaded,
      assets,
      transactions,
      transfers,
      customCategories,
      taxCalculations,
      profileSettings,
      hydrated,
      loadError,
      balancesHidden,
      primaryAsset,
      bankTotal,
      cashTotal,
      walletTotal,
      totalLiquidBalance,
      totalCreditDue,
      hasCreditCards: creditCards.length > 0,
      displayCurrency,
      currency: displayCurrency,
      currencySymbol,
      hasConfirmedCurrency,
      hapticsEnabled,
      confirmInitialCurrency,
      setHapticsEnabled,
      resetDataAndChangeCurrency,
      toggleBalancesHidden,
      refresh,
      retryHydration,
      addAsset,
      updateAsset,
      deleteAsset,
      setPrimaryAsset,
      quickCreateCashWallet,
      createTransaction,
      createTransactionsBatch,
      updateTransaction,
      deleteTransaction,
      transferBetweenAssets,
      getAssetHistory,
      createCustomCategory,
      updateCustomCategory,
      deleteCustomCategory,
      updateProfileSettings,
      saveTaxCalculation,
      deleteTaxCalculation,
      getFinancialYearTaxPrefill,
    };
  }, [
    activeSnapshot,
    isLoaded,
    prefs.currencyCode,
    confirmInitialCurrency,
    setHapticsEnabled,
    resetDataAndChangeCurrency,
    toggleBalancesHidden,
    refresh,
    retryHydration,
    addAsset,
    updateAsset,
    deleteAsset,
    setPrimaryAsset,
    quickCreateCashWallet,
    createTransaction,
    createTransactionsBatch,
    updateTransaction,
    deleteTransaction,
    transferBetweenAssets,
    getAssetHistory,
    createCustomCategory,
    updateCustomCategory,
    deleteCustomCategory,
    updateProfileSettings,
    saveTaxCalculation,
    deleteTaxCalculation,
    getFinancialYearTaxPrefill,
  ]);

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinanceStore(): FinanceStoreValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinanceStore must be used inside FinanceProvider");
  }
  return ctx;
}
