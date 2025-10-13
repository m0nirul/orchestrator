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
  RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
  RESOURCE_ALLOCATION_FAILED = 'RESOURCE_ALLOCATION_FAILED',
  RESOURCE_DEALLOCATION_FAILED = 'RESOURCE_DEALLOCATION_FAILED',
  
  // Deployment errors
  DEPLOYMENT_ERROR = 'DEPLOYMENT_ERROR',
  DEPLOYMENT_NOT_FOUND = 'DEPLOYMENT_NOT_FOUND',
  DEPLOYMENT_FAILED = 'DEPLOYMENT_FAILED',
  DEPLOYMENT_TIMEOUT = 'DEPLOYMENT_TIMEOUT',
  
  // Dependency errors
  DEPENDENCY_ERROR = 'DEPENDENCY_ERROR',
  DEPENDENCY_NOT_FOUND = 'DEPENDENCY_NOT_FOUND',
  CIRCULAR_DEPENDENCY = 'CIRCULAR_DEPENDENCY',
  
  // Scaling errors
  SCALING_ERROR = 'SCALING_ERROR',
  SCALING_POLICY_ERROR = 'SCALING_POLICY_ERROR',
  SCALING_LIMIT_EXCEEDED = 'SCALING_LIMIT_EXCEEDED',
  
  // Monitoring errors
  MONITORING_ERROR = 'MONITORING_ERROR',
  HEALTH_CHECK_FAILED = 'HEALTH_CHECK_FAILED',
  METRIC_COLLECTION_FAILED = 'METRIC_COLLECTION_FAILED',
  
  // Cost optimization errors
  COST_ANALYSIS_ERROR = 'COST_ANALYSIS_ERROR',
  COST_OPTIMIZATION_FAILED = 'COST_OPTIMIZATION_FAILED',
  BUDGET_EXCEEDED = 'BUDGET_EXCEEDED',
  
  // ML/Prediction errors
  PREDICTION_ERROR = 'PREDICTION_ERROR',
  MODEL_TRAINING_FAILED = 'MODEL_TRAINING_FAILED',
  INSUFFICIENT_DATA = 'INSUFFICIENT_DATA'
}

export class OrchestratorError extends Error {
  public readonly code: ErrorCode;
  public readonly timestamp: Date;
  public readonly context?: Record<string, unknown>;

  constructor(
    message: string,
    code: ErrorCode = ErrorCode.UNKNOWN_ERROR,
    context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'OrchestratorError';
    this.code = code;
    this.timestamp = new Date();
    this.context = context;
    
    // Ensure proper prototype chain for instanceof checks
    Object.setPrototypeOf(this, OrchestratorError.prototype);
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      timestamp: this.timestamp.toISOString(),
      context: this.context,
      stack: this.stack
    };
  }

  static isOrchestratorError(error: unknown): error is OrchestratorError {
    return error instanceof OrchestratorError;
  }
}

export class ValidationError extends OrchestratorError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.VALIDATION_ERROR, context);
    this.name = 'ValidationError';
  }
}

export class ResourceConflictError extends OrchestratorError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.RESOURCE_CONFLICT, context);
    this.name = 'ResourceConflictError';
  }
}

export class ProviderError extends OrchestratorError {
  constructor(message: string, code: ErrorCode = ErrorCode.PROVIDER_ERROR, context?: Record<string, unknown>) {
    super(message, code, context);
    this.name = 'ProviderError';
  }
}

export class DeploymentError extends OrchestratorError {
  constructor(message: string, code: ErrorCode = ErrorCode.DEPLOYMENT_ERROR, context?: Record<string, unknown>) {
    super(message, code, context);
    this.name = 'DeploymentError';
  }
}