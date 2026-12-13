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

export const MAX_TRANSACTION_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_TRANSACTION_ATTACHMENTS = 3;
export const MAX_TRANSACTION_NOTES_LENGTH = 1000;
export const MAX_TRANSACTION_TAGS = 10;

export const ALLOWED_TX_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
] as const;

export const ALLOWED_TX_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "text/csv",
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

export function normalizeTransactionMimeType(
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

export async function resolveAttachmentSize(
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
    // Fall back to modern File API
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

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

export const transactionAttachmentSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(["image", "file"]),
    uri: z.string().min(1, "Attachment URI is required"),
    name: z.string().min(1, "Attachment name is required"),
    mimeType: z.string().min(1, "Unsupported or unknown file type"),
    size: z
      .number()
      .nonnegative("File size must be non-negative")
      .max(MAX_TRANSACTION_FILE_SIZE_BYTES, "Each file must be 5 MB or less"),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "image") {
      const allowed = (
        ALLOWED_TX_IMAGE_MIME_TYPES as readonly string[]
      ).includes(data.mimeType);
      if (!allowed) {
        ctx.addIssue({
          code: "custom",
          path: ["mimeType"],
          message: "Unsupported image format. Use JPG, PNG, WebP, or HEIC.",
        });
      }
      return;
    }

    const allowed = (
      ALLOWED_TX_DOCUMENT_MIME_TYPES as readonly string[]
    ).includes(data.mimeType);
    if (!allowed) {
      ctx.addIssue({
        code: "custom",
        path: ["mimeType"],
        message: "Unsupported document format. Only PDF and CSV are allowed.",
      });
    }
  });

export type TransactionAttachment = z.infer<typeof transactionAttachmentSchema>;

export const paymentMethodSchema = z.enum([
  "upi",
  "card",
  "cash",
  "netbanking",
  "autodebit",
]);

export const transactionFormSchema = z.object({
  type: z.enum(["expense", "income"]),
  amount: z
    .number({ invalid_type_error: "Enter a valid amount" })
    .finite("Enter a valid amount")
    .positive("Amount must be greater than 0"),
  title: z
    .string()
    .trim()
    .min(1, "Enter a title or merchant name")
    .max(120, "Title must be 120 characters or less"),
  categoryId: z.string().min(1, "Select a category"),
  assetId: z.string().min(1, "Select a wallet card or account"),
  paymentMethod: paymentMethodSchema.optional().nullable(),
  occurredAt: z
    .string()
    .min(1, "Select a date")
    .refine(
      (val) => !Number.isNaN(new Date(val).getTime()),
      "Invalid transaction date",
    ),
  hasExplicitTime: z.boolean().default(false),
  notes: z
    .string()
    .trim()
    .max(MAX_TRANSACTION_NOTES_LENGTH, "Notes must be 1000 characters or less")
    .optional(),
  tags: z
    .array(z.string().trim().min(1).max(32))
    .max(MAX_TRANSACTION_TAGS, `Up to ${MAX_TRANSACTION_TAGS} tags allowed`)
    .default([]),
  attachments: z
    .array(transactionAttachmentSchema)
    .max(
      MAX_TRANSACTION_ATTACHMENTS,
      `Up to ${MAX_TRANSACTION_ATTACHMENTS} attachments allowed`,
    )
    .default([]),
});

export type TransactionFormInput = z.infer<typeof transactionFormSchema>;

function sanitizeScope(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Copies a validated picker/camera file into persistent `FileSystem.documentDirectory`
 * scoped under `tx_attachments/<userId>/`.
 */
export async function copyAttachmentToDocuments(
  attachment: TransactionAttachment,
  userId: string,
): Promise<TransactionAttachment> {
  if (process.env.EXPO_OS === "web") {
    return attachment;
  }

  const safeUser = sanitizeScope(userId);
  const safeName = sanitizeFileName(attachment.name);
  const destFileName = `${attachment.id}_${safeName}`;

  if (documentDirectory) {
    const dirUri = `${documentDirectory}tx_attachments/${safeUser}/`;
    const destUri = `${dirUri}${destFileName}`;

    if (attachment.uri.startsWith(dirUri)) {
      return attachment;
    }

    try {
      await makeDirectoryAsync(dirUri, { intermediates: true });
      await copyAsync({ from: attachment.uri, to: destUri });
      return { ...attachment, uri: destUri };
    } catch {
      // Fall through to modern File/Directory copy
    }
  }

  try {
    const targetDir = new Directory(Paths.document, "tx_attachments", safeUser);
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
    // Fall through to stream/fetch byte copy for Android content:// or restricted URIs
  }

  try {
    const targetDir = new Directory(Paths.document, "tx_attachments", safeUser);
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
      const dirUri = `${documentDirectory}tx_attachments/${safeUser}/`;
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
      : new Error("Failed to save attachment to app storage.");
  }
}

export function isManagedDocumentAttachmentUri(uri: string): boolean {
  if (!uri) return false;
  if (documentDirectory && uri.startsWith(`${documentDirectory}tx_attachments/`)) {
    return true;
  }
  try {
    const baseDocUri = Paths.document.uri;
    return uri.startsWith(baseDocUri) && uri.includes("tx_attachments");
  } catch {
    return uri.includes("tx_attachments");
  }
}

/**
 * Deletes local attachment files stored in `FileSystem.documentDirectory`.
 * Never throws if a file was already removed.
 */
export async function deleteLocalAttachmentFiles(
  attachments: readonly { uri: string }[],
): Promise<void> {
  if (process.env.EXPO_OS === "web" || attachments.length === 0) return;

  for (const att of attachments) {
    if (!att.uri || !isManagedDocumentAttachmentUri(att.uri)) continue;
    try {
      await deleteAsync(att.uri, { idempotent: true });
    } catch {
      try {
        const file = new File(att.uri);
        if (file.exists) {
          file.delete();
        }
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
