import { Logger } from '../utils/logger';
import { CloudResource, ResourceType, ResourceStatus } from '../types/cloud';
import { DeploymentConfig } from '../types/orchestrator';
import { ICloudProvider } from '../interfaces/providers';

interface ResourceConflict {
  resourceId: string;
  conflictType: 'name' | 'network' | 'dependency';
  providers: string[];
  severity: 'low' | 'medium' | 'high';
}

interface AllocationResult {
  success: boolean;
  allocatedResources: CloudResource[];
  conflicts: ResourceConflict[];
  recommendations: string[];
}

export class ResourceManager {
  private logger: Logger;
  private allocatedResources: Map<string, CloudResource> = new Map();
  private providerResources: Map<string, Set<string>> = new Map();

  constructor() {
    this.logger = new Logger('ResourceManager');
  }

  async allocateResources(
    config: DeploymentConfig,
    providers: Map<string, ICloudProvider>
  ): Promise<AllocationResult> {
    this.logger.info('Starting resource allocation', { configId: config.id });
    
    const conflicts: ResourceConflict[] = [];
    const allocatedResources: CloudResource[] = [];
    const recommendations: string[] = [];

    try {
      // Pre-allocation conflict detection
      const potentialConflicts = await this.detectPotentialConflicts(config, providers);
      conflicts.push(...potentialConflicts);

      // Resolve naming conflicts
      const resolvedConfig = await this.resolveNamingConflicts(config, conflicts);
      
      // Allocate resources with conflict resolution
      for (const resource of resolvedConfig.resources) {
        try {
          const provider = providers.get(resource.provider);
          if (!provider) {
            throw new Error(`Provider ${resource.provider} not found`);
          }

          const allocatedResource = await this.allocateResource(resource, provider);
          allocatedResources.push(allocatedResource);
          
          // Track allocation
          this.allocatedResources.set(allocatedResource.id, allocatedResource);
          
          const providerSet = this.providerResources.get(resource.provider) || new Set();
          providerSet.add(allocatedResource.id);
          this.providerResources.set(resource.provider, providerSet);
          
        } catch (error) {
          this.logger.error('Resource allocation failed', {
            resourceId: resource.id,
            error: error.message
          });
          
          // Attempt conflict resolution
          const resolution = await this.resolveAllocationConflict(resource, error);
          if (resolution.success) {
            allocatedResources.push(resolution.resource!);
            recommendations.push(resolution.recommendation!);
          } else {
            conflicts.push({
              resourceId: resource.id,
              conflictType: 'dependency',
              providers: [resource.provider],
              severity: 'high'
            });
          }
        }
      }

      // Validate cross-provider dependencies
      const dependencyConflicts = await this.validateCrossProviderDependencies(
        allocatedResources,
        providers
      );
      conflicts.push(...dependencyConflicts);

      const success = conflicts.filter(c => c.severity === 'high').length === 0;
      
      this.logger.info('Resource allocation completed', {
        success,
        allocatedCount: allocatedResources.length,
        conflictCount: conflicts.length
      });

      return {
        success,
        allocatedResources,
        conflicts,
        recommendations
      };
      
    } catch (error) {
      this.logger.error('Resource allocation failed', { error: error.message });
      return {
        success: false,
        allocatedResources: [],
        conflicts: [{
          resourceId: 'global',
          conflictType: 'dependency',
          providers: Array.from(providers.keys()),
          severity: 'high'
        }],
        recommendations: ['Review deployment configuration and provider connectivity']
      };
    }
  }

  private async detectPotentialConflicts(
    config: DeploymentConfig,
    providers: Map<string, ICloudProvider>
  ): Promise<ResourceConflict[]> {
    const conflicts: ResourceConflict[] = [];
    const resourceNames = new Map<string, string[]>();

    // Check for naming conflicts across providers
    for (const resource of config.resources) {
      const names = resourceNames.get(resource.name) || [];
      names.push(resource.provider);
      resourceNames.set(resource.name, names);
    }

    for (const [name, providerList] of resourceNames) {
      if (providerList.length > 1) {
        conflicts.push({
          resourceId: name,
          conflictType: 'name',
          providers: providerList,
          severity: 'medium'
        });
      }
    }

    return conflicts;
  }

  private async resolveNamingConflicts(
    config: DeploymentConfig,
    conflicts: ResourceConflict[]
  ): Promise<DeploymentConfig> {
    const resolvedConfig = { ...config };
    const nameConflicts = conflicts.filter(c => c.conflictType === 'name');

    for (const conflict of nameConflicts) {
      const conflictedResources = resolvedConfig.resources.filter(
        r => r.name === conflict.resourceId
      );

      conflictedResources.forEach((resource, index) => {
        if (index > 0) {
          resource.name = `${resource.name}-${resource.provider.toLowerCase()}`;
        }
      });
    }

    return resolvedConfig;
  }

  private async allocateResource(
    resource: CloudResource,
    provider: ICloudProvider
  ): Promise<CloudResource> {
    // Validate resource compatibility
    if (!await provider.validateResource(resource)) {
      throw new Error(`Resource ${resource.id} is not compatible with ${provider.getProviderName()}`);
    }

    // Create resource with provider-specific configurations
    const allocatedResource = await provider.createResource(resource);
    
    // Set initial status
    allocatedResource.status = ResourceStatus.PROVISIONING;
    allocatedResource.createdAt = new Date();
    
    return allocatedResource;
  }

  private async resolveAllocationConflict(
    resource: CloudResource,
    error: any
  ): Promise<{ success: boolean; resource?: CloudResource; recommendation?: string }> {
    // Attempt automatic conflict resolution
    if (error.message.includes('already exists')) {
      // Try with modified name
      const modifiedResource = {
        ...resource,
        name: `${resource.name}-${Date.now()}`
      };
      
      return {
        success: true,
        resource: modifiedResource,
        recommendation: `Renamed resource to avoid naming conflict: ${modifiedResource.name}`
      };
    }

    if (error.message.includes('quota exceeded')) {
      return {
        success: false,
        recommendation: `Consider using a different region or provider for ${resource.type}`
      };
    }

    return { success: false };
  }

  private async validateCrossProviderDependencies(
    resources: CloudResource[],
    providers: Map<string, ICloudProvider>
  ): Promise<ResourceConflict[]> {
    const conflicts: ResourceConflict[] = [];
    
    // Check for network connectivity issues
    const networkResources = resources.filter(r => r.type === ResourceType.NETWORK);
    const computeResources = resources.filter(r => r.type === ResourceType.COMPUTE);
    
    for (const compute of computeResources) {
      const requiredNetwork = compute.dependencies?.find(d => d.type === ResourceType.NETWORK);
      if (requiredNetwork) {
        const network = networkResources.find(n => n.id === requiredNetwork.id);
        if (network && network.provider !== compute.provider) {
          conflicts.push({
            resourceId: compute.id,
            conflictType: 'network',
            providers: [compute.provider, network.provider],
            severity: 'high'
          });
        }
      }
    }
    
    return conflicts;
  }

  async deallocateResources(resourceIds: string[]): Promise<void> {
    for (const resourceId of resourceIds) {
      const resource = this.allocatedResources.get(resourceId);
      if (resource) {
        resource.status = ResourceStatus.TERMINATING;
        this.allocatedResources.delete(resourceId);
        
        // Remove from provider tracking
        const providerSet = this.providerResources.get(resource.provider);
        if (providerSet) {
          providerSet.delete(resourceId);
        }
      }
    }
    
    this.logger.info('Resources deallocated', { count: resourceIds.length });
  }

  getAllocatedResources(): CloudResource[] {
    return Array.from(this.allocatedResources.values());
  }

  getResourcesByProvider(provider: string): CloudResource[] {
    const resourceIds = this.providerResources.get(provider) || new Set();
    return Array.from(resourceIds)
      .map(id => this.allocatedResources.get(id))
      .filter(resource => resource !== undefined) as CloudResource[];
  }
}