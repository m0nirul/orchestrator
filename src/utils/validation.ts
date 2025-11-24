import { CloudProvider, DeploymentConfig, ScalingConfig, ResourceConfig } from '../types/orchestrator';
import { ValidationError } from '../types/errors';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export class InputValidator {
  static validateDeploymentConfig(config: DeploymentConfig): ValidationResult {
    const errors: string[] = [];

    if (!config.name || config.name.trim().length === 0) {
      errors.push('Deployment name is required');
    }

    if (config.name && !/^[a-zA-Z0-9-_]+$/.test(config.name)) {
      errors.push('Deployment name can only contain alphanumeric characters, hyphens, and underscores');
    }

    if (!config.providers || config.providers.length === 0) {
      errors.push('At least one provider must be specified');
    }

    if (config.providers) {
      const validProviders = Object.values(CloudProvider);
      config.providers.forEach((provider, index) => {
        if (!validProviders.includes(provider)) {
          errors.push(`Invalid provider at index ${index}: ${provider}`);
        }
      });
    }

    if (!config.resources || config.resources.length === 0) {
      errors.push('At least one resource must be specified');
    }

    if (config.resources) {
      config.resources.forEach((resource, index) => {
        const resourceErrors = this.validateResourceConfig(resource);
        if (!resourceErrors.isValid) {
          errors.push(...resourceErrors.errors.map(err => `Resource ${index}: ${err}`));
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  static validateResourceConfig(config: ResourceConfig): ValidationResult {
    const errors: string[] = [];

    if (!config.type || config.type.trim().length === 0) {
      errors.push('Resource type is required');
    }

    if (!config.name || config.name.trim().length === 0) {
      errors.push('Resource name is required');
    }

    if (config.cpu !== undefined && (config.cpu <= 0 || config.cpu > 128)) {
      errors.push('CPU must be between 0 and 128 cores');
    }

    if (config.memory !== undefined && (config.memory <= 0 || config.memory > 1024)) {
      errors.push('Memory must be between 0 and 1024 GB');
    }

    if (config.storage !== undefined && (config.storage < 0 || config.storage > 10240)) {
      errors.push('Storage must be between 0 and 10240 GB');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  static validateScalingConfig(config: ScalingConfig): ValidationResult {
    const errors: string[] = [];

    if (config.minInstances !== undefined && config.minInstances < 0) {
      errors.push('Minimum instances cannot be negative');
    }

    if (config.maxInstances !== undefined && config.maxInstances < 1) {
      errors.push('Maximum instances must be at least 1');
    }

    if (config.minInstances !== undefined && config.maxInstances !== undefined && 
        config.minInstances > config.maxInstances) {
      errors.push('Minimum instances cannot be greater than maximum instances');
    }

    if (config.targetUtilization !== undefined && 
        (config.targetUtilization <= 0 || config.targetUtilization > 100)) {
      errors.push('Target utilization must be between 0 and 100');
    }

    if (config.scaleUpCooldown !== undefined && config.scaleUpCooldown < 0) {
      errors.push('Scale up cooldown cannot be negative');
    }

    if (config.scaleDownCooldown !== undefined && config.scaleDownCooldown < 0) {
      errors.push('Scale down cooldown cannot be negative');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  static validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static validateUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static validatePort(port: number): boolean {
    return port >= 1 && port <= 65535;
  }

  static sanitizeString(input: string): string {
    return input.replace(/[<>"'&]/g, (match) => {
      const entities: { [key: string]: string } = {
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '&': '&amp;'
      };
      return entities[match];
    });
  }
}