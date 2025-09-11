import { CloudProvider, ProviderType, ProviderConfig } from '../types/cloud';
import { AWSProvider } from '../providers/aws/aws-provider';
import { AzureProvider } from '../providers/azure/azure-provider';
import { GCPProvider } from '../providers/gcp/gcp-provider';
import { Logger } from '../utils/logger';
import { OrchestratorError, ErrorCode } from '../types/errors';

export class ProviderManager {
  private readonly providers: Map<ProviderType, CloudProvider> = new Map();
  private readonly logger: Logger;
  private initialized = false;

  constructor(private readonly configs: Record<ProviderType, ProviderConfig>) {
    this.logger = new Logger('ProviderManager');
  }

  async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing cloud providers...');

      const initPromises = Object.entries(this.configs).map(async ([type, config]) => {
        const providerType = type as ProviderType;
        const provider = this.createProvider(providerType, config);
        
        await provider.initialize();
        this.providers.set(providerType, provider);
        
        this.logger.info(`Initialized ${providerType} provider`);
      });

      await Promise.all(initPromises);
      this.initialized = true;
      this.logger.info(`Initialized ${this.providers.size} cloud providers`);
    } catch (error) {
      this.logger.error('Failed to initialize providers', error);
      throw new OrchestratorError(
        ErrorCode.PROVIDER_INITIALIZATION_FAILED,
        `Provider initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { originalError: error }
      );
    }
  }

  getProvider(type: ProviderType): CloudProvider {
    this.validateInitialized();
    
    const provider = this.providers.get(type);
    if (!provider) {
      throw new OrchestratorError(
        ErrorCode.PROVIDER_NOT_FOUND,
        `Provider ${type} not found or not initialized`,
        { providerType: type, availableProviders: Array.from(this.providers.keys()) }
      );
    }
    
    return provider;
  }

  getAllProviders(): CloudProvider[] {
    this.validateInitialized();
    return Array.from(this.providers.values());
  }

  getAvailableProviderTypes(): ProviderType[] {
    return Array.from(this.providers.keys());
  }

  hasProvider(type: ProviderType): boolean {
    return this.providers.has(type);
  }

  async validateProviderHealth(): Promise<Record<ProviderType, boolean>> {
    this.validateInitialized();
    
    const healthChecks = Array.from(this.providers.entries()).map(async ([type, provider]) => {
      try {
        await provider.validateConnection?.();
        return [type, true] as const;
      } catch (error) {
        this.logger.warn(`Provider ${type} health check failed`, error);
        return [type, false] as const;
      }
    });

    const results = await Promise.all(healthChecks);
    return Object.fromEntries(results) as Record<ProviderType, boolean>;
  }

  private createProvider(type: ProviderType, config: ProviderConfig): CloudProvider {
    switch (type) {
      case 'aws':
        return new AWSProvider(config);
      case 'azure':
        return new AzureProvider(config);
      case 'gcp':
        return new GCPProvider(config);
      default:
        throw new OrchestratorError(
          ErrorCode.UNSUPPORTED_PROVIDER,
          `Unsupported provider type: ${type}`,
          { providerType: type }
        );
    }
  }

  private validateInitialized(): void {
    if (!this.initialized) {
      throw new OrchestratorError(
        ErrorCode.PROVIDER_NOT_INITIALIZED,
        'Provider manager has not been initialized',
        { initialized: this.initialized }
      );
    }
  }

  async cleanup(): Promise<void> {
    this.logger.info('Cleaning up providers...');
    
    const cleanupPromises = Array.from(this.providers.values()).map(async (provider) => {
      try {
        await provider.cleanup?.();
      } catch (error) {
        this.logger.warn('Provider cleanup failed', error);
      }
    });

    await Promise.allSettled(cleanupPromises);
    this.providers.clear();
    this.initialized = false;
    
    this.logger.info('Provider cleanup completed');
  }
}