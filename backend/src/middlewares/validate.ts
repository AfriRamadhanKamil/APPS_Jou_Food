import { ZodType } from "zod";
import { NextFunction, Request, Response } from "express";
import { validationError } from "../utils/errors";

export function validateBody(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message
      }));
      return next(validationError(errors));
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(validationError(result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "query",
        message: issue.message
      }))));
    }
    req.query = result.data as Request["query"];
    next();
  };
}

export function validateParams(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next(validationError(result.error.issues.map((issue) => ({
        field: issue.path.join(".") || "params",
        message: issue.message
      }))));
    }
    req.params = result.data as Request["params"];
    next();
  };
}
