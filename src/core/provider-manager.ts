import { CloudProvider } from '../interfaces/providers';
import { CloudProviderType, CloudResource } from '../types/cloud';
import { createProvider, isProviderSupported } from '../providers';
import { logger } from '../utils/logger';
import { validateConfig } from '../utils/validation';

export interface ProviderConfig {
  type: CloudProviderType;
  credentials: Record<string, any>;
  region?: string;
  enabled: boolean;
}

export class ProviderManager {
  private providers: Map<CloudProviderType, CloudProvider> = new Map();
  private configs: Map<CloudProviderType, ProviderConfig> = new Map();

  /**
   * Initialize provider manager with configurations
   */
  async initialize(providerConfigs: ProviderConfig[]): Promise<void> {
    logger.info('Initializing provider manager', { providerCount: providerConfigs.length });

    for (const config of providerConfigs) {
      if (!config.enabled) {
        logger.debug('Skipping disabled provider', { type: config.type });
        continue;
      }

      await this.addProvider(config);
    }

    logger.info('Provider manager initialized', { 
      activeProviders: Array.from(this.providers.keys()) 
    });
  }

  /**
   * Add a new cloud provider
   */
  async addProvider(config: ProviderConfig): Promise<void> {
    try {
      if (!isProviderSupported(config.type)) {
        throw new Error(`Unsupported provider type: ${config.type}`);
      }

      validateConfig(config, {
        type: 'required',
        credentials: 'required',
        enabled: 'boolean'
      });

      const provider = createProvider(config.type);
      await provider.initialize(config.credentials);
      
      this.providers.set(config.type, provider);
      this.configs.set(config.type, config);

      logger.info('Provider added successfully', { type: config.type });
    } catch (error) {
      logger.error('Failed to add provider', { 
        type: config.type, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  /**
   * Get a specific provider instance
   */
  getProvider(type: CloudProviderType): CloudProvider | undefined {
    return this.providers.get(type);
  }

  /**
   * Get all active providers
   */
  getAllProviders(): CloudProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get active provider types
   */
  getActiveProviderTypes(): CloudProviderType[] {
    return Array.from(this.providers.keys());
  }

  /**
   * Remove a provider
   */
  async removeProvider(type: CloudProviderType): Promise<void> {
    const provider = this.providers.get(type);
    if (provider) {
      await provider.cleanup();
      this.providers.delete(type);
      this.configs.delete(type);
      logger.info('Provider removed', { type });
    }
  }

  /**
   * Execute operation across all providers
   */
  async executeAcrossProviders<T>(
    operation: (provider: CloudProvider, type: CloudProviderType) => Promise<T>
  ): Promise<Map<CloudProviderType, T | Error>> {
    const results = new Map<CloudProviderType, T | Error>();
    
    const promises = Array.from(this.providers.entries()).map(async ([type, provider]) => {
      try {
        const result = await operation(provider, type);
        results.set(type, result);
      } catch (error) {
        results.set(type, error instanceof Error ? error : new Error('Unknown error'));
      }
    });

    await Promise.allSettled(promises);
    return results;
  }

  /**
   * Get provider configuration
   */
  getProviderConfig(type: CloudProviderType): ProviderConfig | undefined {
    return this.configs.get(type);
  }

  /**
   * Check if provider is available
   */
  isProviderAvailable(type: CloudProviderType): boolean {
    return this.providers.has(type);
  }

  /**
   * Get provider health status
   */
  async getProviderHealth(): Promise<Map<CloudProviderType, boolean>> {
    const healthStatus = new Map<CloudProviderType, boolean>();
    
    for (const [type, provider] of this.providers) {
      try {
        await provider.validateCredentials();
        healthStatus.set(type, true);
      } catch {
        healthStatus.set(type, false);
      }
    }

    return healthStatus;
  }

  /**
   * Cleanup all providers
   */
  async cleanup(): Promise<void> {
    const cleanupPromises = Array.from(this.providers.values()).map(provider => 
      provider.cleanup().catch(error => 
        logger.error('Provider cleanup error', { error: error.message })
      )
    );

    await Promise.allSettled(cleanupPromises);
    this.providers.clear();
    this.configs.clear();
    
    logger.info('Provider manager cleaned up');
  }
}