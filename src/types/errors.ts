export enum ErrorCode {
  // General errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  
  // Provider errors
  PROVIDER_ERROR = 'PROVIDER_ERROR',
  PROVIDER_NOT_FOUND = 'PROVIDER_NOT_FOUND',
  PROVIDER_AUTH_ERROR = 'PROVIDER_AUTH_ERROR',
  PROVIDER_QUOTA_EXCEEDED = 'PROVIDER_QUOTA_EXCEEDED',
  
  // Resource errors
  RESOURCE_ERROR = 'RESOURCE_ERROR',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  RESOURCE_ALREADY_EXISTS = 'RESOURCE_ALREADY_EXISTS',
  RESOURCE_CREATION_FAILED = 'RESOURCE_CREATION_FAILED',
  RESOURCE_DELETION_FAILED = 'RESOURCE_DELETION_FAILED',
  RESOURCE_UPDATE_FAILED = 'RESOURCE_UPDATE_FAILED',
  
  // Deployment errors
  DEPLOYMENT_ERROR = 'DEPLOYMENT_ERROR',
  DEPLOYMENT_FAILED = 'DEPLOYMENT_FAILED',
  DEPLOYMENT_TIMEOUT = 'DEPLOYMENT_TIMEOUT',
  DEPLOYMENT_ROLLBACK_FAILED = 'DEPLOYMENT_ROLLBACK_FAILED',
  
  // Scaling errors
  SCALING_ERROR = 'SCALING_ERROR',
  SCALING_POLICY_INVALID = 'SCALING_POLICY_INVALID',
  SCALING_LIMITS_EXCEEDED = 'SCALING_LIMITS_EXCEEDED',
  
  // Monitoring errors
  MONITORING_ERROR = 'MONITORING_ERROR',
  HEALTH_CHECK_FAILED = 'HEALTH_CHECK_FAILED',
  METRICS_COLLECTION_FAILED = 'METRICS_COLLECTION_FAILED',
  
  // Cost optimization errors
  COST_ANALYSIS_ERROR = 'COST_ANALYSIS_ERROR',
  COST_OPTIMIZATION_FAILED = 'COST_OPTIMIZATION_FAILED',
  
  // ML/Prediction errors
  PREDICTION_ERROR = 'PREDICTION_ERROR',
  MODEL_TRAINING_FAILED = 'MODEL_TRAINING_FAILED',
  INSUFFICIENT_DATA = 'INSUFFICIENT_DATA',
  
  // Network errors
  NETWORK_ERROR = 'NETWORK_ERROR',
  CONNECTION_TIMEOUT = 'CONNECTION_TIMEOUT',
  CONNECTION_REFUSED = 'CONNECTION_REFUSED',
  DNS_RESOLUTION_FAILED = 'DNS_RESOLUTION_FAILED'
}

export class OrchestratorError extends Error {
  public readonly code: ErrorCode;
  public readonly timestamp: Date;
  public readonly details?: Record<string, any>;
  public readonly cause?: Error;

  constructor(
    code: ErrorCode,
    message: string,
    details?: Record<string, any>,
    cause?: Error
  ) {
    super(message);
    this.name = 'OrchestratorError';
    this.code = code;
    this.timestamp = new Date();
    this.details = details;
    this.cause = cause;

    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, OrchestratorError);
    }
  }

  /**
   * Converts the error to a plain object for serialization
   */
  toJSON(): Record<string, any> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      timestamp: this.timestamp.toISOString(),
      details: this.details,
      stack: this.stack,
      cause: this.cause ? {
        name: this.cause.name,
        message: this.cause.message,
        stack: this.cause.stack
      } : undefined
    };
  }

  /**
   * Creates an OrchestratorError from a generic Error
   */
  static fromError(error: Error, code: ErrorCode = ErrorCode.UNKNOWN_ERROR): OrchestratorError {
    if (error instanceof OrchestratorError) {
      return error;
    }

    return new OrchestratorError(
      code,
      error.message,
      undefined,
      error
    );
  }

  /**
   * Checks if an error is retryable based on its code
   */
  isRetryable(): boolean {
    const retryableCodes = [
      ErrorCode.NETWORK_ERROR,
      ErrorCode.CONNECTION_TIMEOUT,
      ErrorCode.PROVIDER_QUOTA_EXCEEDED,
      ErrorCode.DEPLOYMENT_TIMEOUT,
      ErrorCode.METRICS_COLLECTION_FAILED
    ];

    return retryableCodes.includes(this.code);
  }

  /**
   * Checks if an error is a client error (4xx equivalent)
   */
  isClientError(): boolean {
    const clientErrorCodes = [
      ErrorCode.VALIDATION_ERROR,
      ErrorCode.CONFIGURATION_ERROR,
      ErrorCode.PROVIDER_AUTH_ERROR,
      ErrorCode.RESOURCE_NOT_FOUND,
      ErrorCode.RESOURCE_ALREADY_EXISTS,
      ErrorCode.SCALING_POLICY_INVALID,
      ErrorCode.INSUFFICIENT_DATA
    ];

    return clientErrorCodes.includes(this.code);
  }

  /**
   * Checks if an error is a server error (5xx equivalent)
   */
  isServerError(): boolean {
    const serverErrorCodes = [
      ErrorCode.PROVIDER_ERROR,
      ErrorCode.RESOURCE_CREATION_FAILED,
      ErrorCode.RESOURCE_DELETION_FAILED,
      ErrorCode.RESOURCE_UPDATE_FAILED,
      ErrorCode.DEPLOYMENT_FAILED,
      ErrorCode.DEPLOYMENT_ROLLBACK_FAILED,
      ErrorCode.SCALING_ERROR,
      ErrorCode.HEALTH_CHECK_FAILED,
      ErrorCode.COST_ANALYSIS_ERROR,
      ErrorCode.PREDICTION_ERROR,
      ErrorCode.MODEL_TRAINING_FAILED
    ];

    return serverErrorCodes.includes(this.code);
  }
}

/**
 * Error handler utility for async operations
 */
export async function handleAsync<T>(
  promise: Promise<T>
): Promise<[OrchestratorError | null, T | null]> {
  try {
    const result = await promise;
    return [null, result];
  } catch (error) {
    if (error instanceof OrchestratorError) {
      return [error, null];
    }
    return [OrchestratorError.fromError(error as Error), null];
  }
}

/**
 * Retry utility with exponential backoff
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;

      if (attempt === maxRetries) {
        break;
      }

      // Check if error is retryable
      if (error instanceof OrchestratorError && !error.isRetryable()) {
        break;
      }

      // Exponential backoff with jitter
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw OrchestratorError.fromError(lastError!);
}