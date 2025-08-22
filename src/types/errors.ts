export enum ErrorCode {
  PROVIDER_NOT_FOUND = 'PROVIDER_NOT_FOUND',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  DEPLOYMENT_FAILED = 'DEPLOYMENT_FAILED',
  SCALING_FAILED = 'SCALING_FAILED',
  AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR'
}

export class OrchestratorError extends Error {
  public readonly code: ErrorCode;
  public readonly provider?: string;
  public readonly resourceId?: string;
  public readonly details?: Record<string, any>;

  constructor(
    message: string,
    code: ErrorCode,
    provider?: string,
    resourceId?: string,
    details?: Record<string, any>
  ) {
    super(message);
    this.name = 'OrchestratorError';
    this.code = code;
    this.provider = provider;
    this.resourceId = resourceId;
    this.details = details;
  }
}

export class ProviderError extends OrchestratorError {
  constructor(
    message: string,
    provider: string,
    code: ErrorCode = ErrorCode.DEPLOYMENT_FAILED,
    resourceId?: string,
    details?: Record<string, any>
  ) {
    super(message, code, provider, resourceId, details);
    this.name = 'ProviderError';
  }
}

export class ValidationError extends OrchestratorError {
  constructor(
    message: string,
    field?: string,
    value?: any
  ) {
    super(
      message,
      ErrorCode.VALIDATION_ERROR,
      undefined,
      undefined,
      { field, value }
    );
    this.name = 'ValidationError';
  }
}

export interface ErrorResponse {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    provider?: string;
    resourceId?: string;
    details?: Record<string, any>;
    timestamp: Date;
  };
}