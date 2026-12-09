import { File, Paths } from "expo-file-system";
import {
  copyAsync,
  deleteAsync,
  documentDirectory,
  makeDirectoryAsync,
} from "expo-file-system/legacy";
import { z } from "zod";

export const customCategoryFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a category name")
      .max(28, "Category name must be 28 characters or less"),
    type: z.enum(["expense", "income"]),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Select a valid color swatch"),
    iconSource: z.enum(["lucide", "image"]),
    iconName: z.string().optional(),
    customImageUri: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.iconSource === "lucide" && !data.iconName?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["iconName"],
        message: "Select an icon from the library",
      });
    }
    if (data.iconSource === "image" && !data.customImageUri?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["customImageUri"],
        message: "Upload a custom icon image",
      });
    }
  });

export type CustomCategoryFormInput = z.infer<typeof customCategoryFormSchema>;

function sanitizeScope(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export async function copyCategoryIconToDocuments(
  sourceUri: string,
  userId: string,
  categoryIdHint: string,
): Promise<string> {
  if (process.env.EXPO_OS === "web") return sourceUri;
  const safeUser = sanitizeScope(userId);
  const extMatch = sourceUri.toLowerCase().match(/\.([a-z0-9]+)(?:\?.*)?$/);
  const ext = extMatch?.[1] ?? "jpg";
  const fileName = `cat_${categoryIdHint}_${Date.now().toString(36)}.${ext}`;

  if (documentDirectory) {
    const dirUri = `${documentDirectory}category_icons/${safeUser}/`;
    const destUri = `${dirUri}${fileName}`;
    if (sourceUri.startsWith(dirUri)) return sourceUri;
    try {
      await makeDirectoryAsync(dirUri, { intermediates: true });
      await copyAsync({ from: sourceUri, to: destUri });
      return destUri;
    } catch {
      // Fallback below
    }
  }

  try {
    const file = new File(Paths.document, "category_icons", safeUser, fileName);
    file.parentDirectory.create({ intermediates: true, idempotent: true });
    new File(sourceUri).copy(file);
    return file.uri;
  } catch {
    return sourceUri;
  }
}

export async function deleteCategoryIconFile(uri?: string | null): Promise<void> {
  if (!uri || process.env.EXPO_OS === "web") return;
  if (!uri.includes("category_icons")) return;
  try {
    await deleteAsync(uri, { idempotent: true });
  } catch {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // Ignore cleanup error
    }
  }
}
