import { logger } from '../utils/logger';
import { CloudProvider } from '../types/cloud';
import { ICloudProvider } from '../interfaces/providers';
import { ResourceManager } from './resource-manager';
import { CostAnalyzer } from '../cost/analyzer';

export interface DeploymentConfig {
  id: string;
  name: string;
  provider: CloudProvider;
  region: string;
  resources: DeploymentResource[];
  scalingPolicy?: ScalingPolicy;
  costBudget?: CostBudget;
}

export interface DeploymentResource {
  type: string;
  name: string;
  config: Record<string, any>;
  dependencies?: string[];
}

export interface ScalingPolicy {
  minInstances: number;
  maxInstances: number;
  targetCPU?: number;
  targetMemory?: number;
  scaleUpThreshold: number;
  scaleDownThreshold: number;
}

export interface CostBudget {
  maxMonthlyCost: number;
  alertThreshold: number;
  currency: string;
}

export interface DeploymentStatus {
  id: string;
  status: 'pending' | 'deploying' | 'running' | 'scaling' | 'failed' | 'stopped';
  resources: ResourceStatus[];
  totalCost: number;
  lastUpdated: Date;
}

export interface ResourceStatus {
  name: string;
  type: string;
  status: 'creating' | 'running' | 'stopped' | 'failed';
  resourceId?: string;
  cost: number;
}

export class DeploymentService {
  private resourceManager: ResourceManager;
  private costAnalyzer: CostAnalyzer;
  private deployments: Map<string, DeploymentStatus> = new Map();

  constructor(resourceManager: ResourceManager, costAnalyzer: CostAnalyzer) {
    this.resourceManager = resourceManager;
    this.costAnalyzer = costAnalyzer;
  }

  async deploy(config: DeploymentConfig, provider: ICloudProvider): Promise<DeploymentStatus> {
    logger.info(`Starting deployment: ${config.name}`, { deploymentId: config.id });

    const deployment: DeploymentStatus = {
      id: config.id,
      status: 'pending',
      resources: [],
      totalCost: 0,
      lastUpdated: new Date()
    };

    this.deployments.set(config.id, deployment);

    try {
      deployment.status = 'deploying';
      this.updateDeployment(deployment);

      // Sort resources by dependencies
      const sortedResources = this.sortResourcesByDependencies(config.resources);

      for (const resource of sortedResources) {
        const resourceStatus: ResourceStatus = {
          name: resource.name,
          type: resource.type,
          status: 'creating',
          cost: 0
        };

        deployment.resources.push(resourceStatus);
        this.updateDeployment(deployment);

        try {
          // Deploy resource through provider
          const result = await provider.createResource(resource.type, resource.config);
          resourceStatus.resourceId = result.id;
          resourceStatus.status = 'running';

          // Calculate resource cost
          const cost = await this.costAnalyzer.calculateResourceCost(
            config.provider,
            resource.type,
            resource.config
          );
          resourceStatus.cost = cost;
          deployment.totalCost += cost;

          logger.info(`Resource deployed: ${resource.name}`, {
            deploymentId: config.id,
            resourceId: result.id
          });
        } catch (error) {
          resourceStatus.status = 'failed';
          logger.error(`Failed to deploy resource: ${resource.name}`, {
            deploymentId: config.id,
            error: error.message
          });
          throw error;
        }
      }

      deployment.status = 'running';
      deployment.lastUpdated = new Date();
      this.updateDeployment(deployment);

      // Check cost budget if configured
      if (config.costBudget) {
        await this.checkCostBudget(deployment, config.costBudget);
      }

      logger.info(`Deployment completed: ${config.name}`, {
        deploymentId: config.id,
        totalCost: deployment.totalCost
      });

      return deployment;
    } catch (error) {
      deployment.status = 'failed';
      deployment.lastUpdated = new Date();
      this.updateDeployment(deployment);

      logger.error(`Deployment failed: ${config.name}`, {
        deploymentId: config.id,
        error: error.message
      });

      throw error;
    }
  }

  async stopDeployment(deploymentId: string, provider: ICloudProvider): Promise<void> {
    const deployment = this.deployments.get(deploymentId);
    if (!deployment) {
      throw new Error(`Deployment not found: ${deploymentId}`);
    }

    logger.info(`Stopping deployment: ${deploymentId}`);

    try {
      for (const resource of deployment.resources) {
        if (resource.resourceId && resource.status === 'running') {
          await provider.deleteResource(resource.resourceId);
          resource.status = 'stopped';
        }
      }

      deployment.status = 'stopped';
      deployment.lastUpdated = new Date();
      this.updateDeployment(deployment);

      logger.info(`Deployment stopped: ${deploymentId}`);
    } catch (error) {
      logger.error(`Failed to stop deployment: ${deploymentId}`, { error: error.message });
      throw error;
    }
  }

  getDeploymentStatus(deploymentId: string): DeploymentStatus | undefined {
    return this.deployments.get(deploymentId);
  }

  getAllDeployments(): DeploymentStatus[] {
    return Array.from(this.deployments.values());
  }

  private sortResourcesByDependencies(resources: DeploymentResource[]): DeploymentResource[] {
    const sorted: DeploymentResource[] = [];
    const visited = new Set<string>();
    const visiting = new Set<string>();

    const visit = (resource: DeploymentResource) => {
      if (visiting.has(resource.name)) {
        throw new Error(`Circular dependency detected: ${resource.name}`);
      }
      if (visited.has(resource.name)) {
        return;
      }

      visiting.add(resource.name);

      if (resource.dependencies) {
        for (const depName of resource.dependencies) {
          const dependency = resources.find(r => r.name === depName);
          if (dependency) {
            visit(dependency);
          }
        }
      }

      visiting.delete(resource.name);
      visited.add(resource.name);
      sorted.push(resource);
    };

    for (const resource of resources) {
      visit(resource);
    }

    return sorted;
  }

  private async checkCostBudget(deployment: DeploymentStatus, budget: CostBudget): Promise<void> {
    const monthlyCost = deployment.totalCost * 30 * 24; // Estimate monthly cost

    if (monthlyCost > budget.maxMonthlyCost) {
      logger.warn(`Deployment exceeds cost budget`, {
        deploymentId: deployment.id,
        estimatedMonthlyCost: monthlyCost,
        budgetLimit: budget.maxMonthlyCost
      });
    } else if (monthlyCost > budget.maxMonthlyCost * (budget.alertThreshold / 100)) {
      logger.warn(`Deployment approaching cost budget threshold`, {
        deploymentId: deployment.id,
        estimatedMonthlyCost: monthlyCost,
        thresholdAmount: budget.maxMonthlyCost * (budget.alertThreshold / 100)
      });
    }
  }

  private updateDeployment(deployment: DeploymentStatus): void {
    this.deployments.set(deployment.id, { ...deployment });
  }
}