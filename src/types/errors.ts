/**
 * Custom error types for the orchestration platform
 */

/**
 * Base orchestration error class
 */
export class OrchestrationError extends Error {
  public readonly code: string;
  public readonly details?: Record<string, any>;
  public readonly timestamp: string;

  constructor(
    code: string,
    message: string,
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'OrchestrationError';
    this.code = code;
    this.details = details;
    this.timestamp = new Date().toISOString();

    // Maintains proper stack trace for where error was thrown
    Error.captureStackTrace(this, OrchestrationError);
  }
}

/**
 * Provider-specific error
 */
export class ProviderError extends OrchestrationError {
  public readonly provider: string;

  constructor(
    provider: string,
    code: string,
    message: string,
    details?: Record<string, any>
  ) {
    super(code, message, { provider, ...details });
    this.name = 'ProviderError';
    this.provider = provider;
  }
}

/**
 * Validation error
 */
export class ValidationError extends OrchestrationError {
  public readonly field?: string;

  constructor(
    field: string | undefined,
    message: string,
    details?: Record<string, any>
  ) {
    super('VALIDATION_ERROR', message, { field, ...details });
    this.name = 'ValidationError';
    this.field = field;
  }
}

/**
 * Configuration error
 */
export class ConfigurationError extends OrchestrationError {
  constructor(
    message: string,
    details?: Record<string, any>
  ) {
    super('CONFIGURATION_ERROR', message, details);
    this.name = 'ConfigurationError';
  }
}

/**
 * Resource not found error
 */
export class ResourceNotFoundError extends OrchestrationError {
  public readonly resourceType: string;
  public readonly resourceId: string;

  constructor(
    resourceType: string,
    resourceId: string,
    details?: Record<string, any>
  ) {
    super(
      'RESOURCE_NOT_FOUND',
      `${resourceType} with ID '${resourceId}' not found`,
      { resourceType, resourceId, ...details }
    );
    this.name = 'ResourceNotFoundError';
    this.resourceType = resourceType;
    this.resourceId = resourceId;
  }
}

/**
 * Deployment error
 */
export class DeploymentError extends OrchestrationError {
  public readonly deploymentId: string;
  public readonly stage: string;

  constructor(
    deploymentId: string,
    stage: string,
    message: string,
    details?: Record<string, any>
  ) {
    super('DEPLOYMENT_ERROR', message, { deploymentId, stage, ...details });
    this.name = 'DeploymentError';
    this.deploymentId = deploymentId;
    this.stage = stage;
  }
}

/**
 * Scaling error
 */
export class ScalingError extends OrchestrationError {
  public readonly resourceId: string;
  public readonly scalingAction: string;

  constructor(
    resourceId: string,
    scalingAction: string,
    message: string,
    details?: Record<string, any>
  ) {
    super('SCALING_ERROR', message, { resourceId, scalingAction, ...details });
    this.name = 'ScalingError';
    this.resourceId = resourceId;
    this.scalingAction = scalingAction;
  }
}

/**
 * Cost optimization error
 */
export class CostOptimizationError extends OrchestrationError {
  public readonly optimizationType: string;

  constructor(
    optimizationType: string,
    message: string,
    details?: Record<string, any>
  ) {
    super('COST_OPTIMIZATION_ERROR', message, { optimizationType, ...details });
    this.name = 'CostOptimizationError';
    this.optimizationType = optimizationType;
  }
}

/**
 * Error code constants
 */
export const ErrorCodes = {
  // General errors
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  CONFIGURATION_ERROR: 'CONFIGURATION_ERROR',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  
  // Provider errors
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  PROVIDER_UNAVAILABLE: 'PROVIDER_UNAVAILABLE',
  PROVIDER_QUOTA_EXCEEDED: 'PROVIDER_QUOTA_EXCEEDED',
  PROVIDER_AUTHENTICATION_FAILED: 'PROVIDER_AUTHENTICATION_FAILED',
  
  // Deployment errors
  DEPLOYMENT_ERROR: 'DEPLOYMENT_ERROR',
  DEPLOYMENT_TIMEOUT: 'DEPLOYMENT_TIMEOUT',
  DEPLOYMENT_ROLLBACK_FAILED: 'DEPLOYMENT_ROLLBACK_FAILED',
  
  // Scaling errors
  SCALING_ERROR: 'SCALING_ERROR',
  SCALING_LIMIT_REACHED: 'SCALING_LIMIT_REACHED',
  SCALING_POLICY_VIOLATION: 'SCALING_POLICY_VIOLATION',
  
  // Cost optimization errors
  COST_OPTIMIZATION_ERROR: 'COST_OPTIMIZATION_ERROR',
  COST_BUDGET_EXCEEDED: 'COST_BUDGET_EXCEEDED',
  COST_ANALYSIS_FAILED: 'COST_ANALYSIS_FAILED'
} as const;

export type ErrorCode = typeof ErrorCodes[keyof typeof ErrorCodes];