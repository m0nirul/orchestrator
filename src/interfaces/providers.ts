import { CloudProvider, CloudCredentials, CloudResource, DeploymentConfig } from '../types/cloud';

export interface ICloudProviderAdapter {
  readonly provider: CloudProvider;
  
  authenticate(credentials: CloudCredentials): Promise<void>;
  
  validateCredentials(credentials: CloudCredentials): Promise<boolean>;
  
  createResource(definition: any): Promise<CloudResource>;
  
  updateResource(resourceId: string, updates: any): Promise<CloudResource>;
  
  deleteResource(resourceId: string): Promise<void>;
  
  getResource(resourceId: string): Promise<CloudResource | null>;
  
  listResources(filters?: Record<string, any>): Promise<CloudResource[]>;
  
  getResourceMetrics(resourceId: string, startTime: Date, endTime: Date): Promise<any[]>;
  
  estimateCost(config: DeploymentConfig): Promise<number>;
}

export interface IOrchestrator {
  deployResources(config: DeploymentConfig): Promise<string>;
  
  scaleResources(deploymentId: string, scalingFactor: number): Promise<void>;
  
  optimizeCosts(deploymentId: string): Promise<void>;
  
  getDeploymentStatus(deploymentId: string): Promise<any>;
  
  deleteDeployment(deploymentId: string): Promise<void>;
}

export interface IMetricsCollector {
  collectMetrics(resourceId: string): Promise<any>;
  
  startMonitoring(resourceId: string, interval: number): void;
  
  stopMonitoring(resourceId: string): void;
}

export interface IScalingEngine {
  analyzeMetrics(metrics: any[]): Promise<any>;
  
  generateRecommendations(analysis: any): Promise<any[]>;
  
  executeScaling(recommendation: any): Promise<void>;
}