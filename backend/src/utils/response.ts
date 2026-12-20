import { Response } from "express";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export function sendSuccess(
  res: Response,
  statusCode: number,
  message: string,
  data: unknown = {},
  meta?: PaginationMeta
) {
  return res.status(statusCode).json({
    success: true,
    status: "success",
    message,
    data,
    ...(meta ? { meta } : {})
  });
}
