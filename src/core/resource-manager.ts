import { CloudProvider, CloudResource, ResourceType, ResourceStatus } from '../types/cloud';
import { ProviderManager } from './provider-manager';
import { Logger } from '../utils/logger';

interface ResourceInventory {
  resources: Map<string, CloudResource>;
  lastUpdated: Date;
  providerCounts: Map<string, number>;
}

interface DiscoveryOptions {
  providers?: string[];
  resourceTypes?: ResourceType[];
  regions?: string[];
  includeTerminated?: boolean;
}

export class ResourceManager {
  private inventory: ResourceInventory;
  private providerManager: ProviderManager;
  private logger: Logger;
  private discoveryInterval?: NodeJS.Timeout;

  constructor(providerManager: ProviderManager) {
    this.providerManager = providerManager;
    this.logger = new Logger('ResourceManager');
    this.inventory = {
      resources: new Map(),
      lastUpdated: new Date(),
      providerCounts: new Map()
    };
  }

  async discoverResources(options: DiscoveryOptions = {}): Promise<CloudResource[]> {
    this.logger.info('Starting resource discovery', options);
    const discoveredResources: CloudResource[] = [];
    const providers = await this.providerManager.getProviders(options.providers);

    for (const provider of providers) {
      try {
        const resources = await this.discoverProviderResources(provider, options);
        discoveredResources.push(...resources);
        this.logger.info(`Discovered ${resources.length} resources from ${provider.name}`);
      } catch (error) {
        this.logger.error(`Failed to discover resources from ${provider.name}:`, error);
      }
    }

    await this.updateInventory(discoveredResources);
    return discoveredResources;
  }

  private async discoverProviderResources(
    provider: CloudProvider,
    options: DiscoveryOptions
  ): Promise<CloudResource[]> {
    const resources: CloudResource[] = [];
    const resourceTypes = options.resourceTypes || Object.values(ResourceType);
    const regions = options.regions || await provider.getAvailableRegions();

    for (const region of regions) {
      for (const resourceType of resourceTypes) {
        try {
          const regionResources = await provider.listResources({
            type: resourceType,
            region,
            includeTerminated: options.includeTerminated || false
          });
          resources.push(...regionResources);
        } catch (error) {
          this.logger.warn(
            `Failed to discover ${resourceType} in ${region} for ${provider.name}:`,
            error
          );
        }
      }
    }

    return resources;
  }

  private async updateInventory(resources: CloudResource[]): Promise<void> {
    const newInventory = new Map<string, CloudResource>();
    const providerCounts = new Map<string, number>();

    for (const resource of resources) {
      newInventory.set(resource.id, resource);
      
      const providerName = resource.provider;
      providerCounts.set(
        providerName,
        (providerCounts.get(providerName) || 0) + 1
      );
    }

    // Merge with existing inventory for resources not rediscovered
    for (const [id, existingResource] of this.inventory.resources) {
      if (!newInventory.has(id)) {
        // Mark as potentially stale if not found in recent discovery
        const staleResource = {
          ...existingResource,
          status: ResourceStatus.UNKNOWN,
          lastSeen: existingResource.lastSeen || new Date()
        };
        newInventory.set(id, staleResource);
      }
    }

    this.inventory = {
      resources: newInventory,
      lastUpdated: new Date(),
      providerCounts
    };

    this.logger.info(
      `Updated inventory: ${newInventory.size} total resources across ${providerCounts.size} providers`
    );
  }

  getResource(resourceId: string): CloudResource | undefined {
    return this.inventory.resources.get(resourceId);
  }

  getResourcesByProvider(providerName: string): CloudResource[] {
    return Array.from(this.inventory.resources.values())
      .filter(resource => resource.provider === providerName);
  }

  getResourcesByType(type: ResourceType): CloudResource[] {
    return Array.from(this.inventory.resources.values())
      .filter(resource => resource.type === type);
  }

  getResourcesByStatus(status: ResourceStatus): CloudResource[] {
    return Array.from(this.inventory.resources.values())
      .filter(resource => resource.status === status);
  }

  getInventoryStats(): {
    totalResources: number;
    byProvider: Record<string, number>;
    byType: Record<string, number>;
    byStatus: Record<string, number>;
    lastUpdated: Date;
  } {
    const byType: Record<string, number> = {};
    const byStatus: Record<string, number> = {};

    for (const resource of this.inventory.resources.values()) {
      byType[resource.type] = (byType[resource.type] || 0) + 1;
      byStatus[resource.status] = (byStatus[resource.status] || 0) + 1;
    }

    return {
      totalResources: this.inventory.resources.size,
      byProvider: Object.fromEntries(this.inventory.providerCounts),
      byType,
      byStatus,
      lastUpdated: this.inventory.lastUpdated
    };
  }

  startPeriodicDiscovery(intervalMinutes: number = 30): void {
    if (this.discoveryInterval) {
      this.stopPeriodicDiscovery();
    }

    this.logger.info(`Starting periodic resource discovery every ${intervalMinutes} minutes`);
    
    this.discoveryInterval = setInterval(async () => {
      try {
        await this.discoverResources();
      } catch (error) {
        this.logger.error('Periodic resource discovery failed:', error);
      }
    }, intervalMinutes * 60 * 1000);
  }

  stopPeriodicDiscovery(): void {
    if (this.discoveryInterval) {
      clearInterval(this.discoveryInterval);
      this.discoveryInterval = undefined;
      this.logger.info('Stopped periodic resource discovery');
    }
  }

  async refreshResource(resourceId: string): Promise<CloudResource | null> {
    const resource = this.inventory.resources.get(resourceId);
    if (!resource) {
      this.logger.warn(`Resource ${resourceId} not found in inventory`);
      return null;
    }

    try {
      const provider = await this.providerManager.getProvider(resource.provider);
      if (!provider) {
        throw new Error(`Provider ${resource.provider} not available`);
      }

      const refreshedResource = await provider.getResource(resourceId);
      if (refreshedResource) {
        this.inventory.resources.set(resourceId, refreshedResource);
        this.logger.info(`Refreshed resource ${resourceId}`);
      }
      
      return refreshedResource;
    } catch (error) {
      this.logger.error(`Failed to refresh resource ${resourceId}:`, error);
      return null;
    }
  }
}