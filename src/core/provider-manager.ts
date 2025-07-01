import { CloudProvider } from '../types/cloud';
import { ICloudProvider, IMLEnabledProvider, ICostOptimizedProvider } from '../interfaces/providers';
import { ProviderConfig } from '../types/orchestrator';
import { Logger } from '../utils/logger';

/**
 * Manages cloud provider instances and their lifecycle
 */
export class ProviderManager {
  private providers: Map<string, ICloudProvider> = new Map();
  private logger: Logger;
  private initialized: boolean = false;

  constructor() {
    this.logger = new Logger('ProviderManager');
  }

  /**
   * Initialize the provider manager
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      this.logger.warn('Provider manager already initialized');
      return;
    }

    this.logger.info('Initializing provider manager');
    this.initialized = true;
  }

  /**
   * Register a cloud provider
   */
  async registerProvider(provider: ICloudProvider): Promise<void> {
    const providerId = `${provider.name}-${provider.region}`;
    
    if (this.providers.has(providerId)) {
      throw new Error(`Provider ${providerId} already registered`);
    }

    try {
      await provider.connect();
      this.providers.set(providerId, provider);
      this.logger.info(`Registered provider: ${providerId}`);
    } catch (error) {
      this.logger.error(`Failed to register provider ${providerId}:`, error);
      throw error;
    }
  }

  /**
   * Unregister a cloud provider
   */
  async unregisterProvider(providerId: string): Promise<void> {
    const provider = this.providers.get(providerId);
    
    if (!provider) {
      throw new Error(`Provider ${providerId} not found`);
    }

    try {
      await provider.disconnect();
      this.providers.delete(providerId);
      this.logger.info(`Unregistered provider: ${providerId}`);
    } catch (error) {
      this.logger.error(`Failed to unregister provider ${providerId}:`, error);
      throw error;
    }
  }

  /**
   * Get a specific provider instance
   */
  getProvider(providerId: string): ICloudProvider | undefined {
    return this.providers.get(providerId);
  }

  /**
   * Get provider by type and region
   */
  getProviderByTypeAndRegion(type: CloudProvider, region: string): ICloudProvider | undefined {
    const providerId = `${type}-${region}`;
    return this.providers.get(providerId);
  }

  /**
   * Get all registered providers
   */
  getAllProviders(): ICloudProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get providers by type
   */
  getProvidersByType(type: CloudProvider): ICloudProvider[] {
    return Array.from(this.providers.values())
      .filter(provider => provider.name === type);
  }

  /**
   * Get ML-enabled providers
   */
  getMLEnabledProviders(): IMLEnabledProvider[] {
    return Array.from(this.providers.values())
      .filter(this.isMLEnabledProvider)
      .map(provider => provider as IMLEnabledProvider);
  }

  /**
   * Get cost-optimized providers
   */
  getCostOptimizedProviders(): ICostOptimizedProvider[] {
    return Array.from(this.providers.values())
      .filter(this.isCostOptimizedProvider)
      .map(provider => provider as ICostOptimizedProvider);
  }

  /**
   * Check if all providers are healthy
   */
  async checkProvidersHealth(): Promise<Map<string, boolean>> {
    const healthMap = new Map<string, boolean>();
    
    for (const [providerId, provider] of this.providers) {
      try {
        const isHealthy = provider.isConnected();
        healthMap.set(providerId, isHealthy);
      } catch (error) {
        this.logger.error(`Health check failed for provider ${providerId}:`, error);
        healthMap.set(providerId, false);
      }
    }

    return healthMap;
  }

  /**
   * Get provider statistics
   */
  getProviderStats(): ProviderStats {
    const totalProviders = this.providers.size;
    const providersByType: Record<CloudProvider, number> = {
      [CloudProvider.AWS]: 0,
      [CloudProvider.AZURE]: 0,
      [CloudProvider.GCP]: 0
    };

    for (const provider of this.providers.values()) {
      providersByType[provider.name]++;
    }

    const mlEnabledCount = this.getMLEnabledProviders().length;
    const costOptimizedCount = this.getCostOptimizedProviders().length;

    return {
      totalProviders,
      providersByType,
      mlEnabledCount,
      costOptimizedCount,
      registeredAt: new Date()
    };
  }

  /**
   * Shutdown all providers
   */
  async shutdown(): Promise<void> {
    this.logger.info('Shutting down all providers');
    
    const shutdownPromises = Array.from(this.providers.entries()).map(
      async ([providerId, provider]) => {
        try {
          await provider.disconnect();
          this.logger.info(`Shut down provider: ${providerId}`);
        } catch (error) {
          this.logger.error(`Error shutting down provider ${providerId}:`, error);
        }
      }
    );

    await Promise.allSettled(shutdownPromises);
    this.providers.clear();
    this.initialized = false;
  }

  /**
   * Type guard for ML-enabled providers
   */
  private isMLEnabledProvider(provider: ICloudProvider): provider is IMLEnabledProvider {
    return 'predictOptimalScaling' in provider && 'getPerformanceBaseline' in provider;
  }

  /**
   * Type guard for cost-optimized providers
   */
  private isCostOptimizedProvider(provider: ICloudProvider): provider is ICostOptimizedProvider {
    return 'identifyUnderUtilizedResources' in provider && 'suggestCostOptimizations' in provider;
  }
}

/**
 * Provider statistics interface
 */
interface ProviderStats {
  totalProviders: number;
  providersByType: Record<CloudProvider, number>;
  mlEnabledCount: number;
  costOptimizedCount: number;
  registeredAt: Date;
}