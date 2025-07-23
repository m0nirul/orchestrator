import { ProviderManager } from './provider-manager';
import { ResourceManager } from './resource-manager';
import { MLPredictor } from '../ml/predictor';
import { CostAnalyzer } from '../cost/analyzer';
import { CloudProviderConfig, ProviderType } from '../types/cloud';
import { OrchestratorConfig, DeploymentRequest } from '../types/orchestrator';
import { logger } from '../utils/logger';

export class Orchestrator {
  private providerManager: ProviderManager;
  private resourceManager: ResourceManager;
  private mlPredictor: MLPredictor;
  private costAnalyzer: CostAnalyzer;
  private isInitialized = false;
  private initializationPromise?: Promise<void>;

  constructor(private config: OrchestratorConfig) {
    this.providerManager = new ProviderManager();
    this.resourceManager = new ResourceManager(this.providerManager);
    this.mlPredictor = new MLPredictor();
    this.costAnalyzer = new CostAnalyzer();
  }

  async initialize(): Promise<void> {
    // Prevent multiple simultaneous initialization attempts
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    if (this.isInitialized) {
      return Promise.resolve();
    }

    this.initializationPromise = this._initializeInternal();
    
    try {
      await this.initializationPromise;
      this.isInitialized = true;
    } catch (error) {
      this.initializationPromise = undefined;
      throw error;
    }
  }

  private async _initializeInternal(): Promise<void> {
    try {
      logger.info('Initializing Orchestrator...');
      
      // Initialize ML Predictor first
      await this.mlPredictor.initialize();
      logger.info('ML Predictor initialized');
      
      // Initialize Cost Analyzer
      await this.costAnalyzer.initialize();
      logger.info('Cost Analyzer initialized');
      
      // Initialize providers in parallel for better performance
      const providerInitPromises = this.config.providers.map(async (providerConfig) => {
        try {
          await this.providerManager.initializeProvider(providerConfig);
          logger.info(`Provider ${providerConfig.type} initialized successfully`);
        } catch (error) {
          logger.error(`Failed to initialize provider ${providerConfig.type}:`, error);
          // Don't throw here to allow other providers to initialize
          // The error will be handled when the provider is actually used
        }
      });
      
      await Promise.allSettled(providerInitPromises);
      
      // Check if at least one provider was initialized successfully
      const availableProviders = this.providerManager.getAvailableProviderTypes();
      if (availableProviders.length === 0) {
        throw new Error('No cloud providers were successfully initialized');
      }
      
      logger.info(`Orchestrator initialized with providers: ${availableProviders.join(', ')}`);
    } catch (error) {
      logger.error('Failed to initialize Orchestrator:', error);
      throw error;
    }
  }

  async deploy(request: DeploymentRequest): Promise<string> {
    this._ensureInitialized();
    
    try {
      logger.info(`Starting deployment: ${request.name}`);
      
      // Get cost predictions for optimal provider selection
      const costPredictions = await this.costAnalyzer.predictCosts(request);
      
      // Get ML-based scaling recommendations
      const scalingRecommendations = await this.mlPredictor.getScalingRecommendations(request);
      
      // Deploy using the resource manager
      const deploymentId = await this.resourceManager.deploy({
        ...request,
        costPredictions,
        scalingRecommendations
      });
      
      logger.info(`Deployment completed successfully: ${deploymentId}`);
      return deploymentId;
    } catch (error) {
      logger.error(`Deployment failed for ${request.name}:`, error);
      throw new Error(`Deployment failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getDeploymentStatus(deploymentId: string): Promise<any> {
    this._ensureInitialized();
    return this.resourceManager.getDeploymentStatus(deploymentId);
  }

  async optimizeCosts(): Promise<void> {
    this._ensureInitialized();
    
    try {
      logger.info('Starting cost optimization...');
      await this.costAnalyzer.optimizeCosts();
      logger.info('Cost optimization completed');
    } catch (error) {
      logger.error('Cost optimization failed:', error);
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down Orchestrator...');
    
    try {
      await Promise.all([
        this.providerManager.shutdown(),
        this.resourceManager.shutdown(),
        this.mlPredictor.shutdown(),
        this.costAnalyzer.shutdown()
      ]);
      
      this.isInitialized = false;
      this.initializationPromise = undefined;
      
      logger.info('Orchestrator shutdown complete');
    } catch (error) {
      logger.error('Error during Orchestrator shutdown:', error);
      throw error;
    }
  }

  private _ensureInitialized(): void {
    if (!this.isInitialized) {
      throw new Error('Orchestrator is not initialized. Call initialize() first.');
    }
  }
}