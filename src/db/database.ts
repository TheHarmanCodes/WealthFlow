import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as SQLite from "expo-sqlite";
import {
  deleteAiUploadFiles,
  isManagedAiUploadUri,
  type AiActionCard,
  type AiChatSessionRecord,
  type AiChartWidget,
  type ChatAttachment,
  type TransactionLineItem,
} from "@/lib/ai-chat-schema";
import type { LucideIcon } from "lucide-react-native";
import {
  getCategoriesByType,
  getCategoryById,
  getOtherCategoryId,
  getPaymentMethodLabel,
  type CategoryMeta,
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

export type TransactionSourceType = "manual" | "ai_receipt" | "ai_statement";

export interface TransactionRecord {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  title: string;
  merchantName?: string;
  categoryId: string;
  assetId: string;
  paymentMethod?: PaymentMethodId;
  occurredAt: string;
  hasExplicitTime: boolean;
  notes?: string;
  tags: string[];
  attachments: TransactionAttachment[];
  subTotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  lineItems: TransactionLineItem[];
  sourceType: TransactionSourceType;
  referenceId?: string;
  appliedDelta?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTransactionInput {
  type: TransactionType;
  amount: number;
  title: string;
  merchantName?: string;
  categoryId: string;
  assetId: string;
  paymentMethod?: PaymentMethodId | null;
  occurredAt: string;
  hasExplicitTime: boolean;
  notes?: string;
  tags?: string[];
  attachments?: TransactionAttachment[];
  subTotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  lineItems?: TransactionLineItem[];
  sourceType?: TransactionSourceType;
  referenceId?: string;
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
  merchant_name: string | null;
  sub_total: number | null;
  tax_amount: number | null;
  discount_amount: number | null;
  line_items_json: string | null;
  source_type: string | null;
  reference_id: string | null;
  applied_delta: number | null;
  created_at: string;
  updated_at: string;
}

interface AiChatSessionRow {
  id: string;
  user_id: string;
  session_date: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
  last_message_preview?: string | null;
}

interface AiChatMessageRow {
  id: string;
  session_id: string;
  user_id: string;
  role: string;
  text: string | null;
  attachments_json: string | null;
  action_card_json: string | null;
  widgets_json: string | null;
  created_at: string;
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
        merchant_name TEXT,
        sub_total REAL,
        tax_amount REAL,
        discount_amount REAL,
        line_items_json TEXT,
        source_type TEXT NOT NULL DEFAULT 'manual',
        reference_id TEXT,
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

      CREATE TABLE IF NOT EXISTS ai_chat_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        session_date TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_user_id
        ON ai_chat_sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_user_date
        ON ai_chat_sessions(user_id, session_date DESC, updated_at DESC);

      CREATE TABLE IF NOT EXISTS ai_chat_messages (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES ai_chat_sessions(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        text TEXT,
        attachments_json TEXT,
        action_card_json TEXT,
        widgets_json TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_session
        ON ai_chat_messages(session_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_user
        ON ai_chat_messages(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS pending_ai_file_deletions (
        uri TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_pending_ai_file_deletions_user
        ON pending_ai_file_deletions(user_id);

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

      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY NOT NULL,
        primary_currency TEXT NOT NULL DEFAULT 'INR',
        currency_confirmed INTEGER NOT NULL DEFAULT 0,
        haptics_enabled INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tax_calculations (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        calculator_type TEXT NOT NULL,
        financial_year TEXT NOT NULL DEFAULT '2026-27',
        gross_amount REAL NOT NULL DEFAULT 0,
        deductions_total REAL NOT NULL DEFAULT 0,
        new_regime_tax REAL NOT NULL DEFAULT 0,
        old_regime_tax REAL NOT NULL DEFAULT 0,
        recommended_regime TEXT,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_tax_calculations_user_id
        ON tax_calculations(user_id, created_at DESC);
    `);

    const userSettingsColumns = dbInstance.getAllSync<{ name: string }>(
      `PRAGMA table_info(user_settings)`,
    );
    const userSettingsColNames = new Set(
      userSettingsColumns.map((col) => col.name),
    );
    if (!userSettingsColNames.has("haptics_enabled")) {
      dbInstance.execSync(
        `ALTER TABLE user_settings ADD COLUMN haptics_enabled INTEGER NOT NULL DEFAULT 1;`,
      );
    }

    const txColumns = dbInstance.getAllSync<{ name: string }>(
      `PRAGMA table_info(transactions)`,
    );
    const txColNames = new Set(txColumns.map((col) => col.name));
    const missingTxColumns: [string, string][] = [
      ["applied_delta", "REAL"],
      ["merchant_name", "TEXT"],
      ["sub_total", "REAL"],
      ["tax_amount", "REAL"],
      ["discount_amount", "REAL"],
      ["line_items_json", "TEXT"],
      ["source_type", "TEXT NOT NULL DEFAULT 'manual'"],
      ["reference_id", "TEXT"],
    ];
    for (const [colName, colDef] of missingTxColumns) {
      if (!txColNames.has(colName)) {
        dbInstance.execSync(
          `ALTER TABLE transactions ADD COLUMN ${colName} ${colDef};`,
        );
      }
    }
    dbInstance.execSync(
      `CREATE INDEX IF NOT EXISTS idx_transactions_user_ref ON transactions(user_id, reference_id);`,
    );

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

function parseJsonObject<T>(raw: string | null): T | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as T) : undefined;
  } catch {
    return undefined;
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
  const safeSourceType: TransactionSourceType =
    row.source_type === "ai_receipt" || row.source_type === "ai_statement"
      ? row.source_type
      : "manual";

  return {
    id: row.id,
    userId: row.user_id,
    type: safeType,
    amount: Number.isFinite(row.amount) ? row.amount : 0,
    title: row.title,
    merchantName: row.merchant_name ?? undefined,
    categoryId: row.category_id,
    assetId: row.asset_id,
    paymentMethod: safePaymentMethod,
    occurredAt: row.occurred_at,
    hasExplicitTime: row.has_explicit_time === 1,
    notes: row.notes ?? undefined,
    tags: parseJsonArray<string>(row.tags_json),
    attachments: parseJsonArray<TransactionAttachment>(row.attachments_json),
    subTotal:
      row.sub_total !== null && Number.isFinite(row.sub_total)
        ? row.sub_total
        : undefined,
    taxAmount:
      row.tax_amount !== null && Number.isFinite(row.tax_amount)
        ? row.tax_amount
        : undefined,
    discountAmount:
      row.discount_amount !== null && Number.isFinite(row.discount_amount)
        ? row.discount_amount
        : undefined,
    lineItems: parseJsonArray<TransactionLineItem>(row.line_items_json),
    sourceType: safeSourceType,
    referenceId: row.reference_id ?? undefined,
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
  const lineItems = (input.lineItems ?? []).filter((item) => item.name?.trim());
  const merchantName = input.merchantName?.trim() || null;
  const subTotal =
    typeof input.subTotal === "number" && Number.isFinite(input.subTotal)
      ? roundMoney(input.subTotal)
      : null;
  const taxAmount =
    typeof input.taxAmount === "number" && Number.isFinite(input.taxAmount)
      ? roundMoney(input.taxAmount)
      : null;
  const discountAmount =
    typeof input.discountAmount === "number" &&
    Number.isFinite(input.discountAmount)
      ? roundMoney(input.discountAmount)
      : null;
  const sourceType: TransactionSourceType =
    input.sourceType === "ai_receipt" || input.sourceType === "ai_statement"
      ? input.sourceType
      : "manual";
  const referenceId = input.referenceId?.trim() || null;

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
        tags_json, attachments_json, merchant_name, sub_total, tax_amount,
        discount_amount, line_items_json, source_type, reference_id,
        applied_delta, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        merchantName,
        subTotal,
        taxAmount,
        discountAmount,
        lineItems.length > 0 ? JSON.stringify(lineItems) : null,
        sourceType,
        referenceId,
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

export function createTransactionsBatch(
  userId: string,
  inputs: CreateTransactionInput[],
): TransactionRecord[] {
  const uid = assertUserId(userId);
  if (inputs.length === 0) return [];

  const db = getDatabase();
  const now = new Date().toISOString();

  const prepared = inputs.map((input) => {
    const cleanAmount = roundMoney(input.amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error(
        `Invalid amount for “${input.title?.trim() || "transaction"}” (must be greater than 0).`,
      );
    }
    const title = input.title?.trim();
    if (!title) {
      throw new Error("Every transaction in the batch must have a title.");
    }
    const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);
    const attachments = input.attachments ?? [];
    const lineItems = (input.lineItems ?? []).filter((item) => item.name?.trim());
    const sourceType: TransactionSourceType =
      input.sourceType === "ai_receipt" || input.sourceType === "ai_statement"
        ? input.sourceType
        : "manual";

    return {
      id: createId("tx"),
      input,
      cleanAmount,
      title,
      tags,
      attachments,
      lineItems,
      merchantName: input.merchantName?.trim() || null,
      subTotal:
        typeof input.subTotal === "number" && Number.isFinite(input.subTotal)
          ? roundMoney(input.subTotal)
          : null,
      taxAmount:
        typeof input.taxAmount === "number" && Number.isFinite(input.taxAmount)
          ? roundMoney(input.taxAmount)
          : null,
      discountAmount:
        typeof input.discountAmount === "number" &&
        Number.isFinite(input.discountAmount)
          ? roundMoney(input.discountAmount)
          : null,
      sourceType,
      referenceId: input.referenceId?.trim() || null,
    };
  });

  db.withTransactionSync(() => {
    const assetCache = new Map<string, WalletAsset>();

    for (const item of prepared) {
      let asset = assetCache.get(item.input.assetId);
      if (!asset) {
        const assetRow = db.getFirstSync<WalletAssetRow>(
          `SELECT * FROM wallet_assets WHERE id = ? AND user_id = ?`,
          [item.input.assetId, uid],
        );
        if (!assetRow) {
          throw new Error("Selected wallet account could not be found.");
        }
        asset = mapAssetRow(assetRow);
        assetCache.set(asset.id, asset);
      }

      const delta = getAssetBalanceDelta(
        asset.type,
        item.input.type,
        item.cleanAmount,
      );
      const nextBalance = roundMoney(asset.balance + delta);
      asset = { ...asset, balance: nextBalance };
      assetCache.set(asset.id, asset);

      db.runSync(
        `INSERT INTO transactions (
          id, user_id, type, amount, title, category_id, asset_id,
          payment_method, occurred_at, has_explicit_time, notes,
          tags_json, attachments_json, merchant_name, sub_total, tax_amount,
          discount_amount, line_items_json, source_type, reference_id,
          applied_delta, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          uid,
          item.input.type,
          item.cleanAmount,
          item.title,
          item.input.categoryId,
          item.input.assetId,
          item.input.paymentMethod ?? null,
          item.input.occurredAt,
          item.input.hasExplicitTime ? 1 : 0,
          item.input.notes?.trim() || null,
          item.tags.length > 0 ? JSON.stringify(item.tags) : null,
          item.attachments.length > 0 ? JSON.stringify(item.attachments) : null,
          item.merchantName,
          item.subTotal,
          item.taxAmount,
          item.discountAmount,
          item.lineItems.length > 0 ? JSON.stringify(item.lineItems) : null,
          item.sourceType,
          item.referenceId,
          delta,
          now,
          now,
        ],
      );

      db.runSync(
        `UPDATE wallet_assets SET balance = ? WHERE id = ? AND user_id = ?`,
        [nextBalance, asset.id, uid],
      );
    }
  });

  const placeholders = prepared.map(() => "?").join(", ");
  const rows = db.getAllSync<TransactionRow>(
    `SELECT * FROM transactions WHERE user_id = ? AND id IN (${placeholders})`,
    [uid, ...prepared.map((p) => p.id)],
  );
  const byId = new Map(rows.map((r) => [r.id, mapTransactionRow(r)]));
  return prepared.map((p) => {
    const row = byId.get(p.id);
    if (!row) {
      throw new Error("Failed to load newly created batch transaction.");
    }
    return row;
  });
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

    const nextMerchantName =
      updatedInput.merchantName !== undefined
        ? updatedInput.merchantName.trim() || null
        : (existing.merchantName ?? null);
    const nextSubTotal =
      updatedInput.subTotal !== undefined
        ? Number.isFinite(updatedInput.subTotal)
          ? roundMoney(updatedInput.subTotal)
          : null
        : (existing.subTotal ?? null);
    const nextTaxAmount =
      updatedInput.taxAmount !== undefined
        ? Number.isFinite(updatedInput.taxAmount)
          ? roundMoney(updatedInput.taxAmount)
          : null
        : (existing.taxAmount ?? null);
    const nextDiscountAmount =
      updatedInput.discountAmount !== undefined
        ? Number.isFinite(updatedInput.discountAmount)
          ? roundMoney(updatedInput.discountAmount)
          : null
        : (existing.discountAmount ?? null);
    const nextLineItems =
      updatedInput.lineItems !== undefined
        ? updatedInput.lineItems.filter((item) => item.name?.trim())
        : existing.lineItems;
    const nextSourceType = updatedInput.sourceType ?? existing.sourceType;
    const nextReferenceId =
      updatedInput.referenceId !== undefined
        ? updatedInput.referenceId.trim() || null
        : (existing.referenceId ?? null);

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
        merchant_name = ?,
        sub_total = ?,
        tax_amount = ?,
        discount_amount = ?,
        line_items_json = ?,
        source_type = ?,
        reference_id = ?,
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
        nextMerchantName,
        nextSubTotal,
        nextTaxAmount,
        nextDiscountAmount,
        nextLineItems.length > 0 ? JSON.stringify(nextLineItems) : null,
        nextSourceType,
        nextReferenceId,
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

// ── AI Analytics, Duplicate Detection & Session Persistence ───────────────────

export interface TransactionQueryFilter {
  startDate?: string;
  endDate?: string;
  type?: TransactionType;
  categoryId?: string;
  assetId?: string;
  searchQuery?: string;
  limit?: number;
}

export function queryTransactionsFiltered(
  userId: string,
  filter: TransactionQueryFilter = {},
): TransactionRecord[] {
  const uid = assertUserId(userId);
  const all = getTransactions(uid);

  const startMs = filter.startDate ? new Date(filter.startDate).getTime() : NaN;
  const endMs = filter.endDate
    ? (() => {
        const d = new Date(filter.endDate);
        if (filter.endDate.length <= 10) {
          d.setHours(23, 59, 59, 999);
        }
        return d.getTime();
      })()
    : NaN;
  const search = filter.searchQuery?.trim().toLowerCase() ?? "";

  const filtered = all.filter((tx) => {
    if (filter.type && tx.type !== filter.type) return false;
    if (filter.categoryId && tx.categoryId !== filter.categoryId) return false;
    if (filter.assetId && tx.assetId !== filter.assetId) return false;
    const ms = new Date(tx.occurredAt).getTime();
    if (Number.isFinite(startMs) && ms < startMs) return false;
    if (Number.isFinite(endMs) && ms > endMs) return false;
    if (search) {
      const hay = [
        tx.title,
        tx.merchantName ?? "",
        tx.notes ?? "",
        tx.referenceId ?? "",
        ...tx.tags,
        ...tx.lineItems.map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const maxLimit =
    typeof filter.limit === "number" && filter.limit > 0
      ? Math.min(100, Math.round(filter.limit))
      : 40;
  return filtered.slice(0, maxLimit);
}

export interface SpendingAnalyticsResult {
  startDate: string;
  endDate: string;
  currency: string;
  transactionCount: number;
  totalSpent: number;
  totalIncome: number;
  netSavings: number;
  categories: {
    categoryId: string;
    label: string;
    color: string;
    amount: number;
    percentage: number;
    count: number;
  }[];
  topMerchants: {
    name: string;
    amount: number;
    count: number;
  }[];
  paymentMethods: {
    method: string;
    label: string;
    amount: number;
    count: number;
  }[];
  monthlySeries: {
    monthKey: string;
    monthLabel: string;
    spent: number;
    income: number;
    net: number;
  }[];
}

export function getSpendingAnalyticsSummary(
  userId: string,
  params: {
    monthsBack?: number;
    startDate?: string;
    endDate?: string;
  } = {},
): SpendingAnalyticsResult {
  const uid = assertUserId(userId);
  const assets = getWalletAssets(uid);
  const primary = assets.find((a) => a.isPrimary) ?? assets[0];
  const currency = primary?.currency ?? "INR";
  const customCategories = getCustomCategories(uid);

  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth(), 1);
  let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (params.startDate) {
    const parsedStart = new Date(params.startDate);
    if (!Number.isNaN(parsedStart.getTime())) start = parsedStart;
  } else if (typeof params.monthsBack === "number" && params.monthsBack > 0) {
    const back = Math.max(1, Math.min(24, Math.round(params.monthsBack)));
    start = new Date(now.getFullYear(), now.getMonth() - (back - 1), 1);
  }

  if (params.endDate) {
    const parsedEnd = new Date(params.endDate);
    if (!Number.isNaN(parsedEnd.getTime())) {
      if (params.endDate.length <= 10) {
        parsedEnd.setHours(23, 59, 59, 999);
      }
      end = parsedEnd;
    }
  }

  const txs = queryTransactionsFiltered(uid, {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    limit: 500,
  });

  let totalSpent = 0;
  let totalIncome = 0;

  const categoryTotals = new Map<string, { amount: number; count: number }>();
  const merchantTotals = new Map<string, { amount: number; count: number }>();
  const paymentTotals = new Map<string, { amount: number; count: number }>();
  const monthlyMap = new Map<
    string,
    { monthLabel: string; spent: number; income: number }
  >();

  // Pre-seed months when monthsBack is provided so charts have continuous axes
  if (params.monthsBack && !params.startDate) {
    const back = Math.max(1, Math.min(12, Math.round(params.monthsBack)));
    for (let i = back - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      monthlyMap.set(key, { monthLabel: label, spent: 0, income: 0 });
    }
  }

  for (const tx of txs) {
    const dt = new Date(tx.occurredAt);
    const monthKey = !Number.isNaN(dt.getTime())
      ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`
      : "unknown";
    const monthLabel = !Number.isNaN(dt.getTime())
      ? dt.toLocaleDateString("en-US", { month: "short" })
      : "Other";

    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, { monthLabel, spent: 0, income: 0 });
    }
    const mEntry = monthlyMap.get(monthKey)!;

    if (tx.type === "income") {
      totalIncome = roundMoney(totalIncome + tx.amount);
      mEntry.income = roundMoney(mEntry.income + tx.amount);
    } else {
      totalSpent = roundMoney(totalSpent + tx.amount);
      mEntry.spent = roundMoney(mEntry.spent + tx.amount);

      const cEntry = categoryTotals.get(tx.categoryId) ?? { amount: 0, count: 0 };
      cEntry.amount = roundMoney(cEntry.amount + tx.amount);
      cEntry.count += 1;
      categoryTotals.set(tx.categoryId, cEntry);

      const merchantKey = (tx.merchantName || tx.title).trim();
      if (merchantKey) {
        const merchEntry = merchantTotals.get(merchantKey) ?? {
          amount: 0,
          count: 0,
        };
        merchEntry.amount = roundMoney(merchEntry.amount + tx.amount);
        merchEntry.count += 1;
        merchantTotals.set(merchantKey, merchEntry);
      }

      const pmKey = tx.paymentMethod ?? "unspecified";
      const pmEntry = paymentTotals.get(pmKey) ?? { amount: 0, count: 0 };
      pmEntry.amount = roundMoney(pmEntry.amount + tx.amount);
      pmEntry.count += 1;
      paymentTotals.set(pmKey, pmEntry);
    }
  }

  const categories = Array.from(categoryTotals.entries())
    .map(([categoryId, data]) => {
      const meta = getCategoryById(categoryId, "expense", customCategories);
      return {
        categoryId,
        label: meta.label,
        color: meta.color,
        amount: data.amount,
        percentage:
          totalSpent > 0 ? Math.round((data.amount / totalSpent) * 1000) / 10 : 0,
        count: data.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const topMerchants = Array.from(merchantTotals.entries())
    .map(([name, data]) => ({ name, amount: data.amount, count: data.count }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);

  const paymentMethods = Array.from(paymentTotals.entries())
    .map(([method, data]) => ({
      method,
      label:
        method === "unspecified"
          ? "Unspecified"
          : getPaymentMethodLabel(method as PaymentMethodId),
      amount: data.amount,
      count: data.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  const monthlySeries = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, val]) => ({
      monthKey,
      monthLabel: val.monthLabel,
      spent: val.spent,
      income: val.income,
      net: roundMoney(val.income - val.spent),
    }));

  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    currency,
    transactionCount: txs.length,
    totalSpent,
    totalIncome,
    netSavings: roundMoney(totalIncome - totalSpent),
    categories,
    topMerchants,
    paymentMethods,
    monthlySeries,
  };
}

export interface CalendarDayIndicator {
  hasExpense: boolean;
  hasIncome: boolean;
}

export function getCalendarDayIndicators(
  userId: string,
  startDate: Date | string,
  endDate: Date | string,
): Record<string, CalendarDayIndicator> {
  const uid = assertUserId(userId);
  const db = getDatabase();

  const rawStart = typeof startDate === "string" ? new Date(startDate) : startDate;
  const rawEnd = typeof endDate === "string" ? new Date(endDate) : endDate;
  const startDay = new Date(
    rawStart.getFullYear(),
    rawStart.getMonth(),
    rawStart.getDate(),
  );
  const endDay = new Date(
    rawEnd.getFullYear(),
    rawEnd.getMonth(),
    rawEnd.getDate(),
  );

  const startKey = getLocalDateKey(startDay);
  const endKey = getLocalDateKey(endDay);

  // Pad index scan by +/- 1 day so local-date conversion catches midnight edge rows
  const queryStart = new Date(startDay.getTime() - 86_400_000).toISOString();
  const queryEnd = new Date(endDay.getTime() + 2 * 86_400_000 - 1).toISOString();

  const rows = db.getAllSync<{
    dayKey: string | null;
    hasExpense: number;
    hasIncome: number;
  }>(
    `SELECT
       CASE
         WHEN length(occurred_at) > 10 THEN COALESCE(date(occurred_at, 'localtime'), substr(occurred_at, 1, 10))
         ELSE substr(occurred_at, 1, 10)
       END AS dayKey,
       MAX(CASE WHEN type = 'expense' THEN 1 ELSE 0 END) AS hasExpense,
       MAX(CASE WHEN type = 'income' THEN 1 ELSE 0 END) AS hasIncome
     FROM transactions
     WHERE user_id = ? AND occurred_at >= ? AND occurred_at <= ?
     GROUP BY dayKey`,
    [uid, queryStart, queryEnd],
  );

  const map: Record<string, CalendarDayIndicator> = {};
  for (const row of rows) {
    if (!row.dayKey) continue;
    if (row.dayKey < startKey || row.dayKey > endKey) continue;
    map[row.dayKey] = {
      hasExpense: row.hasExpense === 1,
      hasIncome: row.hasIncome === 1,
    };
  }
  return map;
}

export type StatsSortBy = "newest" | "oldest" | "highest" | "lowest";
export type StatsTypeFilter = "all" | "expense" | "income";

export interface StatsDashboardFilters {
  startDate: Date | string;
  endDate: Date | string;
  isAllTime?: boolean;
  typeFilter: StatsTypeFilter;
  assetId: string | "all";
  categoryId: string | "all";
  sortBy: StatsSortBy;
  searchQuery: string;
}

export interface StatsSummaryKpis {
  totalSpent: number;
  totalIncome: number;
  netSavings: number;
  savingsRatePct: number;
  avgDailySpend: number;
  transactionCount: number;
  rangeDays: number;
  previousPeriodSpent: number;
  previousPeriodIncome: number;
  previousPeriodDeltaPct: number | null;
}

export interface StatsTrendPoint {
  label: string;
  fullLabel: string;
  dateKey: string;
  expense: number;
  income: number;
}

export interface StatsCategoryItem {
  categoryId: string;
  type: TransactionType;
  name: string;
  color: string;
  icon: LucideIcon;
  customIconUri?: string;
  categoryMeta: CategoryMeta;
  total: number;
  percentage: number;
  count: number;
}

export interface StatsAssetBreakdownItem {
  assetId: string;
  assetName: string;
  assetType: WalletAssetType | "unknown";
  themeId: string;
  color: string;
  spent: number;
  income: number;
  activeAmount: number;
  sharePct: number;
  count: number;
}

export interface StatsPaymentBreakdownItem {
  method: PaymentMethodId | "unspecified";
  label: string;
  spent: number;
  income: number;
  activeAmount: number;
  sharePct: number;
  count: number;
}

export interface StatsHighlights {
  highestExpense: TransactionRecord | null;
  topMerchant: { name: string; amount: number; count: number } | null;
  mostFrequentCategory: {
    categoryId: string;
    name: string;
    count: number;
    total: number;
    percentage: number;
    categoryMeta: CategoryMeta;
  } | null;
  activeSpendDays: number;
}

export interface StatsTransactionItem extends TransactionRecord {
  assetName: string;
  categoryMeta: CategoryMeta;
}

export interface StatsDashboardData {
  summary: StatsSummaryKpis;
  trendGranularity: "daily" | "monthly";
  trendPoints: StatsTrendPoint[];
  categoryBreakdownType: TransactionType;
  categoryBreakdown: StatsCategoryItem[];
  assetBreakdown: StatsAssetBreakdownItem[];
  paymentMethodBreakdown: StatsPaymentBreakdownItem[];
  highlights: StatsHighlights;
  transactions: StatsTransactionItem[];
}

function parseRangeDayStart(value: Date | string): Date {
  const d = typeof value === "string" ? new Date(value) : new Date(value.getTime());
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function parseRangeDayEnd(value: Date | string): Date {
  const d = typeof value === "string" ? new Date(value) : new Date(value.getTime());
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function getStatsDashboardData(
  userId: string,
  filters: StatsDashboardFilters,
): StatsDashboardData {
  const uid = assertUserId(userId);
  const db = getDatabase();

  const assets = getWalletAssets(uid);
  const customCategories = getCustomCategories(uid);
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  const startDay = parseRangeDayStart(filters.startDate);
  const endDay = parseRangeDayEnd(filters.endDate);
  const startMs = startDay.getTime();
  const endMs = endDay.getTime();

  const rawRows = filters.isAllTime
    ? db.getAllSync<TransactionRow>(
        `SELECT * FROM transactions WHERE user_id = ? ORDER BY occurred_at DESC, created_at DESC`,
        [uid],
      )
    : db.getAllSync<TransactionRow>(
        `SELECT * FROM transactions
         WHERE user_id = ? AND occurred_at >= ? AND occurred_at <= ?
         ORDER BY occurred_at DESC, created_at DESC`,
        [
          uid,
          new Date(startMs - 86_400_000).toISOString(),
          new Date(endMs + 86_400_000).toISOString(),
        ],
      );

  const periodAllTxs = rawRows.map(mapTransactionRow).filter((tx) => {
    if (filters.isAllTime) return true;
    const ms = new Date(tx.occurredAt).getTime();
    return Number.isFinite(ms) && ms >= startMs && ms <= endMs;
  });

  const search = filters.searchQuery.trim().toLowerCase();
  const matchesSearch = (tx: TransactionRecord): boolean => {
    if (!search) return true;
    const assetName = assetMap.get(tx.assetId)?.name ?? "";
    const catMeta = getCategoryById(tx.categoryId, tx.type, customCategories);
    const hay = [
      tx.title,
      tx.merchantName ?? "",
      tx.notes ?? "",
      assetName,
      catMeta.label,
      tx.referenceId ?? "",
      ...tx.tags,
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(search);
  };

  // Base scope: date range + typeFilter + searchQuery (used for asset cross-filter)
  const typeAndSearchScoped = periodAllTxs.filter((tx) => {
    if (filters.typeFilter !== "all" && tx.type !== filters.typeFilter) {
      return false;
    }
    return matchesSearch(tx);
  });

  // Category-breakdown scope: also applies assetId filter, but NOT categoryId so user can switch categories
  const assetScoped = typeAndSearchScoped.filter((tx) => {
    if (filters.assetId !== "all" && tx.assetId !== filters.assetId) {
      return false;
    }
    return true;
  });

  // Full filtered scope: applies categoryId too
  const fullFiltered = assetScoped.filter((tx) => {
    if (filters.categoryId !== "all" && tx.categoryId !== filters.categoryId) {
      return false;
    }
    return true;
  });

  // ── 1. Summary KPIs ──────────────────────────────────────────────────────
  let totalSpent = 0;
  let totalIncome = 0;
  const activeSpendDaysSet = new Set<string>();
  let highestExpense: TransactionRecord | null = null;
  const merchantTotals = new Map<string, { amount: number; count: number }>();

  for (const tx of fullFiltered) {
    if (tx.type === "expense") {
      totalSpent = roundMoney(totalSpent + tx.amount);
      const dt = new Date(tx.occurredAt);
      if (!Number.isNaN(dt.getTime())) {
        activeSpendDaysSet.add(getLocalDateKey(dt));
      }
      if (!highestExpense || tx.amount > highestExpense.amount) {
        highestExpense = tx;
      }
      const merchKey = (tx.merchantName || tx.title).trim();
      if (merchKey) {
        const entry = merchantTotals.get(merchKey) ?? { amount: 0, count: 0 };
        entry.amount = roundMoney(entry.amount + tx.amount);
        entry.count += 1;
        merchantTotals.set(merchKey, entry);
      }
    } else {
      totalIncome = roundMoney(totalIncome + tx.amount);
    }
  }

  let effectiveStartMs = startMs;
  if (filters.isAllTime && fullFiltered.length > 0) {
    let minMs = endMs;
    for (const tx of fullFiltered) {
      const ms = new Date(tx.occurredAt).getTime();
      if (Number.isFinite(ms) && ms < minMs) minMs = ms;
    }
    effectiveStartMs = parseRangeDayStart(new Date(minMs)).getTime();
  }

  const rangeDays = Math.max(
    1,
    Math.round((parseRangeDayStart(new Date(endMs)).getTime() - effectiveStartMs) / 86_400_000) + 1,
  );
  const netSavings = roundMoney(totalIncome - totalSpent);
  const savingsRatePct =
    totalIncome > 0 ? Math.round((netSavings / totalIncome) * 1000) / 10 : 0;
  const avgDailySpend = roundMoney(totalSpent / rangeDays);

  // Previous equal-length window comparison (skipped for All Time)
  let previousPeriodSpent = 0;
  let previousPeriodIncome = 0;
  let previousPeriodDeltaPct: number | null = null;

  if (!filters.isAllTime) {
    const windowDurationMs = endMs - startMs + 1;
    const prevEndMs = startMs - 1;
    const prevStartMs = prevEndMs - windowDurationMs + 1;

    const prevRows = db.getAllSync<TransactionRow>(
      `SELECT * FROM transactions
       WHERE user_id = ? AND occurred_at >= ? AND occurred_at <= ?`,
      [
        uid,
        new Date(prevStartMs - 86_400_000).toISOString(),
        new Date(prevEndMs + 86_400_000).toISOString(),
      ],
    );

    const prevFiltered = prevRows.map(mapTransactionRow).filter((tx) => {
      const ms = new Date(tx.occurredAt).getTime();
      if (!Number.isFinite(ms) || ms < prevStartMs || ms > prevEndMs) {
        return false;
      }
      if (filters.typeFilter !== "all" && tx.type !== filters.typeFilter) {
        return false;
      }
      if (filters.assetId !== "all" && tx.assetId !== filters.assetId) {
        return false;
      }
      if (filters.categoryId !== "all" && tx.categoryId !== filters.categoryId) {
        return false;
      }
      return matchesSearch(tx);
    });

    for (const tx of prevFiltered) {
      if (tx.type === "expense") {
        previousPeriodSpent = roundMoney(previousPeriodSpent + tx.amount);
      } else {
        previousPeriodIncome = roundMoney(previousPeriodIncome + tx.amount);
      }
    }

    const currMetric =
      filters.typeFilter === "income" ? totalIncome : totalSpent;
    const prevMetric =
      filters.typeFilter === "income"
        ? previousPeriodIncome
        : previousPeriodSpent;
    if (prevMetric > 0) {
      previousPeriodDeltaPct =
        Math.round(((currMetric - prevMetric) / prevMetric) * 1000) / 10;
    }
  }

  // ── 2. Time-Series Trend Points (<=45 days daily, >45 days monthly) ─────
  const trendGranularity: "daily" | "monthly" =
    rangeDays <= 45 ? "daily" : "monthly";
  const bucketMap = new Map<
    string,
    { label: string; fullLabel: string; expense: number; income: number }
  >();

  if (trendGranularity === "daily") {
    const startCursor = parseRangeDayStart(new Date(effectiveStartMs));
    for (let i = 0; i < rangeDays && i < 60; i += 1) {
      const d = new Date(
        startCursor.getFullYear(),
        startCursor.getMonth(),
        startCursor.getDate() + i,
      );
      const key = getLocalDateKey(d);
      const shortLbl =
        rangeDays <= 10
          ? d.toLocaleDateString("en-US", { weekday: "short" })
          : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const fullLbl = d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      bucketMap.set(key, {
        label: shortLbl,
        fullLabel: fullLbl,
        expense: 0,
        income: 0,
      });
    }
    for (const tx of fullFiltered) {
      const dt = new Date(tx.occurredAt);
      if (Number.isNaN(dt.getTime())) continue;
      const key = getLocalDateKey(dt);
      let bucket = bucketMap.get(key);
      if (!bucket) {
        bucket = {
          label: dt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          fullLabel: dt.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          }),
          expense: 0,
          income: 0,
        };
        bucketMap.set(key, bucket);
      }
      if (tx.type === "expense") {
        bucket.expense = roundMoney(bucket.expense + tx.amount);
      } else {
        bucket.income = roundMoney(bucket.income + tx.amount);
      }
    }
  } else {
    const startCursor = new Date(effectiveStartMs);
    const endCursor = new Date(endMs);
    const monthSpan =
      (endCursor.getFullYear() - startCursor.getFullYear()) * 12 +
      (endCursor.getMonth() - startCursor.getMonth()) +
      1;

    if (monthSpan <= 36) {
      const cursor = new Date(
        startCursor.getFullYear(),
        startCursor.getMonth(),
        1,
      );
      const endMonthStart = new Date(
        endCursor.getFullYear(),
        endCursor.getMonth(),
        1,
      );
      while (cursor <= endMonthStart) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
        bucketMap.set(key, {
          label: cursor.toLocaleDateString("en-US", { month: "short" }),
          fullLabel: cursor.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          }),
          expense: 0,
          income: 0,
        });
        cursor.setMonth(cursor.getMonth() + 1);
      }
      for (const tx of fullFiltered) {
        const dt = new Date(tx.occurredAt);
        if (Number.isNaN(dt.getTime())) continue;
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
        let bucket = bucketMap.get(key);
        if (!bucket) {
          bucket = {
            label: dt.toLocaleDateString("en-US", { month: "short" }),
            fullLabel: dt.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            }),
            expense: 0,
            income: 0,
          };
          bucketMap.set(key, bucket);
        }
        if (tx.type === "expense") {
          bucket.expense = roundMoney(bucket.expense + tx.amount);
        } else {
          bucket.income = roundMoney(bucket.income + tx.amount);
        }
      }
    } else if (monthSpan <= 144) {
      // Long range (3-12 years): quarterly buckets preserving all empty quarters
      let qYear = startCursor.getFullYear();
      let qNum = Math.floor(startCursor.getMonth() / 3) + 1;
      const endYear = endCursor.getFullYear();
      const endQ = Math.floor(endCursor.getMonth() / 3) + 1;
      while (qYear < endYear || (qYear === endYear && qNum <= endQ)) {
        const key = `${qYear}-Q${qNum}`;
        bucketMap.set(key, {
          label: `Q${qNum} '${String(qYear).slice(-2)}`,
          fullLabel: `Q${qNum} ${qYear}`,
          expense: 0,
          income: 0,
        });
        qNum += 1;
        if (qNum > 4) {
          qNum = 1;
          qYear += 1;
        }
      }
      for (const tx of fullFiltered) {
        const dt = new Date(tx.occurredAt);
        if (Number.isNaN(dt.getTime())) continue;
        const yr = dt.getFullYear();
        const q = Math.floor(dt.getMonth() / 3) + 1;
        const key = `${yr}-Q${q}`;
        let bucket = bucketMap.get(key);
        if (!bucket) {
          bucket = {
            label: `Q${q} '${String(yr).slice(-2)}`,
            fullLabel: `Q${q} ${yr}`,
            expense: 0,
            income: 0,
          };
          bucketMap.set(key, bucket);
        }
        if (tx.type === "expense") {
          bucket.expense = roundMoney(bucket.expense + tx.amount);
        } else {
          bucket.income = roundMoney(bucket.income + tx.amount);
        }
      }
    } else {
      // Very long range (>12 years): yearly buckets preserving all empty years
      for (let yr = startCursor.getFullYear(); yr <= endCursor.getFullYear(); yr += 1) {
        const key = String(yr);
        bucketMap.set(key, {
          label: key,
          fullLabel: key,
          expense: 0,
          income: 0,
        });
      }
      for (const tx of fullFiltered) {
        const dt = new Date(tx.occurredAt);
        if (Number.isNaN(dt.getTime())) continue;
        const key = String(dt.getFullYear());
        let bucket = bucketMap.get(key);
        if (!bucket) {
          bucket = { label: key, fullLabel: key, expense: 0, income: 0 };
          bucketMap.set(key, bucket);
        }
        if (tx.type === "expense") {
          bucket.expense = roundMoney(bucket.expense + tx.amount);
        } else {
          bucket.income = roundMoney(bucket.income + tx.amount);
        }
      }
    }
  }

  const trendPoints: StatsTrendPoint[] = Array.from(bucketMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, val]) => ({
      dateKey,
      label: val.label,
      fullLabel: val.fullLabel,
      expense: val.expense,
      income: val.income,
    }));

  // ── 3. Category Breakdown ────────────────────────────────────────────────
  const hasAnyExpenseInScope = assetScoped.some((tx) => tx.type === "expense");
  const selectedCategoryType: TransactionType | null = (() => {
    if (filters.categoryId === "all") return null;
    if (
      getCategoriesByType("income", customCategories).some(
        (c) => c.id === filters.categoryId,
      )
    ) {
      return "income";
    }
    if (
      getCategoriesByType("expense", customCategories).some(
        (c) => c.id === filters.categoryId,
      )
    ) {
      return "expense";
    }
    return null;
  })();

  const categoryBreakdownType: TransactionType =
    filters.typeFilter === "income"
      ? "income"
      : filters.typeFilter === "expense"
        ? "expense"
        : selectedCategoryType ?? (hasAnyExpenseInScope ? "expense" : "income");

  const catTotals = new Map<string, { total: number; count: number }>();
  let catDenominator = 0;
  for (const tx of assetScoped) {
    if (tx.type !== categoryBreakdownType) continue;
    catDenominator = roundMoney(catDenominator + tx.amount);
    const entry = catTotals.get(tx.categoryId) ?? { total: 0, count: 0 };
    entry.total = roundMoney(entry.total + tx.amount);
    entry.count += 1;
    catTotals.set(tx.categoryId, entry);
  }

  const categoryBreakdown: StatsCategoryItem[] = Array.from(catTotals.entries())
    .map(([categoryId, data]) => {
      const meta = getCategoryById(
        categoryId,
        categoryBreakdownType,
        customCategories,
      );
      return {
        categoryId,
        type: categoryBreakdownType,
        name: meta.label,
        color: meta.color,
        icon: meta.icon,
        customIconUri: meta.customImageUri,
        categoryMeta: meta,
        total: data.total,
        percentage:
          catDenominator > 0
            ? Math.round((data.total / catDenominator) * 1000) / 10
            : 0,
        count: data.count,
      };
    })
    .sort((a, b) => b.total - a.total);

  // ── 4. Asset & Payment Method Breakdown ──────────────────────────────────
  const assetAgg = new Map<
    string,
    { spent: number; income: number; count: number }
  >();
  for (const tx of typeAndSearchScoped) {
    if (filters.categoryId !== "all" && tx.categoryId !== filters.categoryId) {
      continue;
    }
    const entry = assetAgg.get(tx.assetId) ?? { spent: 0, income: 0, count: 0 };
    if (tx.type === "expense") {
      entry.spent = roundMoney(entry.spent + tx.amount);
    } else {
      entry.income = roundMoney(entry.income + tx.amount);
    }
    entry.count += 1;
    assetAgg.set(tx.assetId, entry);
  }

  const assetMetricFor = (s: number, inc: number) =>
    filters.typeFilter === "income"
      ? inc
      : filters.typeFilter === "expense"
        ? s
        : roundMoney(s + inc);

  const rawAssetList = Array.from(assetAgg.entries()).map(([assetId, agg]) => {
    const asset = assetMap.get(assetId);
    const theme = asset ? WALLET_THEMES[asset.themeId] : null;
    const activeAmount = assetMetricFor(agg.spent, agg.income);
    return {
      assetId,
      assetName: asset?.name ?? "Deleted Account",
      assetType: asset?.type ?? ("unknown" as const),
      themeId: asset?.themeId ?? "appleTitanium",
      color: theme?.swatchColor ?? "#007AFF",
      spent: agg.spent,
      income: agg.income,
      activeAmount,
      count: agg.count,
    };
  });
  const totalAssetActive = rawAssetList.reduce(
    (sum, item) => sum + item.activeAmount,
    0,
  );
  const assetBreakdown: StatsAssetBreakdownItem[] = rawAssetList
    .map((item) => ({
      ...item,
      sharePct:
        totalAssetActive > 0
          ? Math.round((item.activeAmount / totalAssetActive) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.activeAmount - a.activeAmount);

  const pmAgg = new Map<
    PaymentMethodId | "unspecified",
    { spent: number; income: number; count: number }
  >();
  for (const tx of fullFiltered) {
    const methodKey = tx.paymentMethod ?? "unspecified";
    const entry = pmAgg.get(methodKey) ?? { spent: 0, income: 0, count: 0 };
    if (tx.type === "expense") {
      entry.spent = roundMoney(entry.spent + tx.amount);
    } else {
      entry.income = roundMoney(entry.income + tx.amount);
    }
    entry.count += 1;
    pmAgg.set(methodKey, entry);
  }

  const rawPmList = Array.from(pmAgg.entries()).map(([method, agg]) => ({
    method,
    label:
      method === "unspecified" ? "Other / Unset" : getPaymentMethodLabel(method),
    spent: agg.spent,
    income: agg.income,
    activeAmount: assetMetricFor(agg.spent, agg.income),
    count: agg.count,
  }));
  const totalPmActive = rawPmList.reduce(
    (sum, item) => sum + item.activeAmount,
    0,
  );
  const paymentMethodBreakdown: StatsPaymentBreakdownItem[] = rawPmList
    .map((item) => ({
      ...item,
      sharePct:
        totalPmActive > 0
          ? Math.round((item.activeAmount / totalPmActive) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.activeAmount - a.activeAmount);

  // ── 5. Smart Highlights ──────────────────────────────────────────────────
  let topMerchant: { name: string; amount: number; count: number } | null = null;
  for (const [name, val] of merchantTotals.entries()) {
    if (!topMerchant || val.amount > topMerchant.amount) {
      topMerchant = { name, amount: val.amount, count: val.count };
    }
  }

  const filteredCatCounts = new Map<
    string,
    { categoryId: string; type: TransactionType; total: number; count: number }
  >();
  let filteredCatExpenseTotal = 0;
  let filteredCatIncomeTotal = 0;
  for (const tx of fullFiltered) {
    if (tx.type === "expense") {
      filteredCatExpenseTotal = roundMoney(filteredCatExpenseTotal + tx.amount);
    } else {
      filteredCatIncomeTotal = roundMoney(filteredCatIncomeTotal + tx.amount);
    }
    const key = `${tx.type}:${tx.categoryId}`;
    const entry = filteredCatCounts.get(key) ?? {
      categoryId: tx.categoryId,
      type: tx.type,
      total: 0,
      count: 0,
    };
    entry.total = roundMoney(entry.total + tx.amount);
    entry.count += 1;
    filteredCatCounts.set(key, entry);
  }

  const topFilteredCat =
    filteredCatCounts.size > 0
      ? Array.from(filteredCatCounts.values()).sort((a, b) => {
          if (b.count !== a.count) return b.count - a.count;
          return b.total - a.total;
        })[0]
      : null;

  const topCatByFrequency = topFilteredCat
    ? (() => {
        const denom =
          topFilteredCat.type === "expense"
            ? filteredCatExpenseTotal
            : filteredCatIncomeTotal;
        const meta = getCategoryById(
          topFilteredCat.categoryId,
          topFilteredCat.type,
          customCategories,
        );
        return {
          categoryId: topFilteredCat.categoryId,
          name: meta.label,
          count: topFilteredCat.count,
          total: topFilteredCat.total,
          percentage:
            denom > 0
              ? Math.round((topFilteredCat.total / denom) * 1000) / 10
              : 0,
          categoryMeta: meta,
        };
      })()
    : null;

  const highlights: StatsHighlights = {
    highestExpense,
    topMerchant,
    mostFrequentCategory: topCatByFrequency
      ? {
          categoryId: topCatByFrequency.categoryId,
          name: topCatByFrequency.name,
          count: topCatByFrequency.count,
          total: topCatByFrequency.total,
          percentage: topCatByFrequency.percentage,
          categoryMeta: topCatByFrequency.categoryMeta,
        }
      : null,
    activeSpendDays: activeSpendDaysSet.size,
  };

  // ── 6. Sorted Hydrated Transactions List ─────────────────────────────────
  const sorted = [...fullFiltered].sort((a, b) => {
    switch (filters.sortBy) {
      case "oldest": {
        const diff =
          new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime();
        return diff !== 0 ? diff : a.createdAt.localeCompare(b.createdAt);
      }
      case "highest":
        return b.amount - a.amount;
      case "lowest":
        return a.amount - b.amount;
      case "newest":
      default: {
        const diff =
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
    }
  });

  const transactions: StatsTransactionItem[] = sorted.map((tx) => ({
    ...tx,
    assetName: assetMap.get(tx.assetId)?.name ?? "Deleted Account",
    categoryMeta: getCategoryById(tx.categoryId, tx.type, customCategories),
  }));

  return {
    summary: {
      totalSpent,
      totalIncome,
      netSavings,
      savingsRatePct,
      avgDailySpend,
      transactionCount: fullFiltered.length,
      rangeDays,
      previousPeriodSpent,
      previousPeriodIncome,
      previousPeriodDeltaPct,
    },
    trendGranularity,
    trendPoints,
    categoryBreakdownType,
    categoryBreakdown,
    assetBreakdown,
    paymentMethodBreakdown,
    highlights,
    transactions,
  };
}

export function findDuplicateTransactionMatch(
  userId: string,
  candidate: {
    referenceId?: string;
    occurredAt: string;
    amount: number;
    title: string;
  },
): { isDuplicate: boolean; reason?: string; matchedTransactionId?: string } {
  const uid = assertUserId(userId);
  const db = getDatabase();

  const ref = candidate.referenceId?.trim();
  if (ref) {
    const refMatch = db.getFirstSync<{ id: string; title: string }>(
      `SELECT id, title FROM transactions WHERE user_id = ? AND reference_id = ? LIMIT 1`,
      [uid, ref],
    );
    if (refMatch) {
      return {
        isDuplicate: true,
        matchedTransactionId: refMatch.id,
        reason: `Matches existing Reference ID ${ref} (“${refMatch.title}”)`,
      };
    }
  }

  const datePrefix = candidate.occurredAt.slice(0, 10);
  const cleanAmount = roundMoney(candidate.amount);
  const normalizedTitle = candidate.title.trim().toLowerCase();

  const sameDayRows = db.getAllSync<{
    id: string;
    title: string;
    amount: number;
    occurred_at: string;
  }>(
    `SELECT id, title, amount, occurred_at FROM transactions
     WHERE user_id = ? AND substr(occurred_at, 1, 10) = ? AND ABS(amount - ?) < 0.01`,
    [uid, datePrefix, cleanAmount],
  );

  for (const row of sameDayRows) {
    const existingTitle = row.title.trim().toLowerCase();
    if (
      existingTitle === normalizedTitle ||
      existingTitle.includes(normalizedTitle) ||
      normalizedTitle.includes(existingTitle)
    ) {
      return {
        isDuplicate: true,
        matchedTransactionId: row.id,
        reason: `Matches existing transaction on ${datePrefix} (“${row.title}”)`,
      };
    }
  }

  return { isDuplicate: false };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function mapAiSessionRow(row: AiChatSessionRow): AiChatSessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    sessionDate: row.session_date,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount:
      typeof row.message_count === "number" ? row.message_count : undefined,
    lastMessagePreview: row.last_message_preview ?? undefined,
  };
}

function mapAiMessageRow(row: AiChatMessageRow) {
  return {
    id: row.id,
    sessionId: row.session_id,
    userId: row.user_id,
    role: row.role === "user" ? ("user" as const) : ("assistant" as const),
    text: row.text ?? "",
    attachments: parseJsonArray<ChatAttachment>(row.attachments_json),
    actionCard: parseJsonObject<AiActionCard>(row.action_card_json) ?? null,
    widgets: parseJsonArray<AiChartWidget>(row.widgets_json),
    createdAt: row.created_at,
  };
}

export function createAiChatSession(
  userId: string,
  title = "New Financial Chat",
): AiChatSessionRecord {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const now = new Date();
  const isoNow = now.toISOString();
  const sessionDate = getLocalDateKey(now);
  const id = createId("aisess");

  db.runSync(
    `INSERT INTO ai_chat_sessions (
      id, user_id, session_date, title, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [id, uid, sessionDate, title.trim() || "New Financial Chat", isoNow, isoNow],
  );

  return {
    id,
    userId: uid,
    sessionDate,
    title: title.trim() || "New Financial Chat",
    createdAt: isoNow,
    updatedAt: isoNow,
    messageCount: 0,
  };
}

export function getOrCreateDailyAiSession(userId: string): AiChatSessionRecord {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const todayKey = getLocalDateKey();

  const existing = db.getFirstSync<AiChatSessionRow>(
    `SELECT * FROM ai_chat_sessions
     WHERE user_id = ? AND session_date = ?
     ORDER BY updated_at DESC, created_at DESC
     LIMIT 1`,
    [uid, todayKey],
  );

  if (existing) {
    return mapAiSessionRow(existing);
  }
  return createAiChatSession(uid, "Today's Session");
}

export function getAiChatSessions(userId: string): AiChatSessionRecord[] {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<AiChatSessionRow>(
    `SELECT s.*,
      (SELECT COUNT(*) FROM ai_chat_messages m WHERE m.session_id = s.id AND m.user_id = s.user_id) AS message_count,
      (SELECT m2.text FROM ai_chat_messages m2 WHERE m2.session_id = s.id AND m2.user_id = s.user_id ORDER BY m2.created_at DESC LIMIT 1) AS last_message_preview
     FROM ai_chat_sessions s
     WHERE s.user_id = ?
     ORDER BY s.updated_at DESC, s.created_at DESC`,
    [uid],
  );
  return rows.map(mapAiSessionRow);
}

export function updateAiChatSessionTitle(
  userId: string,
  sessionId: string,
  title: string,
): void {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const cleanTitle = title.trim().slice(0, 72);
  if (!cleanTitle) return;
  db.runSync(
    `UPDATE ai_chat_sessions SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    [cleanTitle, new Date().toISOString(), sessionId, uid],
  );
}

function recordPendingAiUploadDeletionsSync(
  db: SQLite.SQLiteDatabase,
  userId: string,
  attachments: readonly Pick<ChatAttachment, "uri">[],
): void {
  const now = new Date().toISOString();
  for (const att of attachments) {
    if (!isManagedAiUploadUri(att.uri)) continue;
    db.runSync(
      `INSERT OR IGNORE INTO pending_ai_file_deletions (uri, user_id, created_at)
       VALUES (?, ?, ?)`,
      [att.uri, userId, now],
    );
  }
}

export async function cleanupPendingAiUploadFiles(
  userId: string,
): Promise<{ deletedCount: number; failedCount: number }> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<{ uri: string }>(
    `SELECT uri FROM pending_ai_file_deletions WHERE user_id = ?`,
    [uid],
  );
  if (rows.length === 0) {
    return { deletedCount: 0, failedCount: 0 };
  }

  const { deletedUris, failedUris } = await deleteAiUploadFiles(rows);
  if (deletedUris.length > 0) {
    db.withTransactionSync(() => {
      for (const uri of deletedUris) {
        db.runSync(
          `DELETE FROM pending_ai_file_deletions WHERE uri = ? AND user_id = ?`,
          [uri, uid],
        );
      }
    });
  }

  return {
    deletedCount: deletedUris.length,
    failedCount: failedUris.length,
  };
}

export async function deleteAiChatSession(
  userId: string,
  sessionId: string,
): Promise<{ deleted: boolean; pendingCleanupCount: number }> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  let deleted = false;

  db.withTransactionSync(() => {
    const msgRows = db.getAllSync<{ attachments_json: string | null }>(
      `SELECT attachments_json FROM ai_chat_messages WHERE session_id = ? AND user_id = ?`,
      [sessionId, uid],
    );
    const attachmentsToDelete: ChatAttachment[] = [];
    for (const r of msgRows) {
      attachmentsToDelete.push(
        ...parseJsonArray<ChatAttachment>(r.attachments_json),
      );
    }

    if (attachmentsToDelete.length > 0) {
      recordPendingAiUploadDeletionsSync(db, uid, attachmentsToDelete);
    }

    const res = db.runSync(
      `DELETE FROM ai_chat_sessions WHERE id = ? AND user_id = ?`,
      [sessionId, uid],
    );
    deleted = res.changes > 0;
  });

  const cleanup = await cleanupPendingAiUploadFiles(uid);
  return { deleted, pendingCleanupCount: cleanup.failedCount };
}

export function getAiChatMessages(userId: string, sessionId: string) {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<AiChatMessageRow>(
    `SELECT * FROM ai_chat_messages
     WHERE user_id = ? AND session_id = ?
     ORDER BY created_at ASC`,
    [uid, sessionId],
  );
  return rows.map(mapAiMessageRow);
}

export function insertAiChatMessage(
  userId: string,
  input: {
    id?: string;
    sessionId: string;
    role: "user" | "assistant";
    text: string;
    attachments?: ChatAttachment[];
    actionCard?: AiActionCard | null;
    widgets?: AiChartWidget[];
    createdAt?: string;
  },
) {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const id = input.id ?? createId("aimsg");
  const createdAt = input.createdAt ?? new Date().toISOString();
  const attachments = input.attachments ?? [];
  const widgets = input.widgets ?? [];

  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO ai_chat_messages (
        id, session_id, user_id, role, text, attachments_json, action_card_json, widgets_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.sessionId,
        uid,
        input.role,
        input.text,
        attachments.length > 0 ? JSON.stringify(attachments) : null,
        input.actionCard ? JSON.stringify(input.actionCard) : null,
        widgets.length > 0 ? JSON.stringify(widgets) : null,
        createdAt,
      ],
    );

    db.runSync(
      `UPDATE ai_chat_sessions SET updated_at = ? WHERE id = ? AND user_id = ?`,
      [createdAt, input.sessionId, uid],
    );
  });

  return {
    id,
    sessionId: input.sessionId,
    userId: uid,
    role: input.role,
    text: input.text,
    attachments,
    actionCard: input.actionCard ?? null,
    widgets,
    createdAt,
  };
}

export function updateAiChatMessage(
  userId: string,
  messageId: string,
  patch: {
    text?: string;
    actionCard?: AiActionCard | null;
    widgets?: AiChartWidget[];
  },
): void {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const existing = db.getFirstSync<AiChatMessageRow>(
    `SELECT * FROM ai_chat_messages WHERE id = ? AND user_id = ?`,
    [messageId, uid],
  );
  if (!existing) return;

  const nextText = patch.text !== undefined ? patch.text : existing.text;
  const nextActionCardJson =
    patch.actionCard !== undefined
      ? patch.actionCard
        ? JSON.stringify(patch.actionCard)
        : null
      : existing.action_card_json;
  const nextWidgetsJson =
    patch.widgets !== undefined
      ? patch.widgets.length > 0
        ? JSON.stringify(patch.widgets)
        : null
      : existing.widgets_json;

  db.runSync(
    `UPDATE ai_chat_messages
     SET text = ?, action_card_json = ?, widgets_json = ?
     WHERE id = ? AND user_id = ?`,
    [nextText, nextActionCardJson, nextWidgetsJson, messageId, uid],
  );
}

export async function clearAiChatSessionMessages(
  userId: string,
  sessionId: string,
): Promise<{ pendingCleanupCount: number }> {
  const uid = assertUserId(userId);
  const db = getDatabase();

  db.withTransactionSync(() => {
    const rows = db.getAllSync<{ attachments_json: string | null }>(
      `SELECT attachments_json FROM ai_chat_messages WHERE session_id = ? AND user_id = ?`,
      [sessionId, uid],
    );
    const attachmentsToDelete: ChatAttachment[] = [];
    for (const r of rows) {
      attachmentsToDelete.push(
        ...parseJsonArray<ChatAttachment>(r.attachments_json),
      );
    }
    if (attachmentsToDelete.length > 0) {
      recordPendingAiUploadDeletionsSync(db, uid, attachmentsToDelete);
    }
    db.runSync(
      `DELETE FROM ai_chat_messages WHERE session_id = ? AND user_id = ?`,
      [sessionId, uid],
    );
    db.runSync(
      `UPDATE ai_chat_sessions SET updated_at = ? WHERE id = ? AND user_id = ?`,
      [new Date().toISOString(), sessionId, uid],
    );
  });

  const cleanup = await cleanupPendingAiUploadFiles(uid);
  return { pendingCleanupCount: cleanup.failedCount };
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

// ── User Currency Settings & Safe Reset ──────────────────────────────────────

export interface UserCurrencySettings {
  userId: string;
  primaryCurrency: string;
  currencyConfirmed: boolean;
  hapticsEnabled: boolean;
  updatedAt: string;
}

interface UserSettingsRow {
  user_id: string;
  primary_currency: string;
  currency_confirmed: number;
  haptics_enabled?: number | null;
  updated_at: string;
}

function mapUserSettingsRow(row: UserSettingsRow): UserCurrencySettings {
  return {
    userId: row.user_id,
    primaryCurrency: row.primary_currency || "INR",
    currencyConfirmed: row.currency_confirmed === 1,
    // Null, missing, or unknown values default to ON (true)
    hapticsEnabled: row.haptics_enabled !== 0,
    updatedAt: row.updated_at,
  };
}

export function getOrInitUserCurrencySettings(
  userId: string,
  fallbackCurrency = "INR",
): UserCurrencySettings {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const existing = db.getFirstSync<UserSettingsRow>(
    `SELECT * FROM user_settings WHERE user_id = ?`,
    [uid],
  );
  if (existing) {
    return mapUserSettingsRow(existing);
  }

  const existingAsset = db.getFirstSync<{ currency: string }>(
    `SELECT currency FROM wallet_assets WHERE user_id = ? ORDER BY is_primary DESC, created_at ASC LIMIT 1`,
    [uid],
  );
  const existingTx = db.getFirstSync<{ id: string }>(
    `SELECT id FROM transactions WHERE user_id = ? LIMIT 1`,
    [uid],
  );

  const hasExistingRecords = Boolean(existingAsset) || Boolean(existingTx);
  const primaryCurrency =
    (existingAsset?.currency || fallbackCurrency || "INR")
      .trim()
      .toUpperCase() || "INR";
  const currencyConfirmed = hasExistingRecords ? 1 : 0;
  const now = new Date().toISOString();

  db.runSync(
    `INSERT INTO user_settings (user_id, primary_currency, currency_confirmed, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO NOTHING`,
    [uid, primaryCurrency, currencyConfirmed, now],
  );

  const inserted = db.getFirstSync<UserSettingsRow>(
    `SELECT * FROM user_settings WHERE user_id = ?`,
    [uid],
  );
  if (inserted) {
    return mapUserSettingsRow(inserted);
  }

  return {
    userId: uid,
    primaryCurrency,
    currencyConfirmed: currencyConfirmed === 1,
    hapticsEnabled: true,
    updatedAt: now,
  };
}

export function getUserHapticsEnabled(userId: string): boolean {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const row = db.getFirstSync<{ haptics_enabled?: number | null }>(
    `SELECT haptics_enabled FROM user_settings WHERE user_id = ?`,
    [uid],
  );
  if (!row) return true;
  return row.haptics_enabled !== 0;
}

export function updateUserHapticsEnabled(
  userId: string,
  enabled: boolean,
): boolean {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const now = new Date().toISOString();
  const flag = enabled ? 1 : 0;

  getOrInitUserCurrencySettings(uid);

  db.runSync(
    `INSERT INTO user_settings (user_id, primary_currency, currency_confirmed, haptics_enabled, updated_at)
     VALUES (?, 'INR', 0, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       haptics_enabled = excluded.haptics_enabled,
       updated_at = excluded.updated_at`,
    [uid, flag, now],
  );

  return enabled;
}

function readPriorHapticsEnabled(
  db: SQLite.SQLiteDatabase,
  uid: string,
): boolean {
  try {
    const prevRow = db.getFirstSync<{ haptics_enabled?: number | null }>(
      `SELECT haptics_enabled FROM user_settings WHERE user_id = ?`,
      [uid],
    );
    return prevRow ? prevRow.haptics_enabled !== 0 : true;
  } catch {
    return true;
  }
}

function readCommittedCurrencySettings(
  db: SQLite.SQLiteDatabase,
  uid: string,
  code: string,
  now: string,
  fallbackHapticsEnabled: boolean,
): UserCurrencySettings {
  try {
    const existingRow = db.getFirstSync<UserSettingsRow>(
      `SELECT * FROM user_settings WHERE user_id = ?`,
      [uid],
    );
    if (existingRow) {
      return mapUserSettingsRow(existingRow);
    }
  } catch {
    // Write/reset already committed; return the committed values below
  }
  return {
    userId: uid,
    primaryCurrency: code,
    currencyConfirmed: true,
    hapticsEnabled: fallbackHapticsEnabled,
    updatedAt: now,
  };
}

export function confirmUserInitialCurrency(
  userId: string,
  currencyCode: string,
): UserCurrencySettings {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const code = currencyCode.trim().toUpperCase() || "INR";
  const now = new Date().toISOString();
  const fallbackHaptics = readPriorHapticsEnabled(db, uid);

  db.runSync(
    `INSERT INTO user_settings (user_id, primary_currency, currency_confirmed, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       primary_currency = excluded.primary_currency,
       currency_confirmed = 1,
       updated_at = excluded.updated_at`,
    [uid, code, now],
  );

  return readCommittedCurrencySettings(db, uid, code, now, fallbackHaptics);
}

export function updateUserPrimaryCurrencyOnly(
  userId: string,
  newCurrencyCode: string,
): UserCurrencySettings {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const code = newCurrencyCode.trim().toUpperCase() || "INR";
  const now = new Date().toISOString();
  const fallbackHaptics = readPriorHapticsEnabled(db, uid);

  db.runSync(
    `INSERT INTO user_settings (user_id, primary_currency, currency_confirmed, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       primary_currency = excluded.primary_currency,
       currency_confirmed = 1,
       updated_at = excluded.updated_at`,
    [uid, code, now],
  );

  return readCommittedCurrencySettings(db, uid, code, now, fallbackHaptics);
}

export async function resetUserDataAndChangeCurrency(
  userId: string,
  newCurrencyCode: string,
): Promise<UserCurrencySettings> {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const code = newCurrencyCode.trim().toUpperCase() || "INR";
  const now = new Date().toISOString();
  const fallbackHaptics = readPriorHapticsEnabled(db, uid);

  const txAttachmentRows = db.getAllSync<{ attachments_json: string | null }>(
    `SELECT attachments_json FROM transactions WHERE user_id = ? AND attachments_json IS NOT NULL`,
    [uid],
  );
  const attachmentsToDelete: TransactionAttachment[] = [];
  for (const row of txAttachmentRows) {
    if (!row.attachments_json) continue;
    try {
      const parsed = JSON.parse(row.attachments_json);
      if (Array.isArray(parsed)) {
        attachmentsToDelete.push(...parsed);
      }
    } catch {
      // Ignore malformed attachment JSON during reset
    }
  }

  db.withTransactionSync(() => {
    db.runSync(`DELETE FROM transactions WHERE user_id = ?`, [uid]);
    db.runSync(`DELETE FROM asset_transfers WHERE user_id = ?`, [uid]);
    db.runSync(`DELETE FROM wallet_assets WHERE user_id = ?`, [uid]);
    db.runSync(`DELETE FROM tax_calculations WHERE user_id = ?`, [uid]);
    db.runSync(
      `INSERT INTO user_settings (user_id, primary_currency, currency_confirmed, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         primary_currency = excluded.primary_currency,
         currency_confirmed = 1,
         updated_at = excluded.updated_at`,
      [uid, code, now],
    );
  });

  if (attachmentsToDelete.length > 0) {
    await deleteLocalAttachmentFiles(attachmentsToDelete).catch(() => {});
  }

  const docDir = FileSystem.documentDirectory;
  if (docDir) {
    const safeUser = uid.replace(/[^a-zA-Z0-9_-]/g, "_");
    const dirsToRemove = [
      `${docDir}wealthflow/${uid}/`,
      `${docDir}wealthflow/${safeUser}/`,
      `${docDir}tx_attachments/${safeUser}/`,
    ];
    for (const dir of dirsToRemove) {
      await FileSystem.deleteAsync(dir, { idempotent: true }).catch(() => {});
    }
  }

  return readCommittedCurrencySettings(db, uid, code, now, fallbackHaptics);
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

// ── Tax Studio Queries, Persistence & FY Aggregation ──────────────────────────

export type TaxCalculatorType =
  | "salary"
  | "gst"
  | "freelance"
  | "capital_gains";

export interface TaxCalculationRecord {
  id: string;
  userId: string;
  title: string;
  calculatorType: TaxCalculatorType;
  financialYear: string;
  grossAmount: number;
  deductionsTotal: number;
  newRegimeTax: number;
  oldRegimeTax: number;
  recommendedRegime: string | null;
  payloadJson: string;
  createdAt: string;
}

export interface CreateTaxCalculationInput {
  title: string;
  calculatorType: TaxCalculatorType;
  financialYear?: string;
  grossAmount: number;
  deductionsTotal: number;
  newRegimeTax: number;
  oldRegimeTax: number;
  recommendedRegime?: string | null;
  payload: Record<string, unknown>;
}

export interface FinancialYearTaxPrefill {
  fyStart: string;
  fyEnd: string;
  transactionCount: number;
  salaryIncome: number;
  freelanceIncome: number;
  businessIncome: number;
  otherIncome: number;
  exemptGifts: number;
  totalIncome: number;
  rentPaid: number;
  healthInsurance: number;
  section80CInvestments: number;
  npsContribution: number;
  educationExpenses: number;
  eligibleTuitionExpenses: number;
  estimatedTaxPaid: number;
}

interface TaxCalculationRow {
  id: string;
  user_id: string;
  title: string;
  calculator_type: string;
  financial_year: string;
  gross_amount: number;
  deductions_total: number;
  new_regime_tax: number;
  old_regime_tax: number;
  recommended_regime: string | null;
  payload_json: string;
  created_at: string;
}

function normalizeTaxCalculatorType(raw: string): TaxCalculatorType {
  if (
    raw === "salary" ||
    raw === "gst" ||
    raw === "freelance" ||
    raw === "capital_gains"
  ) {
    return raw;
  }
  return "salary";
}

function mapTaxCalculationRow(row: TaxCalculationRow): TaxCalculationRecord {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    calculatorType: normalizeTaxCalculatorType(row.calculator_type),
    financialYear: row.financial_year || "2026-27",
    grossAmount: Number.isFinite(row.gross_amount) ? row.gross_amount : 0,
    deductionsTotal: Number.isFinite(row.deductions_total)
      ? row.deductions_total
      : 0,
    newRegimeTax: Number.isFinite(row.new_regime_tax) ? row.new_regime_tax : 0,
    oldRegimeTax: Number.isFinite(row.old_regime_tax) ? row.old_regime_tax : 0,
    recommendedRegime: row.recommended_regime ?? null,
    payloadJson: row.payload_json || "{}",
    createdAt: row.created_at,
  };
}

export function getTaxCalculations(userId: string): TaxCalculationRecord[] {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const rows = db.getAllSync<TaxCalculationRow>(
    `SELECT * FROM tax_calculations
     WHERE user_id = ?
     ORDER BY created_at DESC`,
    [uid],
  );
  return rows.map(mapTaxCalculationRow);
}

export function saveTaxCalculation(
  userId: string,
  input: CreateTaxCalculationInput,
): TaxCalculationRecord {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const id = createId("tax");
  const now = new Date().toISOString();
  const cleanTitle = input.title.trim() || "Tax Simulation";
  const fy = input.financialYear?.trim() || "2026-27";
  const payloadJson = JSON.stringify(input.payload ?? {});

  db.runSync(
    `INSERT INTO tax_calculations (
      id, user_id, title, calculator_type, financial_year,
      gross_amount, deductions_total, new_regime_tax, old_regime_tax,
      recommended_regime, payload_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      uid,
      cleanTitle,
      input.calculatorType,
      fy,
      roundMoney(Number.isFinite(input.grossAmount) ? input.grossAmount : 0),
      roundMoney(
        Number.isFinite(input.deductionsTotal) ? input.deductionsTotal : 0,
      ),
      roundMoney(Number.isFinite(input.newRegimeTax) ? input.newRegimeTax : 0),
      roundMoney(Number.isFinite(input.oldRegimeTax) ? input.oldRegimeTax : 0),
      input.recommendedRegime ?? null,
      payloadJson,
      now,
    ],
  );

  const inserted = db.getFirstSync<TaxCalculationRow>(
    `SELECT * FROM tax_calculations WHERE id = ? AND user_id = ?`,
    [id, uid],
  );
  if (!inserted) {
    throw new Error("Failed to read saved tax calculation.");
  }
  return mapTaxCalculationRow(inserted);
}

export function deleteTaxCalculation(userId: string, id: string): boolean {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const result = db.runSync(
    `DELETE FROM tax_calculations WHERE id = ? AND user_id = ?`,
    [id, uid],
  );
  return result.changes > 0;
}

/**
 * Aggregates real SQLite income and potentially deductible expenses within
 * [fyStart, fyEnd] for the "Sync from My Records" button and live Tax Hub estimate.
 */
export function getFinancialYearTaxPrefill(
  userId: string,
  fyStart: string,
  fyEnd: string,
): FinancialYearTaxPrefill {
  const uid = assertUserId(userId);
  const db = getDatabase();
  const startMs = new Date(fyStart).getTime();
  const endMs = new Date(fyEnd).getTime();

  const rows = db.getAllSync<{
    type: string;
    amount: number;
    category_id: string;
    title: string;
    notes: string | null;
    tags_json: string | null;
    occurred_at: string;
  }>(
    `SELECT type, amount, category_id, title, notes, tags_json, occurred_at
     FROM transactions
     WHERE user_id = ?`,
    [uid],
  );

  let transactionCount = 0;
  let salaryIncome = 0;
  let freelanceIncome = 0;
  let businessIncome = 0;
  let otherIncome = 0;
  let exemptGifts = 0;
  let rentPaid = 0;
  let healthInsurance = 0;
  let section80CInvestments = 0;
  let npsContribution = 0;
  let educationExpenses = 0;
  let eligibleTuitionExpenses = 0;
  let estimatedTaxPaid = 0;

  for (const row of rows) {
    const ms = new Date(row.occurred_at).getTime();
    if (!Number.isFinite(ms) || ms < startMs || ms > endMs) {
      continue;
    }

    const amt = Number.isFinite(row.amount) && row.amount > 0 ? row.amount : 0;
    if (amt <= 0) continue;

    transactionCount += 1;
    const catId = row.category_id;
    const textBlob = `${row.title ?? ""} ${row.notes ?? ""} ${row.tags_json ?? ""}`.toLowerCase();

    if (row.type === "income") {
      if (catId === "salary") {
        salaryIncome += amt;
      } else if (catId === "freelance") {
        freelanceIncome += amt;
      } else if (catId === "business") {
        businessIncome += amt;
      } else if (catId === "parents_family") {
        // Monetary gifts from parents/lineal ascendants are exempt u/s 56(2)(x)
        exemptGifts += amt;
      } else if (
        catId === "investment_return" ||
        catId === "stipend_scholarship" ||
        catId === "refund" ||
        catId === "allowance" ||
        catId === "other_income" ||
        catId === "gift_other"
      ) {
        otherIncome += amt;
      } else {
        otherIncome += amt;
      }
      continue;
    }

    if (row.type === "expense") {
      if (catId === "rent_housing") {
        rentPaid += amt;
      } else if (catId === "health_medical") {
        if (
          textBlob.includes("insurance") ||
          textBlob.includes("mediclaim") ||
          textBlob.includes("80d") ||
          textBlob.includes("health policy") ||
          textBlob.includes("preventive") ||
          textBlob.includes("checkup")
        ) {
          healthInsurance += amt;
        }
      } else if (catId === "investments") {
        if (textBlob.includes("nps") || textBlob.includes("80ccd")) {
          npsContribution += amt;
        } else if (
          textBlob.includes("ppf") ||
          textBlob.includes("epf") ||
          textBlob.includes("elss") ||
          textBlob.includes("lic") ||
          textBlob.includes("nsc") ||
          textBlob.includes("scss") ||
          textBlob.includes("sukanya") ||
          textBlob.includes("ssy") ||
          textBlob.includes("tax saver") ||
          textBlob.includes("tax-saver") ||
          textBlob.includes("tax saving") ||
          textBlob.includes("80c") ||
          textBlob.includes("ulip") ||
          textBlob.includes("life insurance") ||
          textBlob.includes("provident")
        ) {
          section80CInvestments += amt;
        }
      } else if (catId === "education" || catId === "books_supplies") {
        educationExpenses += amt;
        if (
          catId === "education" &&
          (textBlob.includes("tuition") ||
            textBlob.includes("school fee") ||
            textBlob.includes("college fee") ||
            textBlob.includes("university fee") ||
            textBlob.includes("80c"))
        ) {
          eligibleTuitionExpenses += amt;
        }
      }

      if (
        textBlob.includes("tds") ||
        textBlob.includes("income tax") ||
        textBlob.includes("advance tax")
      ) {
        estimatedTaxPaid += amt;
      }
    }
  }

  const totalIncome = roundMoney(
    salaryIncome + freelanceIncome + businessIncome + otherIncome,
  );

  return {
    fyStart,
    fyEnd,
    transactionCount,
    salaryIncome: round2Safe(salaryIncome),
    freelanceIncome: round2Safe(freelanceIncome),
    businessIncome: round2Safe(businessIncome),
    otherIncome: round2Safe(otherIncome),
    exemptGifts: round2Safe(exemptGifts),
    totalIncome,
    rentPaid: round2Safe(rentPaid),
    healthInsurance: round2Safe(healthInsurance),
    section80CInvestments: round2Safe(section80CInvestments),
    npsContribution: round2Safe(npsContribution),
    educationExpenses: round2Safe(educationExpenses),
    eligibleTuitionExpenses: round2Safe(eligibleTuitionExpenses),
    estimatedTaxPaid: round2Safe(estimatedTaxPaid),
  };
}

function round2Safe(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}
