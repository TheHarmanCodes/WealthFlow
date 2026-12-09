import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SQLite from "expo-sqlite";
import {
  getOtherCategoryId,
  type CustomCategoryRecord,
  type PaymentMethodId,
  type TransactionType,
} from "@/lib/categories";
import { deleteCategoryIconFile } from "@/lib/category-schema";
import {
  deleteLocalAttachmentFiles,
  type TransactionAttachment,
} from "@/lib/transaction-schema";
import {
  WALLET_THEMES,
  formatMoney,
  getAvailableBalance,
  normalizeWalletPattern,
  type AssetTransfer,
  type NewWalletAssetInput,
  type TransferBetweenAssetsInput,
  type WalletAsset,
  type WalletAssetType,
  type WalletBrandId,
  type WalletThemeId,
} from "@/lib/wallet-constants";

export interface TransactionRecord {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  title: string;
  categoryId: string;
  assetId: string;
  paymentMethod?: PaymentMethodId;
  occurredAt: string;
  hasExplicitTime: boolean;
  notes?: string;
  tags: string[];
  attachments: TransactionAttachment[];
  appliedDelta?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTransactionInput {
  type: TransactionType;
  amount: number;
  title: string;
  categoryId: string;
  assetId: string;
  paymentMethod?: PaymentMethodId | null;
  occurredAt: string;
  hasExplicitTime: boolean;
  notes?: string;
  tags?: string[];
  attachments?: TransactionAttachment[];
}

export type UpdateTransactionInput = CreateTransactionInput;

export type AssetHistoryEntry =
  | {
      kind: "transaction";
      id: string;
      occurredAt: string;
      sortTimeMs: number;
      transaction: TransactionRecord;
    }
  | {
      kind: "transfer";
      id: string;
      occurredAt: string;
      sortTimeMs: number;
      transfer: AssetTransfer;
    };

interface WalletAssetRow {
  id: string;
  user_id: string;
  name: string;
  type: string;
  balance: number;
  credit_limit: number | null;
  billing_day: number | null;
  holder_name: string | null;
  card_number_last4: string | null;
  expiry: string | null;
  brand_id: string;
  custom_logo_uri: string | null;
  theme_id: string;
  pattern_id: string;
  is_upi_linked: number;
  is_primary: number;
  currency: string;
  created_at: string;
}

interface TransactionRow {
  id: string;
  user_id: string;
  type: string;
  amount: number;
  title: string;
  category_id: string;
  asset_id: string;
  payment_method: string | null;
  occurred_at: string;
  has_explicit_time: number;
  notes: string | null;
  tags_json: string | null;
  attachments_json: string | null;
  applied_delta: number | null;
  created_at: string;
  updated_at: string;
}

interface AssetTransferRow {
  id: string;
  user_id: string;
  from_asset_id: string | null;
  to_asset_id: string | null;
  amount: number;
  note: string | null;
  occurred_at: string;
}

interface CustomCategoryRow {
  id: string;
  user_id: string;
  type: string;
  name: string;
  color: string;
  icon_source: string;
  icon_name: string | null;
  custom_image_uri: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfileSettings {
  userId: string;
  profileVisibility: "private" | "shared";
  bio: string;
  location: string;
  monthlyGoal: string;
  showEmailHandle: boolean;
  showBioLocation: boolean;
  showMemberBadge: boolean;
  showActivityInsights: boolean;
  maskBalancesOnLaunch: boolean;
  updatedAt: string;
}

interface UserProfileSettingsRow {
  user_id: string;
  profile_visibility: string;
  bio: string | null;
  location: string | null;
  monthly_goal: string | null;
  show_email_handle: number;
  show_bio_location: number;
  show_member_badge: number;
  show_activity_insights: number;
  mask_balances_on_launch: number;
  updated_at: string;
}

export interface UpsertCustomCategoryInput {
  type: TransactionType;
  name: string;
  color: string;
  iconSource: "lucide" | "image";
  iconName?: string;
  customImageUri?: string;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;
let schemaInitialized = false;

function assertUserId(userId: string): string {
  const trimmed = userId?.trim();
  if (!trimmed) {
    throw new Error("Cannot access database without an authenticated userId.");
  }
  return trimmed;
}

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes the signed balance delta on `wallet_assets.balance` when applying
 * a transaction.
 *
 * - Liquid accounts (`bank`, `cash`, `wallet`):
 *   `expense` decreases balance (`-amount`), `income` increases balance (`+amount`).
 * - Credit cards (`credit`):
 *   `balance` tracks current unpaid bill, so `expense` increases bill (`+amount`)
 *   and `income` (refund/repayment) decreases bill (`-amount`).
 */
export function getAssetBalanceDelta(
  assetType: WalletAssetType,
  txType: TransactionType,
  amount: number,
): number {
  const cleanAmount = roundMoney(Math.abs(amount));
  if (assetType === "credit") {
    return txType === "expense" ? cleanAmount : -cleanAmount;
  }
  return txType === "expense" ? -cleanAmount : cleanAmount;
}

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync("wealthflow.db");
  }
  if (!schemaInitialized) {
    dbInstance.execSync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS wallet_assets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('bank', 'credit', 'cash', 'wallet')),
        balance REAL NOT NULL DEFAULT 0,
        credit_limit REAL,
        billing_day INTEGER,
        holder_name TEXT,
        card_number_last4 TEXT,
        expiry TEXT,
        brand_id TEXT NOT NULL,
        custom_logo_uri TEXT,
        theme_id TEXT NOT NULL,
        pattern_id TEXT NOT NULL DEFAULT 'none',
        is_upi_linked INTEGER NOT NULL DEFAULT 0,
        is_primary INTEGER NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'INR',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_wallet_assets_user_id
        ON wallet_assets(user_id);

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
        amount REAL NOT NULL,
        title TEXT NOT NULL,
        category_id TEXT NOT NULL,
        asset_id TEXT NOT NULL REFERENCES wallet_assets(id) ON DELETE CASCADE,
        payment_method TEXT CHECK (payment_method IN ('upi', 'card', 'cash', 'netbanking', 'autodebit') OR payment_method IS NULL),
        occurred_at TEXT NOT NULL,
        has_explicit_time INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        tags_json TEXT,
        attachments_json TEXT,
        applied_delta REAL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_user_id
        ON transactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_user_occurred
        ON transactions(user_id, occurred_at DESC);
      CREATE INDEX IF NOT EXISTS idx_transactions_user_category
        ON transactions(user_id, category_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_asset_id
        ON transactions(asset_id);

      CREATE TABLE IF NOT EXISTS asset_transfers (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        from_asset_id TEXT REFERENCES wallet_assets(id) ON DELETE SET NULL,
        to_asset_id TEXT REFERENCES wallet_assets(id) ON DELETE SET NULL,
        amount REAL NOT NULL,
        note TEXT,
        occurred_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_asset_transfers_user_id
        ON asset_transfers(user_id);
      CREATE INDEX IF NOT EXISTS idx_asset_transfers_assets
        ON asset_transfers(from_asset_id, to_asset_id);

      CREATE TABLE IF NOT EXISTS custom_categories (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        icon_source TEXT NOT NULL CHECK (icon_source IN ('lucide', 'image')),
        icon_name TEXT,
        custom_image_uri TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_custom_categories_user_id
        ON custom_categories(user_id);

      CREATE TABLE IF NOT EXISTS user_profile_settings (
        user_id TEXT PRIMARY KEY,
        profile_visibility TEXT NOT NULL DEFAULT 'private' CHECK (profile_visibility IN ('private', 'shared')),
        bio TEXT,
        location TEXT,
        monthly_goal TEXT,
        show_email_handle INTEGER NOT NULL DEFAULT 1,
        show_bio_location INTEGER NOT NULL DEFAULT 1,
        show_member_badge INTEGER NOT NULL DEFAULT 1,
        show_activity_insights INTEGER NOT NULL DEFAULT 1,
        mask_balances_on_launch INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
    `);

    const txColumns = dbInstance.getAllSync<{ name: string }>(
      `PRAGMA table_info(transactions)`,
    );
    if (!txColumns.some((col) => col.name === "applied_delta")) {
      dbInstance.execSync(
        `ALTER TABLE transactions ADD COLUMN applied_delta REAL;`,
      );
    }

    const transferSchema = dbInstance.getFirstSync<{ sql: string | null }>(
      `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'asset_transfers'`,
    );
    if (transferSchema?.sql?.toUpperCase().includes("ON DELETE CASCADE")) {
      dbInstance.execSync(`PRAGMA foreign_keys = OFF;`);
      try {
        dbInstance.withTransactionSync(() => {
          dbInstance!.execSync(`
            CREATE TABLE asset_transfers_new (
              id TEXT PRIMARY KEY,
              user_id TEXT NOT NULL,
              from_asset_id TEXT REFERENCES wallet_assets(id) ON DELETE SET NULL,
              to_asset_id TEXT REFERENCES wallet_assets(id) ON DELETE SET NULL,
              amount REAL NOT NULL,
              note TEXT,
              occurred_at TEXT NOT NULL
            );
            INSERT INTO asset_transfers_new (
              id, user_id, from_asset_id, to_asset_id, amount, note, occurred_at
            )
            SELECT id, user_id, from_asset_id, to_asset_id, amount, note, occurred_at
            FROM asset_transfers;
            DROP TABLE asset_transfers;
            ALTER TABLE asset_transfers_new RENAME TO asset_transfers;
            CREATE INDEX IF NOT EXISTS idx_asset_transfers_user_id
              ON asset_transfers(user_id);
            CREATE INDEX IF NOT EXISTS idx_asset_transfers_assets
              ON asset_transfers(from_asset_id, to_asset_id);
          `);
        });
      } finally {
        dbInstance.execSync(`PRAGMA foreign_keys = ON;`);
      }
    }

    schemaInitialized = true;
  }
  return dbInstance;
}

function mapAssetRow(row: WalletAssetRow): WalletAsset {
  const safeType: WalletAssetType =
    row.type === "credit" ||
    row.type === "cash" ||
    row.type === "wallet" ||
    row.type === "bank"
      ? row.type
      : "bank";

  const safeTheme: WalletThemeId =
    row.theme_id in WALLET_THEMES
      ? (row.theme_id as WalletThemeId)
      : "midnight";

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    type: safeType,
    balance: Number.isFinite(row.balance) ? row.balance : 0,
    creditLimit: row.credit_limit ?? undefined,
    billingDay: row.billing_day ?? undefined,
    holderName: row.holder_name ?? "Account Holder",
    cardNumberLast4: row.card_number_last4 ?? undefined,
    expiry: row.expiry ?? undefined,
    brandId: (row.brand_id || "wallet") as WalletBrandId,
    customLogoUri: row.custom_logo_uri ?? undefined,
    themeId: safeTheme,
    patternId: normalizeWalletPattern(row.pattern_id),
    isUpiLinked: row.is_upi_linked === 1,
    isPrimary: row.is_primary === 1,
    currency: row.currency || "INR",
    createdAt: row.created_at,
  };
}

function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function mapTransactionRow(row: TransactionRow): TransactionRecord {
  const safeType: TransactionType = row.type === "income" ? "income" : "expense";
  const safePaymentMethod =
    row.payment_method === "upi" ||
    row.payment_method === "card" ||
    row.payment_method === "cash" ||
    row.payment_method === "netbanking" ||
    row.payment_method === "autodebit"
      ? row.payment_method
      : undefined;

  return {
    id: row.id,
    userId: row.user_id,
    type: safeType,
    amount: Number.isFinite(row.amount) ? row.amount : 0,
    title: row.title,
    categoryId: row.category_id,
    assetId: row.asset_id,
    paymentMethod: safePaymentMethod,
    occurredAt: row.occurred_at,
    hasExplicitTime: row.has_explicit_time === 1,
    notes: row.notes ?? undefined,
    tags: parseJsonArray<string>(row.tags_json),
    attachments: parseJsonArray<TransactionAttachment>(row.attachments_json),
    appliedDelta:
      row.applied_delta !== null && Number.isFinite(row.applied_delta)
        ? row.applied_delta
        : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTransferRow(row: AssetTransferRow): AssetTransfer {
  return {
    id: row.id,
    userId: row.user_id,
    fromAssetId: row.from_asset_id,
    toAssetId: row.to_asset_id,
    amount: Number.isFinite(row.amount) ? row.amount : 0,
    note: row.note ?? undefined,
    occurredAt: row.occurred_at,
  };
}

function mapCustomCategoryRow(row: CustomCategoryRow): CustomCategoryRecord {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type === "income" ? "income" : "expense",
    name: row.name,
    color: row.color,
    iconSource: row.icon_source === "image" ? "image" : "lucide",
    iconName: row.icon_name ?? undefined,
    customImageUri: row.custom_image_uri ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createDefaultProfileSettings(
  userId: string,
): UserProfileSettings {
  return {
    userId,
    profileVisibility: "private",
    bio: "",
    location: "",
    monthlyGoal: "",
    showEmailHandle: true,
    showBioLocation: true,
    showMemberBadge: true,
    showActivityInsights: true,
    maskBalancesOnLaunch: false,
    updatedAt: new Date().toISOString(),
  };
}

function mapProfileSettingsRow(
  row: UserProfileSettingsRow,
): UserProfileSettings {
  return {
    userId: row.user_id,
    profileVisibility:
      row.profile_visibility === "shared" ? "shared" : "private",
    bio: row.bio ?? "",
    location: row.location ?? "",
    monthlyGoal: row.monthly_goal ?? "",
    showEmailHandle: row.show_email_handle === 1,
    showBioLocation: row.show_bio_location === 1,
    showMemberBadge: row.show_member_badge === 1,
    showActivityInsights: row.show_activity_insights === 1,
    maskBalancesOnLaunch: row.mask_balances_on_launch === 1,
    updatedAt: row.updated_at,
  };
}

function sanitizeLast4(value?: string | null): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "").slice(-4);
  return digits.length > 0 ? digits : null;
}

// ── Wallet Assets Queries & Mutations ─────────────────────────────────────────

export function getWalletAssets(userId: string): WalletAsset[] {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<WalletAssetRow>(
    `SELECT * FROM wallet_assets
     WHERE user_id = ?
     ORDER BY is_primary DESC, created_at DESC`,
    [uid],
  );
  return rows.map(mapAssetRow);
}

export function createWalletAsset(
  userId: string,
  input: NewWalletAssetInput,
): WalletAsset {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const id = createId("asset");
  const createdAt = new Date().toISOString();
  const patternId = normalizeWalletPattern(input.patternId);
  const cleanLast4 = sanitizeLast4(input.cardNumberLast4);
  const cleanBalance = roundMoney(
    Number.isFinite(input.balance) ? input.balance : 0,
  );
  const cleanLimit =
    input.type === "credit" &&
    typeof input.creditLimit === "number" &&
    Number.isFinite(input.creditLimit)
      ? roundMoney(input.creditLimit)
      : null;

  db.withTransactionSync(() => {
    const existingCountRow = db.getFirstSync<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM wallet_assets WHERE user_id = ?`,
      [uid],
    );
    const shouldBePrimary =
      Boolean(input.isPrimary) || (existingCountRow?.cnt ?? 0) === 0;

    if (shouldBePrimary) {
      db.runSync(`UPDATE wallet_assets SET is_primary = 0 WHERE user_id = ?`, [
        uid,
      ]);
    }

    db.runSync(
      `INSERT INTO wallet_assets (
        id, user_id, name, type, balance, credit_limit, billing_day,
        holder_name, card_number_last4, expiry, brand_id, custom_logo_uri,
        theme_id, pattern_id, is_upi_linked, is_primary, currency, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        uid,
        input.name.trim(),
        input.type,
        cleanBalance,
        cleanLimit,
        input.type === "credit" ? (input.billingDay ?? null) : null,
        input.holderName?.trim() || "Account Holder",
        cleanLast4,
        input.expiry?.trim() || null,
        input.brandId,
        input.customLogoUri ?? null,
        input.themeId,
        patternId,
        input.isUpiLinked ? 1 : 0,
        shouldBePrimary ? 1 : 0,
        input.currency || "INR",
        createdAt,
      ],
    );
  });

  const row = db.getFirstSync<WalletAssetRow>(
    `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
    [id, uid],
  );
  if (!row) {
    throw new Error("Failed to read created wallet asset.");
  }
  return mapAssetRow(row);
}

export function updateWalletAsset(
  userId: string,
  id: string,
  patch: Partial<Omit<WalletAsset, "id" | "userId" | "createdAt">>,
): void {
  const uid = assertUserId(userId);
  const db = getDatabase();

  db.withTransactionSync(() => {
    const existingRow = db.getFirstSync<WalletAssetRow>(
      `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
    if (!existingRow) return;
    const current = mapAssetRow(existingRow);

    const nextType = patch.type ?? current.type;
    const isCurrentCredit = current.type === "credit";
    const isNextCredit = nextType === "credit";
    if (isCurrentCredit !== isNextCredit) {
      const legacyRows = db.getAllSync<TransactionRow>(
        `SELECT * FROM transactions WHERE user_id = ? AND asset_id = ? AND applied_delta IS NULL`,
        [uid, id],
      );
      for (const row of legacyRows) {
        const tx = mapTransactionRow(row);
        const delta = getAssetBalanceDelta(current.type, tx.type, tx.amount);
        db.runSync(
          `UPDATE transactions SET applied_delta = ? WHERE id = ? AND user_id = ?`,
          [delta, tx.id, uid],
        );
      }
    }
    const nextIsPrimary =
      patch.isPrimary !== undefined ? patch.isPrimary : current.isPrimary;

    if (patch.isPrimary === true) {
      db.runSync(`UPDATE wallet_assets SET is_primary = 0 WHERE user_id = ?`, [
        uid,
      ]);
    }

    const nextBalance =
      patch.balance !== undefined && Number.isFinite(patch.balance)
        ? roundMoney(patch.balance)
        : current.balance;

    const nextLimit =
      nextType === "credit"
        ? patch.creditLimit !== undefined
          ? roundMoney(patch.creditLimit)
          : (current.creditLimit ?? null)
        : null;

    const nextBillingDay =
      nextType === "credit"
        ? patch.billingDay !== undefined
          ? patch.billingDay
          : (current.billingDay ?? null)
        : null;

    const nextLast4 =
      patch.cardNumberLast4 !== undefined
        ? sanitizeLast4(patch.cardNumberLast4)
        : (current.cardNumberLast4 ?? null);

    db.runSync(
      `UPDATE wallet_assets SET
        name = ?,
        type = ?,
        balance = ?,
        credit_limit = ?,
        billing_day = ?,
        holder_name = ?,
        card_number_last4 = ?,
        expiry = ?,
        brand_id = ?,
        custom_logo_uri = ?,
        theme_id = ?,
        pattern_id = ?,
        is_upi_linked = ?,
        is_primary = ?,
        currency = ?
      WHERE id = ? AND user_id = ?`,
      [
        (patch.name ?? current.name).trim(),
        nextType,
        nextBalance,
        nextLimit,
        nextBillingDay,
        (patch.holderName ?? current.holderName).trim() || "Account Holder",
        nextLast4,
        patch.expiry !== undefined
          ? patch.expiry?.trim() || null
          : (current.expiry ?? null),
        patch.brandId ?? current.brandId,
        patch.customLogoUri !== undefined
          ? patch.customLogoUri ?? null
          : (current.customLogoUri ?? null),
        patch.themeId ?? current.themeId,
        normalizeWalletPattern(patch.patternId ?? current.patternId),
        (patch.isUpiLinked ?? current.isUpiLinked) ? 1 : 0,
        nextIsPrimary ? 1 : 0,
        patch.currency ?? current.currency,
        id,
        uid,
      ],
    );

    // Ensure at least one asset remains primary if user unset it
    const primaryCheck = db.getFirstSync<{ id: string }>(
      `SELECT id FROM wallet_assets WHERE user_id = ? AND is_primary = 1 LIMIT 1`,
      [uid],
    );
    if (!primaryCheck) {
      const firstRemaining = db.getFirstSync<{ id: string }>(
        `SELECT id FROM wallet_assets WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
        [uid],
      );
      if (firstRemaining) {
        db.runSync(
          `UPDATE wallet_assets SET is_primary = 1 WHERE id = ? AND user_id = ?`,
          [firstRemaining.id, uid],
        );
      }
    }
  });
}

export function setPrimaryWalletAsset(userId: string, id: string): void {
  const uid = assertUserId(userId);
  const db = getDatabase();

  db.withTransactionSync(() => {
    const exists = db.getFirstSync<{ id: string }>(
      `SELECT id FROM wallet_assets WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
    if (!exists) return;

    db.runSync(`UPDATE wallet_assets SET is_primary = 0 WHERE user_id = ?`, [
      uid,
    ]);
    db.runSync(
      `UPDATE wallet_assets SET is_primary = 1 WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
  });
}

export async function deleteWalletAsset(
  userId: string,
  id: string,
): Promise<void> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const attachmentsToDelete: TransactionAttachment[] = [];

  db.withTransactionSync(() => {
    const txRows = db.getAllSync<{ attachments_json: string | null }>(
      `SELECT attachments_json FROM transactions WHERE user_id = ? AND asset_id = ?`,
      [uid, id],
    );
    for (const row of txRows) {
      attachmentsToDelete.push(
        ...parseJsonArray<TransactionAttachment>(row.attachments_json),
      );
    }

    db.runSync(
      `DELETE FROM asset_transfers
       WHERE user_id = ?
         AND (
           (from_asset_id = ? AND (to_asset_id IS NULL OR to_asset_id = ?))
           OR
           (to_asset_id = ? AND (from_asset_id IS NULL OR from_asset_id = ?))
         )`,
      [uid, id, id, id, id],
    );
    db.runSync(
      `DELETE FROM transactions WHERE user_id = ? AND asset_id = ?`,
      [uid, id],
    );
    db.runSync(
      `DELETE FROM wallet_assets WHERE id = ? AND user_id = ?`,
      [id, uid],
    );

    const primaryCheck = db.getFirstSync<{ id: string }>(
      `SELECT id FROM wallet_assets WHERE user_id = ? AND is_primary = 1 LIMIT 1`,
      [uid],
    );
    if (!primaryCheck) {
      const nextAsset = db.getFirstSync<{ id: string }>(
        `SELECT id FROM wallet_assets WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
        [uid],
      );
      if (nextAsset) {
        db.runSync(
          `UPDATE wallet_assets SET is_primary = 1 WHERE id = ? AND user_id = ?`,
          [nextAsset.id, uid],
        );
      }
    }
  });

  if (attachmentsToDelete.length > 0) {
    await deleteLocalAttachmentFiles(attachmentsToDelete);
  }
}

// ── Transactions Atomic CRUD ──────────────────────────────────────────────────

export function getTransactions(userId: string): TransactionRecord[] {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE user_id = ?
     ORDER BY occurred_at DESC, created_at DESC`,
    [uid],
  );
  return rows.map(mapTransactionRow);
}

export function getAssetTransfers(userId: string): AssetTransfer[] {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<AssetTransferRow>(
    `SELECT * FROM asset_transfers
     WHERE user_id = ?
     ORDER BY occurred_at DESC`,
    [uid],
  );
  return rows.map(mapTransferRow);
}

export function createTransaction(
  userId: string,
  input: CreateTransactionInput,
): TransactionRecord {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const cleanAmount = roundMoney(input.amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error("Transaction amount must be greater than 0.");
  }

  const id = createId("tx");
  const now = new Date().toISOString();
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const attachments = input.attachments ?? [];

  db.withTransactionSync(() => {
    const assetRow = db.getFirstSync<WalletAssetRow>(
      `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
      [input.assetId, uid],
    );
    if (!assetRow) {
      throw new Error("Selected wallet account could not be found.");
    }
    const asset = mapAssetRow(assetRow);
    const delta = getAssetBalanceDelta(asset.type, input.type, cleanAmount);
    const nextBalance = roundMoney(asset.balance + delta);

    db.runSync(
      `INSERT INTO transactions (
        id, user_id, type, amount, title, category_id, asset_id,
        payment_method, occurred_at, has_explicit_time, notes,
        tags_json, attachments_json, applied_delta, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        uid,
        input.type,
        cleanAmount,
        input.title.trim(),
        input.categoryId,
        input.assetId,
        input.paymentMethod ?? null,
        input.occurredAt,
        input.hasExplicitTime ? 1 : 0,
        input.notes?.trim() || null,
        tags.length > 0 ? JSON.stringify(tags) : null,
        attachments.length > 0 ? JSON.stringify(attachments) : null,
        delta,
        now,
        now,
      ],
    );

    db.runSync(
      `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
      [nextBalance, asset.id, uid],
    );
  });

  const inserted = db.getFirstSync<TransactionRow>(
    `SELECT * FROM transactions WHERE id = ? AND user_id = ?`,
    [id, uid],
  );
  if (!inserted) {
    throw new Error("Failed to load newly created transaction.");
  }
  return mapTransactionRow(inserted);
}

export async function updateTransaction(
  userId: string,
  id: string,
  updatedInput: UpdateTransactionInput,
): Promise<TransactionRecord> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const cleanAmount = roundMoney(updatedInput.amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error("Transaction amount must be greater than 0.");
  }

  const now = new Date().toISOString();
  const tags = (updatedInput.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const nextAttachments = updatedInput.attachments ?? [];
  let removedAttachments: TransactionAttachment[] = [];

  db.withTransactionSync(() => {
    const existingRow = db.getFirstSync<TransactionRow>(
      `SELECT * FROM transactions WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
    if (!existingRow) {
      throw new Error("Transaction not found.");
    }
    const existing = mapTransactionRow(existingRow);
    const isFinancialCoreUnchanged =
      existing.assetId === updatedInput.assetId &&
      existing.type === updatedInput.type &&
      roundMoney(existing.amount) === cleanAmount;

    let nextAppliedDelta: number | null = existing.appliedDelta ?? null;

    if (!isFinancialCoreUnchanged) {
      const oldAssetRow = db.getFirstSync<WalletAssetRow>(
        `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
        [existing.assetId, uid],
      );
      if (oldAssetRow) {
        const oldAsset = mapAssetRow(oldAssetRow);
        const oldDelta =
          existing.appliedDelta ??
          getAssetBalanceDelta(oldAsset.type, existing.type, existing.amount);
        const revertedBalance = roundMoney(oldAsset.balance - oldDelta);
        db.runSync(
          `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
          [revertedBalance, oldAsset.id, uid],
        );
      }

      const newAssetRow = db.getFirstSync<WalletAssetRow>(
        `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
        [updatedInput.assetId, uid],
      );
      if (!newAssetRow) {
        throw new Error("Selected wallet account could not be found.");
      }
      const newAsset = mapAssetRow(newAssetRow);
      const newDelta = getAssetBalanceDelta(
        newAsset.type,
        updatedInput.type,
        cleanAmount,
      );
      const nextNewBalance = roundMoney(newAsset.balance + newDelta);

      db.runSync(
        `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
        [nextNewBalance, newAsset.id, uid],
      );
      nextAppliedDelta = newDelta;
    }

    db.runSync(
      `UPDATE transactions SET
        type = ?,
        amount = ?,
        title = ?,
        category_id = ?,
        asset_id = ?,
        payment_method = ?,
        occurred_at = ?,
        has_explicit_time = ?,
        notes = ?,
        tags_json = ?,
        attachments_json = ?,
        applied_delta = ?,
        updated_at = ?
      WHERE id = ? AND user_id = ?`,
      [
        updatedInput.type,
        cleanAmount,
        updatedInput.title.trim(),
        updatedInput.categoryId,
        updatedInput.assetId,
        updatedInput.paymentMethod ?? null,
        updatedInput.occurredAt,
        updatedInput.hasExplicitTime ? 1 : 0,
        updatedInput.notes?.trim() || null,
        tags.length > 0 ? JSON.stringify(tags) : null,
        nextAttachments.length > 0 ? JSON.stringify(nextAttachments) : null,
        nextAppliedDelta,
        now,
        id,
        uid,
      ],
    );

    const nextUriSet = new Set(nextAttachments.map((a) => a.uri));
    removedAttachments = existing.attachments.filter(
      (a) => !nextUriSet.has(a.uri),
    );
  });

  if (removedAttachments.length > 0) {
    await deleteLocalAttachmentFiles(removedAttachments);
  }

  const updatedRow = db.getFirstSync<TransactionRow>(
    `SELECT * FROM transactions WHERE id = ? AND user_id = ?`,
    [id, uid],
  );
  if (!updatedRow) {
    throw new Error("Failed to load updated transaction.");
  }
  return mapTransactionRow(updatedRow);
}

export async function deleteTransaction(
  userId: string,
  id: string,
): Promise<boolean> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  let attachmentsToDelete: TransactionAttachment[] = [];
  let deleted = false;

  db.withTransactionSync(() => {
    const existingRow = db.getFirstSync<TransactionRow>(
      `SELECT * FROM transactions WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
    if (!existingRow) return;
    const existing = mapTransactionRow(existingRow);

    const assetRow = db.getFirstSync<WalletAssetRow>(
      `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
      [existing.assetId, uid],
    );
    if (assetRow) {
      const asset = mapAssetRow(assetRow);
      const originalDelta =
        existing.appliedDelta ??
        getAssetBalanceDelta(asset.type, existing.type, existing.amount);
      const restoredBalance = roundMoney(asset.balance - originalDelta);
      db.runSync(
        `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
        [restoredBalance, asset.id, uid],
      );
    }

    db.runSync(`DELETE FROM transactions WHERE id = ? AND user_id = ?`, [
      id,
      uid,
    ]);
    attachmentsToDelete = existing.attachments;
    deleted = true;
  });

  if (attachmentsToDelete.length > 0) {
    await deleteLocalAttachmentFiles(attachmentsToDelete);
  }

  return deleted;
}

// ── Transfers & Card History Query ────────────────────────────────────────────

export function createAssetTransfer(
  userId: string,
  input: TransferBetweenAssetsInput,
): { ok: true; transfer: AssetTransfer } | { ok: false; error: string } {
  const uid = assertUserId(userId);
  const db = getDatabase();

  if (input.fromId === input.toId) {
    return {
      ok: false,
      error: "Source and destination cards must be different.",
    };
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return {
      ok: false,
      error: "Enter a valid transfer amount greater than 0.",
    };
  }

  const roundedAmount = roundMoney(input.amount);
  const transferId = createId("xfer");
  const occurredAt = input.date ?? new Date().toISOString();

  try {
    db.withTransactionSync(() => {
      const fromRow = db.getFirstSync<WalletAssetRow>(
        `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
        [input.fromId, uid],
      );
      const toRow = db.getFirstSync<WalletAssetRow>(
        `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
        [input.toId, uid],
      );
      if (!fromRow || !toRow) {
        throw new Error("Selected asset could not be found.");
      }

      const fromAsset = mapAssetRow(fromRow);
      const toAsset = mapAssetRow(toRow);

      if (fromAsset.currency !== toAsset.currency) {
        throw new Error(
          `Transfers between different currencies (${fromAsset.currency} → ${toAsset.currency}) are not supported.`,
        );
      }

      const available = getAvailableBalance(fromAsset);
      if (roundedAmount > available) {
        throw new Error(
          `Insufficient available balance (${formatMoney(available, fromAsset.currency)}).`,
        );
      }
      if (
        toAsset.type === "credit" &&
        roundedAmount > Math.max(0, toAsset.balance)
      ) {
        throw new Error(
          `Amount exceeds the current bill (${formatMoney(Math.max(0, toAsset.balance), toAsset.currency)}).`,
        );
      }

      const nextFromBalance =
        fromAsset.type === "credit"
          ? roundMoney(fromAsset.balance + roundedAmount)
          : roundMoney(Math.max(0, fromAsset.balance - roundedAmount));

      const nextToBalance =
        toAsset.type === "credit"
          ? roundMoney(Math.max(0, toAsset.balance - roundedAmount))
          : roundMoney(toAsset.balance + roundedAmount);

      db.runSync(
        `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
        [nextFromBalance, fromAsset.id, uid],
      );
      db.runSync(
        `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
        [nextToBalance, toAsset.id, uid],
      );
      db.runSync(
        `INSERT INTO asset_transfers (
          id, user_id, from_asset_id, to_asset_id, amount, note, occurred_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          transferId,
          uid,
          fromAsset.id,
          toAsset.id,
          roundedAmount,
          input.note?.trim() || null,
          occurredAt,
        ],
      );
    });
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error ? e.message : "Transfer could not be completed.",
    };
  }

  return {
    ok: true,
    transfer: {
      id: transferId,
      userId: uid,
      fromAssetId: input.fromId,
      toAssetId: input.toId,
      amount: roundedAmount,
      note: input.note?.trim() || undefined,
      occurredAt,
    },
  };
}

/**
 * Queries all `transactions` and `asset_transfers` involving `assetId` for `userId`,
 * sorted newest-first.
 */
export function getAssetHistory(
  userId: string,
  assetId: string,
): AssetHistoryEntry[] {
  const uid = assertUserId(userId);
  const db = getDatabase();

  const txRows = db.getAllSync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE user_id = ? AND asset_id = ?
     ORDER BY occurred_at DESC, created_at DESC`,
    [uid, assetId],
  );

  const transferRows = db.getAllSync<AssetTransferRow>(
    `SELECT * FROM asset_transfers
     WHERE user_id = ? AND (from_asset_id = ? OR to_asset_id = ?)
     ORDER BY occurred_at DESC`,
    [uid, assetId, assetId],
  );

  const entries: AssetHistoryEntry[] = [
    ...txRows.map((row) => {
      const tx = mapTransactionRow(row);
      const ms = new Date(tx.occurredAt).getTime();
      return {
        kind: "transaction" as const,
        id: tx.id,
        occurredAt: tx.occurredAt,
        sortTimeMs: Number.isFinite(ms) ? ms : 0,
        transaction: tx,
      };
    }),
    ...transferRows.map((row) => {
      const transfer = mapTransferRow(row);
      const ms = new Date(transfer.occurredAt).getTime();
      return {
        kind: "transfer" as const,
        id: transfer.id,
        occurredAt: transfer.occurredAt,
        sortTimeMs: Number.isFinite(ms) ? ms : 0,
        transfer,
      };
    }),
  ];

  entries.sort((a, b) => b.sortTimeMs - a.sortTimeMs);
  return entries;
}

// ── Custom Categories Queries & Mutations ─────────────────────────────────────

export function getCustomCategories(userId: string): CustomCategoryRecord[] {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<CustomCategoryRow>(
    `SELECT * FROM custom_categories
     WHERE user_id = ?
     ORDER BY created_at ASC`,
    [uid],
  );
  return rows.map(mapCustomCategoryRow);
}

export function createCustomCategory(
  userId: string,
  input: UpsertCustomCategoryInput,
): CustomCategoryRecord {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const id = createId("cat");
  const now = new Date().toISOString();

  db.runSync(
    `INSERT INTO custom_categories (
      id, user_id, type, name, color, icon_source, icon_name, custom_image_uri, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      uid,
      input.type,
      input.name.trim(),
      input.color,
      input.iconSource,
      input.iconSource === "lucide" ? (input.iconName ?? "Tag") : null,
      input.iconSource === "image" ? (input.customImageUri ?? null) : null,
      now,
      now,
    ],
  );

  const inserted = db.getFirstSync<CustomCategoryRow>(
    `SELECT * FROM custom_categories WHERE id = ? AND user_id = ?`,
    [id, uid],
  );
  if (!inserted) {
    throw new Error("Failed to load created custom category.");
  }
  return mapCustomCategoryRow(inserted);
}

export async function updateCustomCategory(
  userId: string,
  id: string,
  input: UpsertCustomCategoryInput,
): Promise<CustomCategoryRecord> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const now = new Date().toISOString();
  const nextImageUri =
    input.iconSource === "image" ? (input.customImageUri ?? null) : null;

  let oldImageToDelete: string | null = null;
  let updatedRow: CustomCategoryRow | null = null;

  db.withTransactionSync(() => {
    const existing = db.getFirstSync<CustomCategoryRow>(
      `SELECT * FROM custom_categories WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
    if (!existing) {
      throw new Error("Custom category not found.");
    }

    if (existing.type !== input.type) {
      const prevType: TransactionType =
        existing.type === "income" ? "income" : "expense";
      const altType: TransactionType =
        prevType === "income" ? "expense" : "income";
      db.runSync(
        `UPDATE transactions SET category_id = ?, updated_at = ?
         WHERE user_id = ? AND category_id = ? AND type = ?`,
        [getOtherCategoryId(prevType), now, uid, id, prevType],
      );
      db.runSync(
        `UPDATE transactions SET category_id = ?, updated_at = ?
         WHERE user_id = ? AND category_id = ? AND type = ?`,
        [getOtherCategoryId(altType), now, uid, id, altType],
      );
    }

    db.runSync(
      `UPDATE custom_categories SET
        type = ?,
        name = ?,
        color = ?,
        icon_source = ?,
        icon_name = ?,
        custom_image_uri = ?,
        updated_at = ?
      WHERE id = ? AND user_id = ?`,
      [
        input.type,
        input.name.trim(),
        input.color,
        input.iconSource,
        input.iconSource === "lucide" ? (input.iconName ?? "Tag") : null,
        nextImageUri,
        now,
        id,
        uid,
      ],
    );

    if (
      existing.custom_image_uri &&
      existing.custom_image_uri !== nextImageUri
    ) {
      oldImageToDelete = existing.custom_image_uri;
    }

    updatedRow = db.getFirstSync<CustomCategoryRow>(
      `SELECT * FROM custom_categories WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
  });

  if (oldImageToDelete) {
    await deleteCategoryIconFile(oldImageToDelete);
  }

  if (!updatedRow) {
    throw new Error("Failed to load updated custom category.");
  }
  return mapCustomCategoryRow(updatedRow);
}

export async function deleteCustomCategory(
  userId: string,
  id: string,
): Promise<boolean> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const now = new Date().toISOString();
  let imageUriToDelete: string | null = null;
  let deleted = false;

  db.withTransactionSync(() => {
    const existing = db.getFirstSync<CustomCategoryRow>(
      `SELECT * FROM custom_categories WHERE id = ? AND user_id = ?`,
      [id, uid],
    );
    if (!existing) return;

    const fallbackCategoryId = getOtherCategoryId(
      existing.type === "income" ? "income" : "expense",
    );

    db.runSync(
      `UPDATE transactions
       SET category_id = ?, updated_at = ?
       WHERE user_id = ? AND category_id = ?`,
      [fallbackCategoryId, now, uid, id],
    );

    db.runSync(
      `DELETE FROM custom_categories WHERE id = ? AND user_id = ?`,
      [id, uid],
    );

    imageUriToDelete = existing.custom_image_uri;
    deleted = true;
  });

  if (imageUriToDelete) {
    await deleteCategoryIconFile(imageUriToDelete);
  }

  return deleted;
}

// ── User Profile Settings Queries & Mutations ─────────────────────────────────

export function getUserProfileSettings(
  userId: string,
): UserProfileSettings | null {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const row = db.getFirstSync<UserProfileSettingsRow>(
    `SELECT * FROM user_profile_settings WHERE user_id = ?`,
    [uid],
  );
  return row ? mapProfileSettingsRow(row) : null;
}

export function upsertUserProfileSettings(
  userId: string,
  patch: Partial<Omit<UserProfileSettings, "userId" | "updatedAt">>,
): UserProfileSettings {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const now = new Date().toISOString();
  const current =
    getUserProfileSettings(uid) ?? createDefaultProfileSettings(uid);

  const next: UserProfileSettings = {
    userId: uid,
    profileVisibility:
      patch.profileVisibility ?? current.profileVisibility,
    bio: patch.bio !== undefined ? patch.bio : current.bio,
    location: patch.location !== undefined ? patch.location : current.location,
    monthlyGoal:
      patch.monthlyGoal !== undefined ? patch.monthlyGoal : current.monthlyGoal,
    showEmailHandle:
      patch.showEmailHandle !== undefined
        ? patch.showEmailHandle
        : current.showEmailHandle,
    showBioLocation:
      patch.showBioLocation !== undefined
        ? patch.showBioLocation
        : current.showBioLocation,
    showMemberBadge:
      patch.showMemberBadge !== undefined
        ? patch.showMemberBadge
        : current.showMemberBadge,
    showActivityInsights:
      patch.showActivityInsights !== undefined
        ? patch.showActivityInsights
        : current.showActivityInsights,
    maskBalancesOnLaunch:
      patch.maskBalancesOnLaunch !== undefined
        ? patch.maskBalancesOnLaunch
        : current.maskBalancesOnLaunch,
    updatedAt: now,
  };

  db.runSync(
    `INSERT INTO user_profile_settings (
      user_id, profile_visibility, bio, location, monthly_goal,
      show_email_handle, show_bio_location, show_member_badge,
      show_activity_insights, mask_balances_on_launch, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      profile_visibility = excluded.profile_visibility,
      bio = excluded.bio,
      location = excluded.location,
      monthly_goal = excluded.monthly_goal,
      show_email_handle = excluded.show_email_handle,
      show_bio_location = excluded.show_bio_location,
      show_member_badge = excluded.show_member_badge,
      show_activity_insights = excluded.show_activity_insights,
      mask_balances_on_launch = excluded.mask_balances_on_launch,
      updated_at = excluded.updated_at`,
    [
      uid,
      next.profileVisibility,
      next.bio.trim() || null,
      next.location.trim() || null,
      next.monthlyGoal.trim() || null,
      next.showEmailHandle ? 1 : 0,
      next.showBioLocation ? 1 : 0,
      next.showMemberBadge ? 1 : 0,
      next.showActivityInsights ? 1 : 0,
      next.maskBalancesOnLaunch ? 1 : 0,
      now,
    ],
  );

  return next;
}

// ── One-Time Legacy AsyncStorage Wallet Migration ─────────────────────────────

const LEGACY_ASSETS_KEY = "wealthflow_wallet_assets_v1";
const LEGACY_ACTIVITIES_KEY = "wealthflow_wallet_activities_v1";
const MIGRATED_FLAG_PREFIX = "wealthflow_sqlite_wallet_migrated_v1_";
const STARTER_DEFAULTS: Record<
  string,
  {
    name: string;
    type: WalletAssetType;
    holderName: string;
    brandId: string;
    themeId: string;
    patternId: string;
    isUpiLinked: boolean;
    isPrimary: boolean;
  }
> = {
  starter_bank_account: {
    name: "Bank Account",
    type: "bank",
    holderName: "Account Holder",
    brandId: "hdfc",
    themeId: "midnight",
    patternId: "none",
    isUpiLinked: true,
    isPrimary: true,
  },
  starter_everyday_cash: {
    name: "Everyday Cash",
    type: "cash",
    holderName: "Physical Wallet",
    brandId: "cash",
    themeId: "mint",
    patternId: "none",
    isUpiLinked: false,
    isPrimary: false,
  },
};

function isUntouchedStarterAsset(raw: Record<string, unknown>): boolean {
  const id = String(raw.id);
  const defaults = STARTER_DEFAULTS[id];
  if (!defaults) return false;

  const balance = Number(raw.balance ?? 0);
  if (balance !== 0) return false;
  if (String(raw.name ?? "") !== defaults.name) return false;
  if (String(raw.type ?? "") !== defaults.type) return false;
  if (String(raw.holderName ?? defaults.holderName) !== defaults.holderName) {
    return false;
  }
  if (String(raw.brandId ?? defaults.brandId) !== defaults.brandId) return false;
  if (String(raw.themeId ?? defaults.themeId) !== defaults.themeId) return false;
  if (String(raw.patternId ?? "none") !== defaults.patternId) return false;
  if (Boolean(raw.isUpiLinked) !== defaults.isUpiLinked) return false;
  if (Boolean(raw.isPrimary) !== defaults.isPrimary) return false;
  if (raw.cardNumberLast4 || raw.expiry || raw.customLogoUri) return false;
  if (raw.creditLimit !== undefined && raw.creditLimit !== null) return false;
  if (raw.billingDay !== undefined && raw.billingDay !== null) return false;
  return true;
}

/**
 * One-time safe migration of user-created Wallet cards from legacy AsyncStorage
 * into SQLite. Skips untouched $0/₹0 starter cards so new or uncustomized
 * accounts retain authentic empty states. Never migrates CVV or full card numbers.
 */
export async function migrateLegacyAsyncStorageWallet(
  userId: string,
): Promise<void> {
  const uid = assertUserId(userId);
  const safeScope = encodeURIComponent(uid);
  const migratedKey = `${MIGRATED_FLAG_PREFIX}${safeScope}`;

  try {
    const alreadyMigrated = await AsyncStorage.getItem(migratedKey);
    if (alreadyMigrated === "1") return;

    const existingSqlAssets = getWalletAssets(uid);
    if (existingSqlAssets.length > 0) {
      await AsyncStorage.setItem(migratedKey, "1");
      return;
    }

    const [rawAssets, rawActivities] = await Promise.all([
      AsyncStorage.getItem(`${LEGACY_ASSETS_KEY}_${safeScope}`),
      AsyncStorage.getItem(`${LEGACY_ACTIVITIES_KEY}_${safeScope}`),
    ]);

    if (!rawAssets) {
      await AsyncStorage.setItem(migratedKey, "1");
      return;
    }

    let parsedAssets: unknown;
    try {
      parsedAssets = JSON.parse(rawAssets);
    } catch {
      await AsyncStorage.setItem(migratedKey, "1");
      return;
    }

    if (!Array.isArray(parsedAssets)) {
      await AsyncStorage.setItem(migratedKey, "1");
      return;
    }

    let parsedActs: unknown[] = [];
    const referencedAssetIds = new Set<string>();
    if (rawActivities) {
      try {
        const maybeActs = JSON.parse(rawActivities);
        if (Array.isArray(maybeActs)) {
          parsedActs = maybeActs;
          for (const act of parsedActs) {
            if (!act || typeof act !== "object") continue;
            const rec = act as Record<string, unknown>;
            const kind = rec.kind;
            const amount = Number(rec.amount ?? 0);
            if (!Number.isFinite(amount) || amount <= 0) continue;

            if (kind === "transfer") {
              if (typeof rec.assetId === "string" && rec.assetId) {
                referencedAssetIds.add(rec.assetId);
              }
              if (typeof rec.toAssetId === "string" && rec.toAssetId) {
                referencedAssetIds.add(rec.toAssetId);
              }
            } else if (kind === "expense" || kind === "income") {
              if (typeof rec.assetId === "string" && rec.assetId) {
                referencedAssetIds.add(rec.assetId);
              }
            }
          }
        }
      } catch {
        // Ignore malformed legacy activities
      }
    }

    const validLegacyAssets = parsedAssets.filter(
      (item): item is Record<string, unknown> => {
        if (
          typeof item !== "object" ||
          item === null ||
          typeof (item as Record<string, unknown>).id !== "string"
        ) {
          return false;
        }
        const rec = item as Record<string, unknown>;
        return (
          referencedAssetIds.has(String(rec.id)) ||
          !isUntouchedStarterAsset(rec)
        );
      },
    );

    if (validLegacyAssets.length === 0) {
      await AsyncStorage.setItem(migratedKey, "1");
      return;
    }

    const db = getDatabase();
    const legacyToMigratedAssetId = new Map<string, string>();

    db.withTransactionSync(() => {
      for (const raw of validLegacyAssets) {
        const rawAssetId = String(raw.id);
        const existingOwner = db.getFirstSync<{ user_id: string }>(
          `SELECT user_id FROM wallet_assets WHERE id = ?`,
          [rawAssetId],
        );
        const needsScopedId =
          rawAssetId in STARTER_DEFAULTS ||
          (existingOwner !== null && existingOwner.user_id !== uid);
        const assetId = needsScopedId ? `${rawAssetId}_${safeScope}` : rawAssetId;
        const type: WalletAssetType =
          raw.type === "credit" ||
          raw.type === "cash" ||
          raw.type === "wallet" ||
          raw.type === "bank"
            ? raw.type
            : "bank";
        const themeId: WalletThemeId =
          typeof raw.themeId === "string" && raw.themeId in WALLET_THEMES
            ? (raw.themeId as WalletThemeId)
            : "midnight";
        const last4 = sanitizeLast4(
          typeof raw.cardNumberLast4 === "string" ? raw.cardNumberLast4 : null,
        );

        const insertResult = db.runSync(
          `INSERT OR IGNORE INTO wallet_assets (
            id, user_id, name, type, balance, credit_limit, billing_day,
            holder_name, card_number_last4, expiry, brand_id, custom_logo_uri,
            theme_id, pattern_id, is_upi_linked, is_primary, currency, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            assetId,
            uid,
            String(raw.name ?? "Account").trim() || "Account",
            type,
            typeof raw.balance === "number" && Number.isFinite(raw.balance)
              ? roundMoney(raw.balance)
              : 0,
            type === "credit" &&
            typeof raw.creditLimit === "number" &&
            Number.isFinite(raw.creditLimit)
              ? roundMoney(raw.creditLimit)
              : null,
            type === "credit" &&
            typeof raw.billingDay === "number" &&
            Number.isFinite(raw.billingDay)
              ? raw.billingDay
              : null,
            typeof raw.holderName === "string" && raw.holderName.trim()
              ? raw.holderName.trim()
              : "Account Holder",
            last4,
            typeof raw.expiry === "string" && raw.expiry.trim()
              ? raw.expiry.trim()
              : null,
            typeof raw.brandId === "string" && raw.brandId
              ? raw.brandId
              : "wallet",
            typeof raw.customLogoUri === "string" && raw.customLogoUri
              ? raw.customLogoUri
              : null,
            themeId,
            normalizeWalletPattern(raw.patternId),
            raw.isUpiLinked ? 1 : 0,
            raw.isPrimary ? 1 : 0,
            typeof raw.currency === "string" && raw.currency
              ? raw.currency
              : "INR",
            typeof raw.createdAt === "string"
              ? raw.createdAt
              : new Date().toISOString(),
          ],
        );

        const importedRow =
          insertResult.changes > 0
            ? { id: assetId }
            : db.getFirstSync<{ id: string }>(
                `SELECT id FROM wallet_assets WHERE id = ? AND user_id = ?`,
                [assetId, uid],
              );
        if (importedRow) {
          legacyToMigratedAssetId.set(rawAssetId, importedRow.id);
        }
      }

      if (parsedActs.length > 0) {
        for (const act of parsedActs) {
          if (!act || typeof act !== "object") continue;
          const rec = act as Record<string, unknown>;
          const actId = String(rec.id ?? createId("act"));
          const kind = rec.kind;
          const amount = Number(rec.amount ?? 0);
          const rawAssetId = String(rec.assetId ?? "");
          const rawToAssetId =
            typeof rec.toAssetId === "string" ? rec.toAssetId : null;
          const mappedAssetId = legacyToMigratedAssetId.get(rawAssetId);
          const mappedToAssetId = rawToAssetId
            ? legacyToMigratedAssetId.get(rawToAssetId)
            : undefined;
          const occurredAt = String(
            rec.date ?? rec.createdAt ?? new Date().toISOString(),
          );

          if (!Number.isFinite(amount) || amount <= 0) continue;

          if (kind === "transfer" && (mappedAssetId || mappedToAssetId)) {
            db.runSync(
              `INSERT OR IGNORE INTO asset_transfers (
                id, user_id, from_asset_id, to_asset_id, amount, note, occurred_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                actId,
                uid,
                mappedAssetId ?? null,
                mappedToAssetId ?? null,
                roundMoney(amount),
                typeof rec.note === "string" ? rec.note : null,
                occurredAt,
              ],
            );
          } else if (
            (kind === "expense" || kind === "income") &&
            mappedAssetId
          ) {
            const now = String(rec.createdAt ?? occurredAt);
            db.runSync(
              `INSERT OR IGNORE INTO transactions (
                id, user_id, type, amount, title, category_id, asset_id,
                payment_method, occurred_at, has_explicit_time, notes,
                tags_json, attachments_json, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                actId,
                uid,
                kind,
                roundMoney(amount),
                String(rec.title ?? (kind === "income" ? "Income" : "Expense")),
                kind === "income" ? "gift_other" : "other_expense",
                mappedAssetId,
                null,
                occurredAt,
                0,
                typeof rec.note === "string" ? rec.note : null,
                null,
                null,
                now,
                now,
              ],
            );
          }
        }
      }
    });

    if (legacyToMigratedAssetId.size > 0) {
      await AsyncStorage.setItem(migratedKey, "1");
    }
  } catch (err) {
    console.warn("[Database] Legacy migration failed:", err);
    throw err;
  }
}
