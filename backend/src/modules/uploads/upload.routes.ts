import { Router } from "express";
import path from "path";
import { stat } from "fs/promises";
import { authenticate, authorizeRoles } from "../../middlewares/auth";
import { uploadMemory } from "../../middlewares/upload";
import { StorageService, UploadFolder } from "../../services/storage.service";
import { sendSuccess } from "../../utils/response";
import { forbidden, unauthorized, validationError, notFound } from "../../utils/errors";
import { prisma } from "../../config/db";

export function createUploadsRouter() {
  const router = Router();
  const storage = new StorageService();

  router.post("/", authenticate, uploadMemory.single("file"), async (req, res, next) => {
    try {
      const folder = req.body.folder as UploadFolder;
      if (!["menus", "qris", "payment_proofs", "refund_proofs"].includes(folder)) {
        throw validationError([{ field: "folder", message: "Folder upload tidak valid" }]);
      }
      if (["menus", "qris", "refund_proofs"].includes(folder) && req.auth?.actorType !== "MERCHANT") {
        throw forbidden("Folder ini hanya boleh diunggah oleh merchant");
      }
      if (folder === "payment_proofs" && req.auth?.actorType !== "USER") {
        throw forbidden("Bukti bayar hanya boleh diunggah oleh customer");
      }
      if (!req.file) throw validationError([{ field: "file", message: "File wajib diunggah" }]);
      const result = await storage.processAndSave(req.file.buffer, folder);
      sendSuccess(res, 201, "File berhasil diunggah", {
        url: result.url,
        thumbnail_url: result.thumbnail_url
      });
    } catch (error) { next(error); }
  });

  router.get("/private/:folder/:filename", authenticate, async (req, res, next) => {
    try {
      const folder = String(req.params.folder);
      const filename = String(req.params.filename);
      if (!["qris", "payment_proofs", "refund_proofs"].includes(folder)) {
        throw notFound("File tidak ditemukan");
      }
      if (req.auth?.actorType === "MERCHANT" && folder === "qris") {
        const merchantId = req.auth.id;
        const merchant = await prisma.merchant.findFirst({
          where: { id: merchantId, qrisImageUrl: { contains: filename } },
          select: { id: true }
        });
        if (!merchant) throw forbidden("Anda tidak memiliki akses file QRIS");
      } else if (req.auth?.actorType === "USER" && (folder === "payment_proofs" || folder === "refund_proofs")) {
        const order = await prisma.order.findFirst({
          where: {
            userId: req.auth.id,
            OR: [
              { buktiBayarUrl: { contains: filename } },
              { refundProofUrl: { contains: filename } }
            ]
          },
          select: { id: true }
        });
        if (!order) throw forbidden("Anda bukan pemilik file pesanan");
      } else if (!["ADMIN", "MERCHANT"].includes(req.auth?.actorType ?? "") &&
                 req.auth?.actorType !== "ADMIN") {
        throw forbidden("Tidak memiliki akses file");
      }
      if (folder === "payment_proofs" || folder === "refund_proofs") {
        if (req.auth?.actorType === "MERCHANT") {
          const order = await prisma.order.findFirst({
            where: {
              merchantId: req.auth.id,
              OR: [
                { buktiBayarUrl: { contains: filename } },
                { refundProofUrl: { contains: filename } }
              ]
            },
            select: { id: true }
          });
          if (!order) throw forbidden("Pesanan bukan milik toko");
        }
      }
      const filePath = path.resolve(process.cwd(), "uploads/private", folder, filename);
      await stat(filePath);
      res.sendFile(filePath);
    } catch (error) { next(error); }
  });
  return router;
}
