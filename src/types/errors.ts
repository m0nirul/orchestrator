export type ErrorCode = 
  | 'DEPLOYMENT_ERROR'
  | 'PROVIDER_ERROR'
  | 'SCALING_ERROR'
  | 'MONITORING_ERROR'
  | 'COST_ANALYSIS_ERROR'
  | 'RESOURCE_ERROR'
  | 'CONFIGURATION_ERROR'
  | 'VALIDATION_ERROR'
  | 'ENVIRONMENT_VALIDATION_ERROR'
  | 'AUTHENTICATION_ERROR'
  | 'AUTHORIZATION_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'RATE_LIMIT_ERROR'
  | 'QUOTA_EXCEEDED_ERROR'
  | 'RESOURCE_NOT_FOUND_ERROR'
  | 'RESOURCE_CONFLICT_ERROR'
  | 'ML_PREDICTION_ERROR'
  | 'DATA_PROCESSING_ERROR'
  | 'STORAGE_ERROR'
  | 'UNKNOWN_ERROR';

export interface ErrorDetails {
  code: ErrorCode;
  message: string;
  timestamp: Date;
  context?: Record<string, any>;
  stack?: string;
  correlationId?: string;
  retryable?: boolean;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

export class OrchestratorError extends Error {
  public readonly code: ErrorCode;
  public readonly timestamp: Date;
  public readonly context?: Record<string, any>;
  public readonly correlationId?: string;
  public readonly retryable: boolean;
  public readonly severity: 'low' | 'medium' | 'high' | 'critical';

  constructor(
    message: string,
    code: ErrorCode,
    options: {
      context?: Record<string, any>;
      cause?: Error;
      correlationId?: string;
      retryable?: boolean;
      severity?: 'low' | 'medium' | 'high' | 'critical';
    } = {}
  ) {
    super(message);
    this.name = 'OrchestratorError';
    this.code = code;
    this.timestamp = new Date();
    this.context = options.context;
    this.correlationId = options.correlationId;
    this.retryable = options.retryable ?? false;
    this.severity = options.severity ?? 'medium';

    if (options.cause) {
      this.stack = `${this.stack}\nCaused by: ${options.cause.stack}`;
    }
  }

  toJSON(): ErrorDetails {
    return {
      code: this.code,
      message: this.message,
      timestamp: this.timestamp,
      context: this.context,
      stack: this.stack,
      correlationId: this.correlationId,
      retryable: this.retryable,
      severity: this.severity
    };
  }

  static fromJSON(data: ErrorDetails): OrchestratorError {
    const error = new OrchestratorError(data.message, data.code, {
      context: data.context,
      correlationId: data.correlationId,
      retryable: data.retryable,
      severity: data.severity
    });
    error.stack = data.stack;
    return error;
  }
}

export class ValidationError extends OrchestratorError {
  constructor(
    message: string,
    code: ErrorCode = 'VALIDATION_ERROR',
    context?: Record<string, any>
  ) {
    super(message, code, {
      context,
      retryable: false,
      severity: 'medium'
    });
    this.name = 'ValidationError';
  }
}

export class DeploymentError extends OrchestratorError {
  constructor(
    message: string,
    context?: Record<string, any>,
    cause?: Error
  ) {
    super(message, 'DEPLOYMENT_ERROR', {
      context,
      cause,
      retryable: true,
      severity: 'high'
    });
    this.name = 'DeploymentError';
  }
}

export class ProviderError extends OrchestratorError {
  constructor(
    message: string,
    provider: string,
    cause?: Error
  ) {
    super(message, 'PROVIDER_ERROR', {
      context: { provider },
      cause,
      retryable: true,
      severity: 'high'
    });
    this.name = 'ProviderError';
  }
}

export class ScalingError extends OrchestratorError {
  constructor(
    message: string,
    context?: Record<string, any>,
    cause?: Error
  ) {
    super(message, 'SCALING_ERROR', {
      context,
      cause,
      retryable: true,
      severity: 'medium'
    });
    this.name = 'ScalingError';
  }
}

export class MonitoringError extends OrchestratorError {
  constructor(
    message: string,
    context?: Record<string, any>,
    cause?: Error
  ) {
    super(message, 'MONITORING_ERROR', {
      context,
      cause,
      retryable: true,
      severity: 'low'
    });
    this.name = 'MonitoringError';
  }
}

export class CostAnalysisError extends OrchestratorError {
  constructor(
    message: string,
    context?: Record<string, any>,
    cause?: Error
  ) {
    super(message, 'COST_ANALYSIS_ERROR', {
      context,
      cause,
      retryable: true,
      severity: 'medium'
    });
    this.name = 'CostAnalysisError';
  }
}

export class ResourceError extends OrchestratorError {
  constructor(
    message: string,
    resourceId: string,
    cause?: Error
  ) {
    super(message, 'RESOURCE_ERROR', {
      context: { resourceId },
      cause,
      retryable: true,
      severity: 'high'
    });
    this.name = 'ResourceError';
  }
}

export class MLPredictionError extends OrchestratorError {
  constructor(
    message: string,
    context?: Record<string, any>,
    cause?: Error
  ) {
    super(message, 'ML_PREDICTION_ERROR', {
      context,
      cause,
      retryable: true,
      severity: 'medium'
    });
    this.name = 'MLPredictionError';
  }
}

/**
 * Error handler utility functions
 */
export function isRetryableError(error: Error): boolean {
  if (error instanceof OrchestratorError) {
    return error.retryable;
  }
  return false;
}

export function getErrorSeverity(error: Error): 'low' | 'medium' | 'high' | 'critical' {
  if (error instanceof OrchestratorError) {
    return error.severity;
  }
  return 'medium';
}

export function createErrorContext(
  operation: string,
  additionalContext?: Record<string, any>
): Record<string, any> {
  return {
    operation,
    timestamp: new Date().toISOString(),
    ...additionalContext
  };
}