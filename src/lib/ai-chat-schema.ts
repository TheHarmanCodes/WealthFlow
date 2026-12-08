import { File } from "expo-file-system";
import { getInfoAsync } from "expo-file-system/legacy";
import { z } from "zod";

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
    text: z.string().trim().max(MAX_MESSAGE_LENGTH, "Message is too long").default(""),
    attachments: z.array(chatAttachmentSchema).max(4, "Attach up to 4 files per message").default([]),
  })
  .refine((data) => data.text.length > 0 || data.attachments.length > 0, {
    message: "Enter a message or attach a file",
  });

export const reportSummaryItemSchema = z.object({
  category: z.string(),
  percentage: z.string(),
  amount: z.string(),
  color: z.string(),
});

export const reportPreviewSchema = z.object({
  title: z.string(),
  period: z.string(),
  totalAmount: z.string(),
  items: z.array(reportSummaryItemSchema),
  note: z.string().optional(),
});

export const chatMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["user", "assistant"]),
  text: z.string(),
  createdAt: z.number(),
  attachments: z.array(chatAttachmentSchema).default([]),
  reportPreview: reportPreviewSchema.optional(),
});

export type ChatAttachment = z.infer<typeof chatAttachmentSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type ReportPreviewData = z.infer<typeof reportPreviewSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
