import { CloudProvider, DeploymentConfig, ResourceConfig } from '../types/cloud';
import { ScalingConfig } from '../types/scaling';
import { MonitoringConfig } from '../types/monitoring';
import { ValidationError } from '../types/errors';

/**
 * Validates cloud provider type
 */
export function validateCloudProvider(provider: unknown): provider is CloudProvider {
  return typeof provider === 'string' && 
    ['aws', 'azure', 'gcp'].includes(provider);
}

/**
 * Validates deployment configuration
 */
export function validateDeploymentConfig(config: unknown): config is DeploymentConfig {
  if (!config || typeof config !== 'object') {
    return false;
  }

  const deploymentConfig = config as DeploymentConfig;
  
  return (
    typeof deploymentConfig.name === 'string' &&
    deploymentConfig.name.length > 0 &&
    validateCloudProvider(deploymentConfig.provider) &&
    typeof deploymentConfig.region === 'string' &&
    deploymentConfig.region.length > 0 &&
    Array.isArray(deploymentConfig.resources) &&
    deploymentConfig.resources.every(validateResourceConfig)
  );
}

/**
 * Validates resource configuration
 */
export function validateResourceConfig(config: unknown): config is ResourceConfig {
  if (!config || typeof config !== 'object') {
    return false;
  }

  const resourceConfig = config as ResourceConfig;
  
  return (
    typeof resourceConfig.type === 'string' &&
    resourceConfig.type.length > 0 &&
    typeof resourceConfig.name === 'string' &&
    resourceConfig.name.length > 0 &&
    typeof resourceConfig.config === 'object' &&
    resourceConfig.config !== null
  );
}

/**
 * Validates scaling configuration
 */
export function validateScalingConfig(config: unknown): config is ScalingConfig {
  if (!config || typeof config !== 'object') {
    return false;
  }

  const scalingConfig = config as ScalingConfig;
  
  return (
    typeof scalingConfig.enabled === 'boolean' &&
    typeof scalingConfig.minReplicas === 'number' &&
    scalingConfig.minReplicas >= 0 &&
    typeof scalingConfig.maxReplicas === 'number' &&
    scalingConfig.maxReplicas > scalingConfig.minReplicas &&
    typeof scalingConfig.targetCPUUtilization === 'number' &&
    scalingConfig.targetCPUUtilization > 0 &&
    scalingConfig.targetCPUUtilization <= 100
  );
}

/**
 * Validates monitoring configuration
 */
export function validateMonitoringConfig(config: unknown): config is MonitoringConfig {
  if (!config || typeof config !== 'object') {
    return false;
  }

  const monitoringConfig = config as MonitoringConfig;
  
  return (
    typeof monitoringConfig.enabled === 'boolean' &&
    typeof monitoringConfig.interval === 'number' &&
    monitoringConfig.interval > 0 &&
    Array.isArray(monitoringConfig.metrics) &&
    monitoringConfig.metrics.every(metric => typeof metric === 'string')
  );
}

/**
 * Validates required environment variables
 */
export function validateEnvironmentVariables(required: string[]): void {
  const missing = required.filter(envVar => !process.env[envVar]);
  
  if (missing.length > 0) {
    throw new ValidationError(
      `Missing required environment variables: ${missing.join(', ')}`,
      'ENVIRONMENT_VALIDATION_ERROR'
    );
  }
}

/**
 * Validates string input with optional constraints
 */
export function validateString(
  value: unknown, 
  fieldName: string,
  options: {
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp;
  } = {}
): string {
  const { required = true, minLength = 0, maxLength = Infinity, pattern } = options;

  if (value === null || value === undefined) {
    if (required) {
      throw new ValidationError(`${fieldName} is required`, 'VALIDATION_ERROR');
    }
    return '';
  }

  if (typeof value !== 'string') {
    throw new ValidationError(`${fieldName} must be a string`, 'VALIDATION_ERROR');
  }

  if (value.length < minLength) {
    throw new ValidationError(
      `${fieldName} must be at least ${minLength} characters long`,
      'VALIDATION_ERROR'
    );
  }

  if (value.length > maxLength) {
    throw new ValidationError(
      `${fieldName} must not exceed ${maxLength} characters`,
      'VALIDATION_ERROR'
    );
  }

  if (pattern && !pattern.test(value)) {
    throw new ValidationError(
      `${fieldName} does not match required format`,
      'VALIDATION_ERROR'
    );
  }

  return value;
}

/**
 * Validates number input with optional constraints
 */
export function validateNumber(
  value: unknown,
  fieldName: string,
  options: {
    required?: boolean;
    min?: number;
    max?: number;
    integer?: boolean;
  } = {}
): number {
  const { required = true, min = -Infinity, max = Infinity, integer = false } = options;

  if (value === null || value === undefined) {
    if (required) {
      throw new ValidationError(`${fieldName} is required`, 'VALIDATION_ERROR');
    }
    return 0;
  }

  if (typeof value !== 'number' || isNaN(value)) {
    throw new ValidationError(`${fieldName} must be a valid number`, 'VALIDATION_ERROR');
  }

  if (integer && !Number.isInteger(value)) {
    throw new ValidationError(`${fieldName} must be an integer`, 'VALIDATION_ERROR');
  }

  if (value < min) {
    throw new ValidationError(
      `${fieldName} must be at least ${min}`,
      'VALIDATION_ERROR'
    );
  }

  if (value > max) {
    throw new ValidationError(
      `${fieldName} must not exceed ${max}`,
      'VALIDATION_ERROR'
    );
  }

  return value;
}

/**
 * Sanitizes string input by removing potentially dangerous characters
 */
export function sanitizeString(input: string): string {
  return input
    .replace(/[<>"'&]/g, '') // Remove potential XSS characters
    .trim(); // Remove leading/trailing whitespace
}

/**
 * Validates array input with optional constraints
 */
export function validateArray<T>(
  value: unknown,
  fieldName: string,
  validator: (item: unknown) => item is T,
  options: {
    required?: boolean;
    minLength?: number;
    maxLength?: number;
  } = {}
): T[] {
  const { required = true, minLength = 0, maxLength = Infinity } = options;

  if (value === null || value === undefined) {
    if (required) {
      throw new ValidationError(`${fieldName} is required`, 'VALIDATION_ERROR');
    }
    return [];
  }

  if (!Array.isArray(value)) {
    throw new ValidationError(`${fieldName} must be an array`, 'VALIDATION_ERROR');
  }

  if (value.length < minLength) {
    throw new ValidationError(
      `${fieldName} must contain at least ${minLength} items`,
      'VALIDATION_ERROR'
    );
  }

  if (value.length > maxLength) {
    throw new ValidationError(
      `${fieldName} must not contain more than ${maxLength} items`,
      'VALIDATION_ERROR'
    );
  }

  const validatedItems: T[] = [];
  for (let i = 0; i < value.length; i++) {
    if (!validator(value[i])) {
      throw new ValidationError(
        `${fieldName}[${i}] is invalid`,
        'VALIDATION_ERROR'
      );
    }
    validatedItems.push(value[i] as T);
  }

  return validatedItems;
}