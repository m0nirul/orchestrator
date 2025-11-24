import { ApiResponse, ApiError, PaginationMeta } from '../types/responses';
import { OrchestratorError, ErrorSeverity } from '../types/errors';
import { Logger } from './logger';

const logger = new Logger('ResponseFormatter');

export class ResponseFormatter {
  static success<T>(data: T, message?: string, meta?: Record<string, any>): ApiResponse<T> {
    const response: ApiResponse<T> = {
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

  static error(error: Error | OrchestratorError, correlationId?: string): ApiResponse<null> {
    const timestamp = new Date().toISOString();
    
    if (error instanceof OrchestratorError) {
      logger.error('API Error', {
        code: error.code,
        message: error.message,
        severity: error.severity,
        context: error.context,
        correlationId
      });

      const apiError: ApiError = {
        code: error.code,
        message: error.message,
        details: error.details,
        severity: error.severity,
        retryable: error.retryable,
        correlationId: correlationId || error.context.correlationId
      };

      return {
        success: false,
        error: apiError,
        data: null,
        timestamp
      };
    }

    // Handle generic errors
    logger.error('Unexpected Error', {
      message: error.message,
      stack: error.stack,
      correlationId
    });

    const apiError: ApiError = {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      severity: ErrorSeverity.HIGH,
      retryable: false,
      correlationId
    };

    return {
      success: false,
      error: apiError,
      data: null,
      timestamp
    };
  }

  static paginated<T>(
    data: T[],
    page: number,
    limit: number,
    total: number,
    message?: string
  ): ApiResponse<T[]> {
    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    const pagination: PaginationMeta = {
      page,
      limit,
      total,
      totalPages,
      hasNext,
      hasPrev
    };

    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      message,
      meta: {
        pagination
      }
    };
  }

  static created<T>(data: T, message?: string): ApiResponse<T> {
    return this.success(data, message || 'Resource created successfully', {
      status: 'created'
    });
  }

  static updated<T>(data: T, message?: string): ApiResponse<T> {
    return this.success(data, message || 'Resource updated successfully', {
      status: 'updated'
    });
  }

  static deleted(message?: string): ApiResponse<null> {
    return {
      success: true,
      data: null,
      message: message || 'Resource deleted successfully',
      timestamp: new Date().toISOString(),
      meta: {
        status: 'deleted'
      }
    };
  }

  static accepted<T>(data?: T, message?: string): ApiResponse<T | null> {
    return {
      success: true,
      data: data || null,
      message: message || 'Request accepted for processing',
      timestamp: new Date().toISOString(),
      meta: {
        status: 'accepted'
      }
    };
  }

  static noContent(): ApiResponse<null> {
    return {
      success: true,
      data: null,
      timestamp: new Date().toISOString(),
      meta: {
        status: 'no_content'
      }
    };
  }

  static validateAndFormatError(error: unknown, operation: string, correlationId?: string): ApiResponse<null> {
    if (error instanceof Error) {
      return this.error(error, correlationId);
    }

    // Handle non-Error objects
    const genericError = new Error(
      typeof error === 'string' ? error : `Unknown error in ${operation}`
    );
    
    return this.error(genericError, correlationId);
  }
}