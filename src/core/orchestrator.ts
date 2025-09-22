import { CloudProvider } from '../interfaces/providers';
import { OrchestratorConfig, DeploymentSpec } from '../types/orchestrator';
import { ProviderManager } from './provider-manager';
import { ResourceManager } from './resource-manager';
import { Deployment } from './deployment';
import { MLPredictor } from '../ml/predictor';
import { CostAnalyzer } from '../cost/analyzer';
import { HealthMonitor } from '../monitoring/health-monitor';
import { AutoScaler } from '../scaling/auto-scaler';
import { Logger } from '../utils/logger';
import { EventEmitter } from 'events';

export class Orchestrator extends EventEmitter {
  private config: OrchestratorConfig;
  private providerManager: ProviderManager;
  private resourceManager: ResourceManager;
  private mlPredictor: MLPredictor;
  private costAnalyzer: CostAnalyzer;
  private healthMonitor: HealthMonitor;
  private autoScaler: AutoScaler;
  private logger: Logger;
  private deployments: Map<string, Deployment> = new Map();
  private isInitialized: boolean = false;
  private isShuttingDown: boolean = false;

  constructor(config: OrchestratorConfig) {
    super();
    this.config = config;
    this.logger = new Logger('Orchestrator');
    this.setMaxListeners(25); // Prevent memory leak warnings
    
    // Initialize components
    this.initializeComponents();
  }

  private initializeComponents(): void {
    this.providerManager = new ProviderManager(this.logger);
    this.resourceManager = new ResourceManager(this.logger);
    this.mlPredictor = new MLPredictor(this.config.ml, this.logger);
    this.costAnalyzer = new CostAnalyzer(this.config.cost, this.logger);
    this.healthMonitor = new HealthMonitor(this.config.monitoring, this.logger);
    this.autoScaler = new AutoScaler(this.config.scaling, this.logger);
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      this.logger.warn('Orchestrator is already initialized');
      return;
    }

    try {
      this.logger.info('Initializing orchestrator...');
      
      // Initialize providers
      await this.providerManager.initialize();
      
      // Start monitoring and scaling
      await this.healthMonitor.startMonitoring();
      await this.autoScaler.startScaling();
      
      // Set up event handlers with proper cleanup
      this.setupEventHandlers();
      
      this.isInitialized = true;
      this.logger.info('Orchestrator initialized successfully');
      
      this.emit('initialized');
    } catch (error) {
      this.logger.error('Failed to initialize orchestrator:', error);
      throw error;
    }
  }

  private setupEventHandlers(): void {
    // Health monitoring events
    this.healthMonitor.on('providerUnhealthy', (event) => {
      this.handleProviderUnhealthy(event);
    });

    // Auto-scaling events
    this.autoScaler.on('scalingAction', (event) => {
      this.handleScalingAction(event);
    });

    // Provider manager events
    this.providerManager.on('providerAdded', (event) => {
      this.healthMonitor.addProvider(event.providerId, event.provider);
      this.autoScaler.addProvider(event.providerId, event.provider);
    });

    this.providerManager.on('providerRemoved', (event) => {
      this.healthMonitor.removeProvider(event.providerId);
      this.autoScaler.removeProvider(event.providerId);
    });
  }

  private handleProviderUnhealthy(event: any): void {
    this.logger.warn(`Provider ${event.providerId} is unhealthy, initiating failover`);
    // Implement failover logic
  }

  private handleScalingAction(event: any): void {
    this.logger.info(`Scaling action executed for provider ${event.providerId}: ${event.action.type}`);
    // Update deployment configurations if needed
  }

  public async deploy(spec: DeploymentSpec): Promise<string> {
    if (!this.isInitialized || this.isShuttingDown) {
      throw new Error('Orchestrator is not properly initialized or is shutting down');
    }

    try {
      const deploymentId = this.generateDeploymentId();
      const deployment = new Deployment(deploymentId, spec, this.providerManager, this.logger);
      
      this.deployments.set(deploymentId, deployment);
      
      await deployment.execute();
      
      this.logger.info(`Deployment ${deploymentId} completed successfully`);
      this.emit('deploymentComplete', { deploymentId, spec });
      
      return deploymentId;
    } catch (error) {
      this.logger.error('Deployment failed:', error);
      this.emit('deploymentFailed', { spec, error });
      throw error;
    }
  }

  public async getDeployment(id: string): Promise<Deployment | undefined> {
    return this.deployments.get(id);
  }

  public async removeDeployment(id: string): Promise<void> {
    const deployment = this.deployments.get(id);
    if (deployment) {
      await deployment.cleanup();
      this.deployments.delete(id);
      this.logger.info(`Deployment ${id} removed`);
    }
  }

  private generateDeploymentId(): string {
    return `deployment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  public async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      this.logger.warn('Orchestrator is already shutting down');
      return;
    }

    this.isShuttingDown = true;
    this.logger.info('Shutting down orchestrator...');

    try {
      // Stop monitoring and scaling first
      await this.healthMonitor?.stopMonitoring();
      await this.autoScaler?.stopScaling();

      // Clean up all deployments
      const cleanupPromises = Array.from(this.deployments.values()).map(
        deployment => deployment.cleanup()
      );
      await Promise.all(cleanupPromises);
      this.deployments.clear();

      // Cleanup components
      await this.healthMonitor?.cleanup();
      await this.autoScaler?.cleanup();
      await this.providerManager?.cleanup();

      // Remove all event listeners to prevent memory leaks
      this.removeAllListeners();
      this.healthMonitor?.removeAllListeners();
      this.autoScaler?.removeAllListeners();
      this.providerManager?.removeAllListeners();

      this.isInitialized = false;
      this.logger.info('Orchestrator shutdown completed');
    } catch (error) {
      this.logger.error('Error during orchestrator shutdown:', error);
      throw error;
    }
  }

  public getStatus(): object {
    return {
      initialized: this.isInitialized,
      shuttingDown: this.isShuttingDown,
      activeDeployments: this.deployments.size,
      providers: this.providerManager?.getProviderCount() || 0
    };
  }
}