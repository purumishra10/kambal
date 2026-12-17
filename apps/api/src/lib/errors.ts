import type { ErrorCode } from '@blanket-run/shared';

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function validationError(message: string, details?: Record<string, unknown>): ApiError {
  return new ApiError(400, 'VALIDATION', message, details);
}

export function unauthenticatedError(message = 'Authentication required'): ApiError {
  return new ApiError(401, 'UNAUTHENTICATED', message);
}

export function forbiddenError(message = 'You do not have permission for this action'): ApiError {
  return new ApiError(403, 'FORBIDDEN', message);
}

export function notFoundError(message = 'Resource not found'): ApiError {
  return new ApiError(404, 'NOT_FOUND', message);
}

export function conflictError(
  code: 'ALREADY_CLAIMED' | 'NEED_ALREADY_COVERED' | 'NEEDS_DESTINATION' | 'INVALID_STATE',
  message: string,
  details?: Record<string, unknown>,
): ApiError {
  return new ApiError(409, code, message, details);
}
