import { Directory, File, Paths } from "expo-file-system";
import {
  copyAsync,
  deleteAsync,
  documentDirectory,
  getInfoAsync,
  makeDirectoryAsync,
  readAsStringAsync,
  writeAsStringAsync,
} from "expo-file-system/legacy";
import { z } from "zod";
import type { PaymentMethodId, TransactionType } from "./categories";
import type { TransactionAttachment } from "./transaction-schema";

export const MAX_AI_ATTACHMENTS = 3;
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MESSAGE_LENGTH = 2000;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
] as const;

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "text/csv",
] as const;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_DOCUMENT_MIME_TYPES,
] as const;

const MIME_ALIAS_MAP: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/heif": "image/heic",
  "text/comma-separated-values": "text/csv",
  "application/csv": "text/csv",
  "application/x-csv": "text/csv",
  "application/x-pdf": "application/pdf",
};

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  pdf: "application/pdf",
  csv: "text/csv",
};

export function normalizeMimeType(
  rawMimeType?: string | null,
  fileName?: string | null,
  uri?: string | null,
): string {
  const cleaned = rawMimeType?.trim().toLowerCase();
  if (cleaned) {
    return MIME_ALIAS_MAP[cleaned] ?? cleaned;
  }

  const candidate = fileName || uri || "";
  const match = candidate.toLowerCase().match(/\.([a-z0-9]+)(?:\?.*)?$/);
  const ext = match?.[1];
  if (ext && EXTENSION_MIME_MAP[ext]) {
    return EXTENSION_MIME_MAP[ext];
  }

  return "";
}

export async function resolvePickerAssetSize(
  uri: string,
  reportedSize?: number | null,
): Promise<number> {
  if (
    typeof reportedSize === "number" &&
    Number.isFinite(reportedSize) &&
    reportedSize >= 0
  ) {
    return reportedSize;
  }

  try {
    const info = await getInfoAsync(uri);
    if (info.exists && typeof info.size === "number" && info.size >= 0) {
      return info.size;
    }
  } catch {
    // Fall through to modern File API check
  }

  try {
    const file = new File(uri);
    if (file.exists && typeof file.size === "number" && file.size >= 0) {
      return file.size;
    }
  } catch {
    // Unable to resolve size
  }

  return 0;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

function sanitizeScope(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function isManagedAiUploadUri(uri: string): boolean {
  return uri.includes("/ai-uploads/") || uri.includes("ai-uploads");
}

/**
 * Copies a picked image/PDF/CSV into persistent `${FileSystem.documentDirectory}wealthflow/${userId}/ai-uploads/`.
 */
export async function copyAiAttachmentToUploads(
  attachment: ChatAttachment,
  userId: string,
): Promise<ChatAttachment> {
  if (process.env.EXPO_OS === "web") {
    return attachment;
  }

  const safeUser = sanitizeScope(userId);
  const safeName = sanitizeFileName(attachment.name);
  const destFileName = `${attachment.id}_${safeName}`;

  if (documentDirectory) {
    const dirUri = `${documentDirectory}wealthflow/${safeUser}/ai-uploads/`;
    const destUri = `${dirUri}${destFileName}`;

    if (attachment.uri.startsWith(dirUri)) {
      return attachment;
    }

    try {
      await makeDirectoryAsync(dirUri, { intermediates: true });
      await copyAsync({ from: attachment.uri, to: destUri });
      return { ...attachment, uri: destUri };
    } catch {
      // Fall through to modern Directory/File API
    }
  }

  try {
    const targetDir = new Directory(
      Paths.document,
      "wealthflow",
      safeUser,
      "ai-uploads",
    );
    targetDir.create({ intermediates: true, idempotent: true });
    const destFile = new File(targetDir, destFileName);
    if (
      attachment.uri === destFile.uri ||
      attachment.uri.startsWith(targetDir.uri)
    ) {
      return attachment;
    }
    const sourceFile = new File(attachment.uri);
    await sourceFile.copy(destFile);
    return { ...attachment, uri: destFile.uri };
  } catch {
    // Fall through to stream/fetch byte copy for Android content:// or restricted cache URIs
  }

  try {
    const targetDir = new Directory(
      Paths.document,
      "wealthflow",
      safeUser,
      "ai-uploads",
    );
    targetDir.create({ intermediates: true, idempotent: true });
    const destFile = new File(targetDir, destFileName);
    const res = await fetch(attachment.uri);
    if (!res.ok) {
      throw new Error(`Could not read selected file (${res.status}).`);
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    destFile.create({ intermediates: true, overwrite: true });
    await destFile.write(bytes);
    return { ...attachment, uri: destFile.uri };
  } catch (fetchErr) {
    if (documentDirectory) {
      const dirUri = `${documentDirectory}wealthflow/${safeUser}/ai-uploads/`;
      const destUri = `${dirUri}${destFileName}`;
      const base64 = await readAsStringAsync(attachment.uri, {
        encoding: "base64",
      });
      await makeDirectoryAsync(dirUri, { intermediates: true });
      await writeAsStringAsync(destUri, base64, { encoding: "base64" });
      return { ...attachment, uri: destUri };
    }
    throw fetchErr instanceof Error
      ? fetchErr
      : new Error("Failed to store uploaded file in app directory.");
  }
}

export interface DeleteAiUploadFilesResult {
  deletedUris: string[];
  failedUris: string[];
}

export async function deleteAiUploadFiles(
  attachments: readonly Pick<ChatAttachment, "uri">[],
): Promise<DeleteAiUploadFilesResult> {
  const deletedUris: string[] = [];
  const failedUris: string[] = [];

  if (attachments.length === 0) {
    return { deletedUris, failedUris };
  }

  if (process.env.EXPO_OS === "web") {
    return {
      deletedUris: attachments.map((a) => a.uri),
      failedUris,
    };
  }

  await Promise.all(
    attachments.map(async (att) => {
      if (!isManagedAiUploadUri(att.uri)) {
        deletedUris.push(att.uri);
        return;
      }

      try {
        await deleteAsync(att.uri, { idempotent: true });
        deletedUris.push(att.uri);
      } catch {
        // Only treat as cleaned up if we can confirm the file is absent on disk
        try {
          const info = await getInfoAsync(att.uri);
          if (!info.exists) {
            deletedUris.push(att.uri);
          } else {
            failedUris.push(att.uri);
          }
        } catch {
          failedUris.push(att.uri);
        }
      }
    }),
  );

  return { deletedUris, failedUris };
}

export type GeminiAttachmentPayload =
  | {
      kind: "inlineData";
      name: string;
      mimeType: string;
      base64Data: string;
    }
  | {
      kind: "text";
      name: string;
      mimeType: string;
      textContent: string;
    };

export async function readAiAttachmentPayload(
  attachment: ChatAttachment,
): Promise<GeminiAttachmentPayload> {
  if (attachment.mimeType === "text/csv") {
    try {
      const textContent = await readAsStringAsync(attachment.uri, {
        encoding: "utf8",
      });
      return {
        kind: "text",
        name: attachment.name,
        mimeType: attachment.mimeType,
        textContent,
      };
    } catch {
      const file = new File(attachment.uri);
      const textContent = await file.text();
      return {
        kind: "text",
        name: attachment.name,
        mimeType: attachment.mimeType,
        textContent,
      };
    }
  }

  try {
    const base64Data = await readAsStringAsync(attachment.uri, {
      encoding: "base64",
    });
    return {
      kind: "inlineData",
      name: attachment.name,
      mimeType: attachment.mimeType,
      base64Data,
    };
  } catch {
    const file = new File(attachment.uri);
    const base64Data = await file.base64();
    return {
      kind: "inlineData",
      name: attachment.name,
      mimeType: attachment.mimeType,
      base64Data,
    };
  }
}

export const chatAttachmentSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(["image", "file"]),
    uri: z.string().min(1, "Attachment URI is required"),
    name: z.string().min(1, "Attachment name is required"),
    mimeType: z.string().min(1, "Unsupported or unknown file type"),
    size: z
      .number()
      .nonnegative("File size must be non-negative")
      .max(MAX_FILE_SIZE_BYTES, "File size must be 5 MB or less"),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "image") {
      const allowed = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(
        data.mimeType,
      );
      if (!allowed) {
        ctx.addIssue({
          code: "custom",
          path: ["mimeType"],
          message: "Unsupported image type. Use JPG, PNG, WebP, or HEIC.",
        });
      }
      return;
    }

    const allowed = (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(
      data.mimeType,
    );
    if (!allowed) {
      ctx.addIssue({
        code: "custom",
        path: ["mimeType"],
        message: "Unsupported document type. Only PDF and CSV are allowed.",
      });
    }
  });

export const sendMessageSchema = z
  .object({
    text: z
      .string()
      .trim()
      .max(MAX_MESSAGE_LENGTH, "Message is too long")
      .default(""),
    attachments: z
      .array(chatAttachmentSchema)
      .max(
        MAX_AI_ATTACHMENTS,
        `Attach up to ${MAX_AI_ATTACHMENTS} files per message`,
      )
      .default([]),
  })
  .refine((data) => data.text.length > 0 || data.attachments.length > 0, {
    message: "Enter a message or attach a file",
  });

export interface TransactionLineItem {
  name: string;
  qty: number;
  unitPrice: number;
  totalPrice: number;
}

export const transactionLineItemSchema = z.object({
  name: z.string().min(1),
  qty: z.number().finite().positive().default(1),
  unitPrice: z.number().finite().nonnegative().default(0),
  totalPrice: z.number().finite().nonnegative().default(0),
});

export type AiChartType = "bar" | "grouped_bar" | "line" | "donut" | "table";

export interface AiChartSeries {
  name: string;
  color: string;
  data: number[];
}

export interface AiChartTableRow {
  label: string;
  primary: string;
  secondary?: string;
  delta?: string;
  color?: string;
}

export interface AiChartWidget {
  id: string;
  chartType: AiChartType;
  title: string;
  subtitle?: string;
  currency?: string;
  labels: string[];
  series: AiChartSeries[];
  sliceColors?: string[];
  tableRows?: AiChartTableRow[];
}

export interface SingleTransactionDraft {
  type: TransactionType;
  amount: number;
  title: string;
  merchantName?: string;
  categoryId: string;
  assetId?: string;
  paymentMethod?: PaymentMethodId | null;
  occurredAt: string;
  hasExplicitTime?: boolean;
  notes?: string;
  tags?: string[];
  subTotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  lineItems?: TransactionLineItem[];
  sourceType: "ai_receipt" | "ai_statement" | "manual";
  referenceId?: string;
  attachments?: TransactionAttachment[];
}

export interface SingleTransactionActionCard {
  kind: "single_transaction";
  id: string;
  status: "pending" | "saved" | "dismissed";
  savedTransactionId?: string;
  draft: SingleTransactionDraft;
}

export interface StatementQueueItem {
  id: string;
  type: TransactionType;
  amount: number;
  title: string;
  merchantName?: string;
  categoryId: string;
  paymentMethod?: PaymentMethodId | null;
  occurredAt: string;
  notes?: string;
  referenceId?: string;
  rawNarration?: string;
  needsReview: boolean;
  reviewReason?: string;
  isDuplicate: boolean;
  duplicateReason?: string;
  confidence?: "high" | "medium" | "low";
  status: "pending" | "added" | "skipped";
  savedTransactionId?: string;
}

export interface StatementSummaryMeta {
  debitCount: number;
  creditCount: number;
  totalDebits: number;
  totalCredits: number;
  periodLabel?: string;
}

export interface StatementReviewQueueActionCard {
  kind: "statement_review_queue";
  id: string;
  targetAssetId?: string;
  matchedBankHint?: string;
  statementSummary?: StatementSummaryMeta;
  activeIndex: number;
  items: StatementQueueItem[];
}

export interface UpdateTransactionFieldSnapshot {
  type: TransactionType;
  amount: number;
  title: string;
  categoryId: string;
  assetId: string;
  occurredAt: string;
  notes?: string;
}

export interface UpdateTransactionActionCard {
  kind: "update_transaction";
  id: string;
  transactionId: string;
  status: "pending" | "applied" | "cancelled";
  summaryLabel: string;
  before: UpdateTransactionFieldSnapshot;
  after: UpdateTransactionFieldSnapshot;
}

export interface DeleteTransactionCandidate {
  transactionId: string;
  title: string;
  merchantName?: string;
  categoryId: string;
  type: TransactionType;
  amount: number;
  occurredAt: string;
  assetId: string;
  assetName: string;
  currency: string;
  selected: boolean;
}

export interface DeleteTransactionsActionCard {
  kind: "delete_transactions";
  id: string;
  status: "pending" | "deleted" | "cancelled";
  reason?: string;
  items: DeleteTransactionCandidate[];
}

export type AiActionCard =
  | SingleTransactionActionCard
  | StatementReviewQueueActionCard
  | UpdateTransactionActionCard
  | DeleteTransactionsActionCard;

export interface AiChatSessionRecord {
  id: string;
  userId: string;
  sessionDate: string; // YYYY-MM-DD local date
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  lastMessagePreview?: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  role: "user" | "assistant";
  text: string;
  attachments: ChatAttachment[];
  actionCard?: AiActionCard | null;
  widgets: AiChartWidget[];
  createdAt: string;
}

export type ChatAttachment = z.infer<typeof chatAttachmentSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
