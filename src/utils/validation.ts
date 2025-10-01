import { CloudProvider, ResourceConfig } from '../types/cloud';
import { OrchestratorError, ErrorCode } from '../types/errors';

/**
 * Validates cloud provider configuration
 */
export function validateProviderConfig(provider: CloudProvider, config: any): void {
  if (!provider) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Provider is required'
    );
  }

  if (!config) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Configuration is required'
    );
  }

  switch (provider) {
    case CloudProvider.AWS:
      validateAwsConfig(config);
      break;
    case CloudProvider.AZURE:
      validateAzureConfig(config);
      break;
    case CloudProvider.GCP:
      validateGcpConfig(config);
      break;
    default:
      throw new OrchestratorError(
        ErrorCode.VALIDATION_ERROR,
        `Unsupported provider: ${provider}`
      );
  }
}

/**
 * Validates AWS configuration
 */
function validateAwsConfig(config: any): void {
  if (!config.accessKeyId || !config.secretAccessKey || !config.region) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'AWS configuration requires accessKeyId, secretAccessKey, and region'
    );
  }
}

/**
 * Validates Azure configuration
 */
function validateAzureConfig(config: any): void {
  if (!config.subscriptionId || !config.tenantId || !config.clientId || !config.clientSecret) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Azure configuration requires subscriptionId, tenantId, clientId, and clientSecret'
    );
  }
}

/**
 * Validates GCP configuration
 */
function validateGcpConfig(config: any): void {
  if (!config.projectId || !config.keyFile) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'GCP configuration requires projectId and keyFile'
    );
  }
}

/**
 * Validates resource configuration
 */
export function validateResourceConfig(config: ResourceConfig): void {
  if (!config.type) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Resource type is required'
    );
  }

  if (!config.name) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Resource name is required'
    );
  }

  if (!config.region) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Resource region is required'
    );
  }

  // Validate resource-specific configurations
  switch (config.type) {
    case 'compute':
      validateComputeConfig(config);
      break;
    case 'storage':
      validateStorageConfig(config);
      break;
    case 'database':
      validateDatabaseConfig(config);
      break;
  }
}

/**
 * Validates compute resource configuration
 */
function validateComputeConfig(config: ResourceConfig): void {
  if (!config.instanceType) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Compute resource requires instanceType'
    );
  }

  if (config.minInstances && config.minInstances < 1) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'minInstances must be at least 1'
    );
  }

  if (config.maxInstances && config.minInstances && config.maxInstances < config.minInstances) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'maxInstances must be greater than or equal to minInstances'
    );
  }
}

/**
 * Validates storage resource configuration
 */
function validateStorageConfig(config: ResourceConfig): void {
  if (!config.size) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Storage resource requires size'
    );
  }

  if (typeof config.size === 'number' && config.size <= 0) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Storage size must be greater than 0'
    );
  }
}

/**
 * Validates database resource configuration
 */
function validateDatabaseConfig(config: ResourceConfig): void {
  if (!config.engine) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Database resource requires engine'
    );
  }

  if (!config.version) {
    throw new OrchestratorError(
      ErrorCode.VALIDATION_ERROR,
      'Database resource requires version'
    );
  }
}

/**
 * Validates email format
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validates URL format
 */
export function validateUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates if a value is within a numeric range
 */
export function validateRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}