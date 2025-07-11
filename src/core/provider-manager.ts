import { CloudProvider, DeploymentConfig, DeploymentResult, ResourceInfo, ProviderMetrics, ValidationResult, CloudError } from '../interfaces/providers';
import { ProviderType } from '../types/cloud';
import { Logger } from '../utils/logger';

export interface ProviderInstance {
  provider: CloudProvider;
  initialized: boolean;
  lastHealthCheck: Date;
  healthStatus: 'healthy' | 'degraded' | 'unhealthy';
  errorCount: number;
}

export class ProviderManager {
  private providers = new Map<ProviderType, ProviderInstance>();
  private logger = new Logger('ProviderManager');
  private healthCheckInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startHealthChecks();
  }

  public registerProvider(type: ProviderType, provider: CloudProvider): void {
    this.logger.info(`Registering provider: ${type}`);
    
    this.providers.set(type, {
      provider,
      initialized: false,
      lastHealthCheck: new Date(),
      healthStatus: 'unhealthy',
      errorCount: 0
    });
  }

  public async initializeProvider(type: ProviderType, credentials: any): Promise<void> {
    const instance = this.providers.get(type);
    if (!instance) {
      throw new Error(`Provider ${type} not registered`);
    }

    try {
      await instance.provider.initialize(credentials);
      const isValid = await instance.provider.validateCredentials();
      
      if (!isValid) {
        throw new Error('Invalid credentials provided');
      }

      instance.initialized = true;
      instance.healthStatus = 'healthy';
      instance.errorCount = 0;
      
      this.logger.info(`Provider ${type} initialized successfully`);
    } catch (error) {
      instance.errorCount++;
      instance.healthStatus = 'unhealthy';
      this.logger.error(`Failed to initialize provider ${type}:`, error);
      throw error;
    }
  }

  public async deploy(type: ProviderType, config: DeploymentConfig): Promise<DeploymentResult> {
    const instance = await this.getHealthyProvider(type);
    
    try {
      // Validate configuration first
      const validation = await instance.provider.validateConfig(config);
      if (!validation.valid) {
        const errors: CloudError[] = validation.errors.map(err => ({
          code: err.code,
          message: err.message,
          resource: err.field,
          severity: 'high' as const,
          timestamp: new Date(),
          recoverable: false
        }));
        
        return {
          success: false,
          deploymentId: '',
          resources: [],
          errors
        };
      }

      const result = await instance.provider.deploy(config);
      
      if (result.success) {
        this.logger.info(`Deployment successful on ${type}:`, result.deploymentId);
        instance.errorCount = Math.max(0, instance.errorCount - 1);
      } else {
        instance.errorCount++;
        this.logger.error(`Deployment failed on ${type}:`, result.errors);
      }
      
      return result;
    } catch (error) {
      instance.errorCount++;
      this.updateHealthStatus(instance);
      
      this.logger.error(`Deployment error on ${type}:`, error);
      throw error;
    }
  }

  public async getResources(type: ProviderType, deploymentId?: string): Promise<ResourceInfo[]> {
    const instance = await this.getHealthyProvider(type);
    
    try {
      return await instance.provider.getResources(deploymentId);
    } catch (error) {
      instance.errorCount++;
      this.updateHealthStatus(instance);
      throw error;
    }
  }

  public async getProviderMetrics(type: ProviderType): Promise<ProviderMetrics> {
    const instance = await this.getHealthyProvider(type);
    
    try {
      return await instance.provider.getMetrics();
    } catch (error) {
      instance.errorCount++;
      this.updateHealthStatus(instance);
      throw error;
    }
  }

  public getProviderHealth(type: ProviderType): { status: string; errorCount: number; lastCheck: Date } | null {
    const instance = this.providers.get(type);
    if (!instance) return null;
    
    return {
      status: instance.healthStatus,
      errorCount: instance.errorCount,
      lastCheck: instance.lastHealthCheck
    };
  }

  public getAvailableProviders(): ProviderType[] {
    return Array.from(this.providers.keys()).filter(type => {
      const instance = this.providers.get(type);
      return instance?.initialized && instance.healthStatus !== 'unhealthy';
    });
  }

  private async getHealthyProvider(type: ProviderType): Promise<ProviderInstance> {
    const instance = this.providers.get(type);
    
    if (!instance) {
      throw new Error(`Provider ${type} not registered`);
    }
    
    if (!instance.initialized) {
      throw new Error(`Provider ${type} not initialized`);
    }
    
    if (instance.healthStatus === 'unhealthy') {
      throw new Error(`Provider ${type} is unhealthy`);
    }
    
    return instance;
  }

  private startHealthChecks(): void {
    this.healthCheckInterval = setInterval(async () => {
      for (const [type, instance] of this.providers) {
        if (instance.initialized) {
          await this.performHealthCheck(type, instance);
        }
      }
    }, 30000); // Check every 30 seconds
  }

  private async performHealthCheck(type: ProviderType, instance: ProviderInstance): Promise<void> {
    try {
      const isValid = await instance.provider.validateCredentials();
      instance.lastHealthCheck = new Date();
      
      if (isValid) {
        if (instance.errorCount > 0) {
          instance.errorCount = Math.max(0, instance.errorCount - 1);
        }
        this.updateHealthStatus(instance);
      } else {
        instance.errorCount++;
        this.updateHealthStatus(instance);
        this.logger.warn(`Health check failed for provider ${type}`);
      }
    } catch (error) {
      instance.errorCount++;
      this.updateHealthStatus(instance);
      this.logger.error(`Health check error for provider ${type}:`, error);
    }
  }

  private updateHealthStatus(instance: ProviderInstance): void {
    if (instance.errorCount === 0) {
      instance.healthStatus = 'healthy';
    } else if (instance.errorCount < 3) {
      instance.healthStatus = 'degraded';
    } else {
      instance.healthStatus = 'unhealthy';
    }
  }

  public destroy(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
  }
}