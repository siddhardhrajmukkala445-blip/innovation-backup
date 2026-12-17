import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import type { ApiErrorDetail, ApiErrorResponse } from '../types';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (req.file?.path) {
    try {
      fs.unlinkSync(req.file.path);
    } catch {
      // Ignore if already removed by service finally block
    }
  }
  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred.';
  let details: ApiErrorDetail[] | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed.';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.') || undefined,
      message: issue.message,
    }));
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    code = `UPLOAD_${err.code}`;
    message = err.message;
  } else if (err instanceof Error) {
    if (
      err.name === 'MongooseError' ||
      err.name === 'MongoNetworkError' ||
      err.message.includes('buffering timed out')
    ) {
      statusCode = 503;
      code = 'DATABASE_OFFLINE';
      message = 'Service temporarily unavailable (database offline).';
    } else if (err.name === 'ValidationError') {
      statusCode = 400;
      code = 'DATABASE_VALIDATION_ERROR';
      message = err.message;
    } else if (err.name === 'CastError') {
      statusCode = 400;
      code = 'INVALID_IDENTIFIER';
      message = 'Invalid identifier format.';
    } else if (env.NODE_ENV !== 'production') {
      message = err.message;
    }
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
    meta: {
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    },
  };

  return res.status(statusCode).json(body);
}
