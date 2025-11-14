import { ApiResponse, ErrorResponse, SuccessResponse } from '../types/responses';
import { OrchestrationError } from '../types/errors';
import { logger } from './logger';

/**
 * Response formatting utilities for consistent API responses
 */
export class ResponseFormatter {
  /**
   * Format a successful response
   */
  static success<T>(data: T, message?: string, meta?: Record<string, any>): SuccessResponse<T> {
    const response: SuccessResponse<T> = {
      success: true,
      data,
      timestamp: new Date().toISOString()
    };

    if (message) {
      response.message = message;
    }

    if (meta) {
      response.meta = meta;
    }

    return response;
  }

  /**
   * Format an error response
   */
  static error(
    error: OrchestrationError | Error,
    statusCode: number = 500,
    requestId?: string
  ): ErrorResponse {
    const isOrchestrationError = error instanceof OrchestrationError;
    
    const response: ErrorResponse = {
      success: false,
      error: {
        code: isOrchestrationError ? error.code : 'INTERNAL_ERROR',
        message: error.message,
        timestamp: new Date().toISOString()
      },
      statusCode
    };

    if (requestId) {
      response.requestId = requestId;
    }

    if (isOrchestrationError && error.details) {
      response.error.details = error.details;
    }

    // Log error for monitoring
    logger.error('API Error Response', {
      code: response.error.code,
      message: response.error.message,
      statusCode,
      requestId,
      stack: error.stack
    });

    return response;
  }

  /**
   * Format validation error response
   */
  static validationError(
    errors: string[],
    requestId?: string
  ): ErrorResponse {
    return this.error(
      new OrchestrationError(
        'VALIDATION_ERROR',
        'Request validation failed',
        { validationErrors: errors }
      ),
      400,
      requestId
    );
  }

  /**
   * Format paginated response
   */
  static paginated<T>(
    data: T[],
    total: number,
    page: number,
    limit: number,
    message?: string
  ): SuccessResponse<T[]> {
    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    return this.success(data, message, {
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNext,
        hasPrev
      }
    });
  }
}

/**
 * HTTP status code constants
 */
export const HttpStatus = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
} as const;

/**
 * Request ID generator
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2)}`;
}