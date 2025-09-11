import { CloudProvider, DeploymentConfig, ResourceAllocation } from '../types/cloud';
import { OrchestratorConfig, OrchestratorState } from '../types/orchestrator';
import { ProviderManager } from './provider-manager';
import { ResourceManager } from './resource-manager';
import { AutoScaler } from '../scaling/auto-scaler';
import { CostAnalyzer } from '../cost/analyzer';
import { HealthMonitor } from '../monitoring/health-monitor';
import { Logger } from '../utils/logger';
import { OrchestratorError, ErrorCode } from '../types/errors';
import { OrchestratorResponse } from '../types/responses';

export class Orchestrator {
  private readonly config: OrchestratorConfig;
  private readonly providerManager: ProviderManager;
  private readonly resourceManager: ResourceManager;
  private readonly autoScaler: AutoScaler;
  private readonly costAnalyzer: CostAnalyzer;
  private readonly healthMonitor: HealthMonitor;
  private readonly logger: Logger;
  private state: OrchestratorState = 'initializing';

  constructor(config: OrchestratorConfig) {
    this.config = config;
    this.logger = new Logger('Orchestrator');
    this.providerManager = new ProviderManager(config.providers);
    this.resourceManager = new ResourceManager(this.providerManager);
    this.autoScaler = new AutoScaler(config.scaling || {});
    this.costAnalyzer = new CostAnalyzer(config.costOptimization || {});
    this.healthMonitor = new HealthMonitor();
  }

  async initialize(): Promise<OrchestratorResponse<void>> {
    try {
      this.logger.info('Initializing orchestrator...');
      this.state = 'initializing';

      await this.providerManager.initialize();
      await this.healthMonitor.start();
      
      this.state = 'ready';
      this.logger.info('Orchestrator initialized successfully');
      
      return {
        success: true,
        data: undefined,
        timestamp: new Date()
      };
    } catch (error) {
      this.state = 'error';
      const orchestratorError = new OrchestratorError(
        ErrorCode.INITIALIZATION_FAILED,
        `Failed to initialize orchestrator: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { originalError: error }
      );
      
      this.logger.error('Orchestrator initialization failed', orchestratorError);
      
      return {
        success: false,
        error: orchestratorError,
        timestamp: new Date()
      };
    }
  }

  async deploy(config: DeploymentConfig): Promise<OrchestratorResponse<ResourceAllocation[]>> {
    try {
      this.validateState();
      this.logger.info(`Starting deployment: ${config.name}`);

      const allocations = await this.resourceManager.allocateResources(config);
      
      // Start monitoring and auto-scaling for the deployment
      this.healthMonitor.addDeployment(config.name, allocations);
      await this.autoScaler.enableForDeployment(config.name, allocations);
      
      this.logger.info(`Deployment completed: ${config.name}`);
      
      return {
        success: true,
        data: allocations,
        timestamp: new Date()
      };
    } catch (error) {
      const orchestratorError = this.handleError(
        error,
        ErrorCode.DEPLOYMENT_FAILED,
        `Deployment failed for ${config.name}`
      );
      
      return {
        success: false,
        error: orchestratorError,
        timestamp: new Date()
      };
    }
  }

  async optimize(): Promise<OrchestratorResponse<void>> {
    try {
      this.validateState();
      this.logger.info('Starting cost optimization...');

      const analysis = await this.costAnalyzer.analyzeCurrentCosts();
      const recommendations = await this.costAnalyzer.getOptimizationRecommendations(analysis);
      
      if (recommendations.length > 0) {
        await this.resourceManager.applyOptimizations(recommendations);
        this.logger.info(`Applied ${recommendations.length} cost optimizations`);
      } else {
        this.logger.info('No cost optimizations needed');
      }
      
      return {
        success: true,
        data: undefined,
        timestamp: new Date()
      };
    } catch (error) {
      const orchestratorError = this.handleError(
        error,
        ErrorCode.OPTIMIZATION_FAILED,
        'Cost optimization failed'
      );
      
      return {
        success: false,
        error: orchestratorError,
        timestamp: new Date()
      };
    }
  }

  async shutdown(): Promise<OrchestratorResponse<void>> {
    try {
      this.logger.info('Shutting down orchestrator...');
      this.state = 'shutting-down';

      await this.autoScaler.disable();
      await this.healthMonitor.stop();
      await this.resourceManager.cleanup();
      
      this.state = 'stopped';
      this.logger.info('Orchestrator shut down successfully');
      
      return {
        success: true,
        data: undefined,
        timestamp: new Date()
      };
    } catch (error) {
      const orchestratorError = this.handleError(
        error,
        ErrorCode.SHUTDOWN_FAILED,
        'Orchestrator shutdown failed'
      );
      
      return {
        success: false,
        error: orchestratorError,
        timestamp: new Date()
      };
    }
  }

  getState(): OrchestratorState {
    return this.state;
  }

  private validateState(): void {
    if (this.state !== 'ready') {
      throw new OrchestratorError(
        ErrorCode.INVALID_STATE,
        `Orchestrator is not ready. Current state: ${this.state}`,
        { currentState: this.state }
      );
    }
  }

  private handleError(
    error: unknown,
    code: ErrorCode,
    message: string
  ): OrchestratorError {
    if (error instanceof OrchestratorError) {
      return error;
    }
    
    const orchestratorError = new OrchestratorError(
      code,
      `${message}: ${error instanceof Error ? error.message : 'Unknown error'}`,
      { originalError: error }
    );
    
    this.logger.error(message, orchestratorError);
    return orchestratorError;
  }
}