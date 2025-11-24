export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PROVIDER_ERROR = 'PROVIDER_ERROR',
  DEPLOYMENT_ERROR = 'DEPLOYMENT_ERROR',
  SCALING_ERROR = 'SCALING_ERROR',
  COST_ANALYSIS_ERROR = 'COST_ANALYSIS_ERROR',
  MONITORING_ERROR = 'MONITORING_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  INTERNAL_ERROR = 'INTERNAL_ERROR'
}

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface ErrorContext {
  operation?: string;
  provider?: string;
  resource?: string;
  deploymentId?: string;
  timestamp: Date;
  correlationId?: string;
  userId?: string;
  metadata?: Record<string, any>;
}

export class OrchestratorError extends Error {
  public readonly code: ErrorCode;
  public readonly severity: ErrorSeverity;
  public readonly context: ErrorContext;
  public readonly retryable: boolean;
  public readonly details?: Record<string, any>;

  constructor(
    message: string,
    code: ErrorCode,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    context: Partial<ErrorContext> = {},
    retryable: boolean = false,
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'OrchestratorError';
    this.code = code;
    this.severity = severity;
    this.retryable = retryable;
    this.details = details;
    this.context = {
      timestamp: new Date(),
      ...context
    };

    // Maintains proper stack trace for where our error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, OrchestratorError);
    }
  }

  public toJSON(): Record<string, any> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      severity: this.severity,
      retryable: this.retryable,
      context: this.context,
      details: this.details,
      stack: this.stack
    };
  }

  public static isRetryable(error: Error): boolean {
    if (error instanceof OrchestratorError) {
      return error.retryable;
    }
    
    // Consider certain error types as retryable by default
    const retryablePatterns = [
      /timeout/i,
      /network/i,
      /connection/i,
      /rate limit/i,
      /throttle/i,
      /502|503|504/
    ];

    return retryablePatterns.some(pattern => pattern.test(error.message));
  }
}

export class ValidationError extends OrchestratorError {
  constructor(message: string, details?: Record<string, any>, context?: Partial<ErrorContext>) {
    super(
      message,
      ErrorCode.VALIDATION_ERROR,
      ErrorSeverity.MEDIUM,
      context,
      false,
      details
    );
    this.name = 'ValidationError';
  }
}

export class ProviderError extends OrchestratorError {
  constructor(message: string, provider: string, retryable: boolean = true, context?: Partial<ErrorContext>) {
    super(
      message,
      ErrorCode.PROVIDER_ERROR,
      ErrorSeverity.HIGH,
      { ...context, provider },
      retryable
    );
    this.name = 'ProviderError';
  }
}

export class DeploymentError extends OrchestratorError {
  constructor(message: string, deploymentId?: string, context?: Partial<ErrorContext>) {
    super(
      message,
      ErrorCode.DEPLOYMENT_ERROR,
      ErrorSeverity.HIGH,
      { ...context, deploymentId },
      false
    );
    this.name = 'DeploymentError';
  }
}

export class ResourceNotFoundError extends OrchestratorError {
  constructor(resource: string, context?: Partial<ErrorContext>) {
    super(
      `Resource not found: ${resource}`,
      ErrorCode.RESOURCE_NOT_FOUND,
      ErrorSeverity.MEDIUM,
      { ...context, resource },
      false
    );
    this.name = 'ResourceNotFoundError';
  }
}

export class QuotaExceededError extends OrchestratorError {
  constructor(message: string, provider: string, context?: Partial<ErrorContext>) {
    super(
      message,
      ErrorCode.QUOTA_EXCEEDED,
      ErrorSeverity.HIGH,
      { ...context, provider },
      false
    );
    this.name = 'QuotaExceededError';
  }
}