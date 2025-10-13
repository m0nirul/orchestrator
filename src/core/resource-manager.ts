import { CloudProvider, Resource, ResourceType, ResourceConfig } from '../types/cloud';
import { DeploymentConfig, DeploymentStatus } from '../types/orchestrator';
import { logger } from '../utils/logger';
import { OrchestratorError, ErrorCode } from '../types/errors';
import { validateResourceConfig } from '../utils/validation';

export interface ResourceConflict {
  resource: Resource;
  provider: CloudProvider;
  conflictType: 'naming' | 'dependency' | 'capacity';
  details: string;
}

export class ResourceManager {
  private resources: Map<string, Resource> = new Map();
  private resourceLocks: Map<string, boolean> = new Map();
  private providerCapacity: Map<CloudProvider, Map<ResourceType, number>> = new Map();

  constructor() {
    this.initializeProviderCapacity();
  }

  private initializeProviderCapacity(): void {
    const providers: CloudProvider[] = ['aws', 'azure', 'gcp'];
    providers.forEach(provider => {
      this.providerCapacity.set(provider, new Map([
        ['compute', 1000],
        ['storage', 10000],
        ['network', 500],
        ['database', 100]
      ]));
    });
  }

  async allocateResource(
    config: ResourceConfig,
    provider: CloudProvider,
    deploymentId: string
  ): Promise<Resource> {
    logger.info(`Allocating resource for deployment ${deploymentId}`, {
      type: config.type,
      provider,
      name: config.name
    });

    const validation = validateResourceConfig(config);
    if (!validation.isValid) {
      throw new OrchestratorError(
        `Invalid resource configuration: ${validation.errors.join(', ')}`,
        ErrorCode.VALIDATION_ERROR
      );
    }

    const resourceKey = this.generateResourceKey(config.name, provider);
    
    // Check for resource conflicts
    const conflicts = await this.checkResourceConflicts(config, provider, deploymentId);
    if (conflicts.length > 0) {
      await this.resolveResourceConflicts(conflicts, deploymentId);
    }

    // Acquire lock for resource allocation
    await this.acquireResourceLock(resourceKey);

    try {
      // Check provider capacity
      if (!this.hasCapacity(provider, config.type, config.size || 1)) {
        throw new OrchestratorError(
          `Insufficient capacity for ${config.type} on ${provider}`,
          ErrorCode.RESOURCE_ERROR
        );
      }

      const resource: Resource = {
        id: this.generateResourceId(),
        name: config.name,
        type: config.type,
        provider,
        status: 'pending',
        config,
        createdAt: new Date(),
        deploymentId,
        tags: {
          ...config.tags,
          managedBy: 'orchestrator',
          deploymentId
        }
      };

      // Update capacity tracking
      this.updateCapacity(provider, config.type, -(config.size || 1));
      
      this.resources.set(resource.id, resource);
      
      logger.info(`Resource allocated successfully`, {
        resourceId: resource.id,
        provider,
        type: config.type
      });

      return resource;
    } finally {
      this.releaseResourceLock(resourceKey);
    }
  }

  async deallocateResource(resourceId: string): Promise<void> {
    const resource = this.resources.get(resourceId);
    if (!resource) {
      throw new OrchestratorError(
        `Resource not found: ${resourceId}`,
        ErrorCode.RESOURCE_ERROR
      );
    }

    const resourceKey = this.generateResourceKey(resource.name, resource.provider);
    await this.acquireResourceLock(resourceKey);

    try {
      resource.status = 'terminating';
      
      // Restore capacity
      this.updateCapacity(resource.provider, resource.type, resource.config.size || 1);
      
      this.resources.delete(resourceId);
      
      logger.info(`Resource deallocated`, {
        resourceId,
        provider: resource.provider,
        type: resource.type
      });
    } finally {
      this.releaseResourceLock(resourceKey);
    }
  }

  private async checkResourceConflicts(
    config: ResourceConfig,
    provider: CloudProvider,
    deploymentId: string
  ): Promise<ResourceConflict[]> {
    const conflicts: ResourceConflict[] = [];
    
    // Check for naming conflicts
    for (const [_, resource] of this.resources) {
      if (resource.name === config.name && 
          resource.provider === provider && 
          resource.deploymentId !== deploymentId) {
        conflicts.push({
          resource,
          provider,
          conflictType: 'naming',
          details: `Resource name '${config.name}' already exists on ${provider}`
        });
      }
    }

    // Check for dependency conflicts
    if (config.dependencies) {
      for (const dependency of config.dependencies) {
        const dependentResource = Array.from(this.resources.values())
          .find(r => r.name === dependency && r.provider === provider);
        
        if (!dependentResource) {
          conflicts.push({
            resource: {} as Resource,
            provider,
            conflictType: 'dependency',
            details: `Dependency '${dependency}' not found on ${provider}`
          });
        }
      }
    }

    return conflicts;
  }

  private async resolveResourceConflicts(
    conflicts: ResourceConflict[],
    deploymentId: string
  ): Promise<void> {
    for (const conflict of conflicts) {
      logger.warn(`Resolving resource conflict`, {
        type: conflict.conflictType,
        details: conflict.details,
        deploymentId
      });

      switch (conflict.conflictType) {
        case 'naming':
          throw new OrchestratorError(
            `Naming conflict: ${conflict.details}`,
            ErrorCode.RESOURCE_CONFLICT
          );
        
        case 'dependency':
          throw new OrchestratorError(
            `Dependency conflict: ${conflict.details}`,
            ErrorCode.DEPENDENCY_ERROR
          );
        
        case 'capacity':
          // Attempt to free up resources or suggest alternative providers
          logger.info('Attempting capacity optimization for conflict resolution');
          break;
      }
    }
  }

  private async acquireResourceLock(resourceKey: string): Promise<void> {
    const maxAttempts = 10;
    const delayMs = 100;
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (!this.resourceLocks.get(resourceKey)) {
        this.resourceLocks.set(resourceKey, true);
        return;
      }
      
      await new Promise(resolve => setTimeout(resolve, delayMs * Math.pow(2, attempt)));
    }
    
    throw new OrchestratorError(
      `Failed to acquire lock for resource: ${resourceKey}`,
      ErrorCode.RESOURCE_ERROR
    );
  }

  private releaseResourceLock(resourceKey: string): void {
    this.resourceLocks.delete(resourceKey);
  }

  private hasCapacity(provider: CloudProvider, type: ResourceType, size: number): boolean {
    const capacity = this.providerCapacity.get(provider)?.get(type) || 0;
    return capacity >= size;
  }

  private updateCapacity(provider: CloudProvider, type: ResourceType, delta: number): void {
    const providerMap = this.providerCapacity.get(provider);
    if (providerMap) {
      const currentCapacity = providerMap.get(type) || 0;
      providerMap.set(type, Math.max(0, currentCapacity + delta));
    }
  }

  private generateResourceKey(name: string, provider: CloudProvider): string {
    return `${provider}:${name}`;
  }

  private generateResourceId(): string {
    return `res_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getResource(resourceId: string): Resource | undefined {
    return this.resources.get(resourceId);
  }

  getResourcesByDeployment(deploymentId: string): Resource[] {
    return Array.from(this.resources.values())
      .filter(resource => resource.deploymentId === deploymentId);
  }

  getResourcesByProvider(provider: CloudProvider): Resource[] {
    return Array.from(this.resources.values())
      .filter(resource => resource.provider === provider);
  }

  getProviderCapacity(provider: CloudProvider): Map<ResourceType, number> {
    return this.providerCapacity.get(provider) || new Map();
  }

  getAllResources(): Resource[] {
    return Array.from(this.resources.values());
  }
}