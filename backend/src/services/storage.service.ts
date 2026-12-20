import path from "path";
import { mkdir } from "fs/promises";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { validationError } from "../utils/errors";
import { env } from "../config/env";

export type UploadFolder = "menus" | "qris" | "payment_proofs" | "refund_proofs";

export class StorageService {
  async processAndSave(buffer: Buffer, folder: UploadFolder) {
    if (buffer.length > env.UPLOAD_MAX_SIZE_MB * 1024 * 1024) {
      throw validationError([{ field: "file", message: "Ukuran file melebihi batas 5 MB" }]);
    }
    const { fileTypeFromBuffer } = await import("file-type");
    const type = await fileTypeFromBuffer(buffer);
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type.mime)) {
      throw validationError([{ field: "file", message: "File bukan gambar JPEG, PNG, atau WebP yang valid" }]);
    }

    const baseName = `${randomUUID()}.webp`;
    const root = folder === "menus"
      ? path.resolve(process.cwd(), "uploads/public/menus")
      : path.resolve(process.cwd(), `uploads/private/${folder}`);
    await mkdir(root, { recursive: true });
    const outputPath = path.join(root, baseName);

    let pipeline = sharp(buffer).rotate();
    if (folder === "qris") pipeline = pipeline.resize({ width: 1600, withoutEnlargement: true });
    else pipeline = pipeline.resize({ width: 1600, withoutEnlargement: true });
    await pipeline.webp({ quality: folder === "qris" ? 92 : 78 }).toFile(outputPath);

    let thumbnailUrl: string | undefined;
    if (folder === "menus") {
      const thumbName = `thumb_${baseName}`;
      await sharp(buffer).rotate().resize({ width: 320, height: 320, fit: "inside" })
        .webp({ quality: 72 }).toFile(path.join(root, thumbName));
      thumbnailUrl = `/uploads/public/menus/${thumbName}`;
    }
    return {
      url: folder === "menus"
        ? `/uploads/public/menus/${baseName}`
        : `/uploads/private/${folder}/${baseName}`,
      thumbnail_url: thumbnailUrl,
      filename: baseName,
      diskPath: outputPath
    };
  }
}
