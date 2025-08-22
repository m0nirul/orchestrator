import { EventEmitter } from 'events';
import { CloudProvider, CloudResource, DeploymentConfig } from '../types/cloud';
import { OrchestratorConfig, ScalingPolicy } from '../types/orchestrator';
import { ApiResponse, DeploymentResponse, ScalingResponse } from '../types/responses';
import { OrchestratorError, ErrorCode, ProviderError } from '../types/errors';
import { ProviderManager } from './provider-manager';
import { ResourceManager } from './resource-manager';
import { Predictor } from '../ml/predictor';
import { CostAnalyzer } from '../cost/analyzer';
import { AutoScaler } from '../scaling/auto-scaler';
import { HealthMonitor } from '../monitoring/health-monitor';
import { Logger } from '../utils/logger';

export class Orchestrator extends EventEmitter {
  private providerManager: ProviderManager;
  private resourceManager: ResourceManager;
  private predictor: Predictor;
  private costAnalyzer: CostAnalyzer;
  private autoScaler: AutoScaler;
  private healthMonitor: HealthMonitor;
  private logger: Logger;
  private config: OrchestratorConfig;

  constructor(config: OrchestratorConfig) {
    super();
    this.config = config;
    this.logger = new Logger('Orchestrator');
    
    this.providerManager = new ProviderManager(config.providers);
    this.resourceManager = new ResourceManager();
    this.predictor = new Predictor(config.ml);
    this.costAnalyzer = new CostAnalyzer(config.cost);
    this.autoScaler = new AutoScaler(config.scaling);
    this.healthMonitor = new HealthMonitor(config.monitoring);

    this.setupEventListeners();
  }

  async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing orchestrator...');
      
      await this.providerManager.initialize();
      await this.predictor.initialize();
      await this.costAnalyzer.initialize();
      await this.healthMonitor.start();
      
      this.logger.info('Orchestrator initialized successfully');
      this.emit('initialized');
    } catch (error) {
      this.logger.error('Failed to initialize orchestrator', error);
      throw new OrchestratorError(
        'Orchestrator initialization failed',
        ErrorCode.CONFIGURATION_ERROR,
        undefined,
        undefined,
        { originalError: error }
      );
    }
  }

  async deploy(config: DeploymentConfig): Promise<ApiResponse<DeploymentResponse>> {
    try {
      this.logger.info(`Deploying resource: ${config.name}`);
      
      // Validate deployment configuration
      this.validateDeploymentConfig(config);
      
      // Get optimal provider based on requirements and cost
      const provider = await this.selectOptimalProvider(config);
      
      // Deploy resource
      const resource = await this.providerManager.deploy(provider, config);
      
      // Register resource for monitoring
      await this.resourceManager.register(resource);
      
      // Start monitoring
      await this.healthMonitor.addResource(resource.id);
      
      const response: DeploymentResponse = {
        resourceId: resource.id,
        status: 'deployed',
        provider: resource.provider,
        region: resource.region,
        endpoint: resource.endpoint,
        cost: resource.cost,
        estimatedMonthlyBilling: await this.costAnalyzer.estimateMonthlyBilling(resource)
      };
      
      this.emit('resource:deployed', resource);
      this.logger.info(`Resource deployed successfully: ${resource.id}`);
      
      return {
        success: true,
        data: response,
        metadata: {
          provider: provider,
          resourceId: resource.id,
          timestamp: new Date(),
          cost: resource.cost
        }
      };
    } catch (error) {
      this.logger.error('Deployment failed', error);
      
      if (error instanceof OrchestratorError) {
        return {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            provider: error.provider,
            resourceId: error.resourceId,
            details: error.details,
            timestamp: new Date()
          }
        };
      }
      
      return {
        success: false,
        error: {
          code: ErrorCode.DEPLOYMENT_FAILED,
          message: 'Deployment failed due to unexpected error',
          details: { originalError: error instanceof Error ? error.message : String(error) },
          timestamp: new Date()
        }
      };
    }
  }

  async scale(resourceId: string, targetCapacity: number): Promise<ApiResponse<ScalingResponse>> {
    try {
      const resource = await this.resourceManager.get(resourceId);
      if (!resource) {
        throw new OrchestratorError(
          `Resource not found: ${resourceId}`,
          ErrorCode.RESOURCE_NOT_FOUND,
          undefined,
          resourceId
        );
      }

      const previousCapacity = resource.capacity;
      const scaledResource = await this.providerManager.scale(resource.provider, resourceId, targetCapacity);
      
      await this.resourceManager.update(scaledResource);
      
      const response: ScalingResponse = {
        resourceId,
        previousCapacity,
        newCapacity: targetCapacity,
        provider: resource.provider,
        scalingReason: 'Manual scaling request',
        estimatedCostImpact: await this.costAnalyzer.calculateScalingCostImpact(
          resource,
          targetCapacity
        )
      };
      
      this.emit('resource:scaled', scaledResource);
      this.logger.info(`Resource scaled: ${resourceId} from ${previousCapacity} to ${targetCapacity}`);
      
      return {
        success: true,
        data: response,
        metadata: {
          provider: resource.provider,
          resourceId,
          timestamp: new Date()
        }
      };
    } catch (error) {
      this.logger.error('Scaling failed', error);
      
      if (error instanceof OrchestratorError) {
        return {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            provider: error.provider,
            resourceId: error.resourceId,
            details: error.details,
            timestamp: new Date()
          }
        };
      }
      
      return {
        success: false,
        error: {
          code: ErrorCode.SCALING_FAILED,
          message: 'Scaling failed due to unexpected error',
          resourceId,
          details: { originalError: error instanceof Error ? error.message : String(error) },
          timestamp: new Date()
        }
      };
    }
  }

  private validateDeploymentConfig(config: DeploymentConfig): void {
    if (!config.name?.trim()) {
      throw new ValidationError('Deployment name is required', 'name', config.name);
    }
    
    if (!config.type) {
      throw new ValidationError('Resource type is required', 'type', config.type);
    }
    
    if (!config.requirements?.cpu || config.requirements.cpu <= 0) {
      throw new ValidationError('Valid CPU requirement is required', 'requirements.cpu', config.requirements?.cpu);
    }
    
    if (!config.requirements?.memory || config.requirements.memory <= 0) {
      throw new ValidationError('Valid memory requirement is required', 'requirements.memory', config.requirements?.memory);
    }
  }

  private async selectOptimalProvider(config: DeploymentConfig): Promise<CloudProvider> {
    const availableProviders = this.providerManager.getAvailableProviders();
    
    if (config.preferredProvider && availableProviders.includes(config.preferredProvider)) {
      return config.preferredProvider;
    }
    
    // Use cost analyzer to find the most cost-effective provider
    const costComparison = await this.costAnalyzer.compareProviders(config, availableProviders);
    return costComparison.cheapest.provider;
  }

  private setupEventListeners(): void {
    this.autoScaler.on('scaling:required', async (event) => {
      try {
        await this.scale(event.resourceId, event.targetCapacity);
      } catch (error) {
        this.logger.error(`Auto-scaling failed for resource ${event.resourceId}`, error);
        this.emit('scaling:failed', { resourceId: event.resourceId, error });
      }
    });

    this.healthMonitor.on('health:degraded', (event) => {
      this.logger.warn(`Resource health degraded: ${event.resourceId}`);
      this.emit('resource:unhealthy', event);
    });

    this.costAnalyzer.on('cost:anomaly', (event) => {
      this.logger.warn(`Cost anomaly detected: ${event.resourceId}`);
      this.emit('cost:anomaly', event);
    });
  }

  async shutdown(): Promise<void> {
    try {
      this.logger.info('Shutting down orchestrator...');
      
      await this.healthMonitor.stop();
      await this.autoScaler.stop();
      await this.providerManager.cleanup();
      
      this.logger.info('Orchestrator shutdown complete');
      this.emit('shutdown');
    } catch (error) {
      this.logger.error('Error during shutdown', error);
      throw error;
    }
  }
}