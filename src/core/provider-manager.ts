import { CloudProvider, ProviderType, CloudProviderConfig } from '../types/cloud';
import { ICloudProvider } from '../interfaces/providers';
import { AWSProvider } from '../providers/aws/aws-provider';
import { AzureProvider } from '../providers/azure/azure-provider';
import { GCPProvider } from '../providers/gcp/gcp-provider';
import { logger } from '../utils/logger';

export class ProviderManager {
  private providers: Map<ProviderType, ICloudProvider> = new Map();
  private initializationPromises: Map<ProviderType, Promise<void>> = new Map();

  async initializeProvider(config: CloudProviderConfig): Promise<void> {
    const { type, credentials, region } = config;
    
    // Check if provider is already being initialized
    if (this.initializationPromises.has(type)) {
      logger.info(`Provider ${type} is already being initialized, waiting...`);
      return this.initializationPromises.get(type)!;
    }

    // Check if provider is already initialized
    if (this.providers.has(type)) {
      logger.info(`Provider ${type} is already initialized`);
      return Promise.resolve();
    }

    const initPromise = this._initializeProviderInternal(config);
    this.initializationPromises.set(type, initPromise);
    
    try {
      await initPromise;
    } finally {
      this.initializationPromises.delete(type);
    }
  }

  private async _initializeProviderInternal(config: CloudProviderConfig): Promise<void> {
    const { type, credentials, region } = config;
    
    try {
      logger.info(`Initializing provider: ${type}`);
      
      let provider: ICloudProvider;
      
      switch (type) {
        case ProviderType.AWS:
          provider = new AWSProvider(credentials, region);
          break;
        case ProviderType.AZURE:
          provider = new AzureProvider(credentials, region);
          break;
        case ProviderType.GCP:
          provider = new GCPProvider(credentials, region);
          break;
        default:
          throw new Error(`Unsupported provider type: ${type}`);
      }
      
      await provider.initialize();
      this.providers.set(type, provider);
      
      logger.info(`Successfully initialized provider: ${type}`);
    } catch (error) {
      logger.error(`Failed to initialize provider ${type}:`, error);
      throw new Error(`Provider initialization failed for ${type}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  getProvider(type: ProviderType): ICloudProvider {
    const provider = this.providers.get(type);
    if (!provider) {
      throw new Error(`Provider ${type} is not initialized`);
    }
    return provider;
  }

  hasProvider(type: ProviderType): boolean {
    return this.providers.has(type);
  }

  async getAllProviders(): Promise<ICloudProvider[]> {
    // Wait for any pending initializations
    const pendingPromises = Array.from(this.initializationPromises.values());
    if (pendingPromises.length > 0) {
      await Promise.all(pendingPromises);
    }
    
    return Array.from(this.providers.values());
  }

  getAvailableProviderTypes(): ProviderType[] {
    return Array.from(this.providers.keys());
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down provider manager...');
    
    // Wait for any pending initializations to complete
    const pendingPromises = Array.from(this.initializationPromises.values());
    if (pendingPromises.length > 0) {
      logger.info('Waiting for pending provider initializations to complete...');
      await Promise.allSettled(pendingPromises);
    }
    
    // Shutdown all providers
    const shutdownPromises = Array.from(this.providers.values()).map(async (provider) => {
      try {
        if (typeof provider.shutdown === 'function') {
          await provider.shutdown();
        }
      } catch (error) {
        logger.error('Error during provider shutdown:', error);
      }
    });
    
    await Promise.allSettled(shutdownPromises);
    
    this.providers.clear();
    this.initializationPromises.clear();
    
    logger.info('Provider manager shutdown complete');
  }
}