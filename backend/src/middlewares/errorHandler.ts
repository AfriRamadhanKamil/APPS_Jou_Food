import { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { AppError } from "../utils/errors";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  if (!(err instanceof AppError)) {
    req.log?.error({ err, request_id: req.requestId }, "Unhandled backend error");
  }
  const appError = err instanceof AppError
    ? err
    : new AppError(500, "Terjadi kesalahan internal");

  return res.status(appError.statusCode).json({
    success: false,
    status: "error",
    message: appError.message,
    data: {},
    ...(appError.errors ? { errors: appError.errors } : {}),
    ...(env.NODE_ENV === "development" && err instanceof Error
      ? { stack: err.stack }
      : {})
  });
}
