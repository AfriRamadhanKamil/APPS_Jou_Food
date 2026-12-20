import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function correlationId(req: Request, res: Response, next: NextFunction) {
  const supplied = req.headers["x-request-id"];
  const requestId = typeof supplied === "string" && supplied.trim()
    ? supplied.trim()
    : randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
