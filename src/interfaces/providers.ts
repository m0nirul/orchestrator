import { CloudProvider, ResourceType, DeploymentConfig, ResourceMetrics, CostData } from '../types/cloud';
import { ScalingPrediction } from '../types/orchestrator';

/**
 * Base interface for all cloud providers
 */
export interface ICloudProvider {
  readonly providerId: string;
  readonly name: CloudProvider;
  readonly region: string;
  
  // Connection and authentication
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  
  // Resource management
  createResource(type: ResourceType, config: DeploymentConfig): Promise<string>;
  deleteResource(resourceId: string): Promise<void>;
  updateResource(resourceId: string, config: Partial<DeploymentConfig>): Promise<void>;
  listResources(type?: ResourceType): Promise<CloudResource[]>;
  
  // Monitoring and metrics
  getResourceMetrics(resourceId: string): Promise<ResourceMetrics>;
  getResourceHealth(resourceId: string): Promise<HealthStatus>;
  
  // Cost management
  getCostData(timeRange: TimeRange): Promise<CostData>;
  estimateCost(config: DeploymentConfig): Promise<number>;
  
  // Scaling operations
  scaleResource(resourceId: string, targetSize: number): Promise<void>;
  getScalingLimits(resourceId: string): Promise<ScalingLimits>;
}

/**
 * Extended interface for ML-enabled providers
 */
export interface IMLEnabledProvider extends ICloudProvider {
  predictOptimalScaling(resourceId: string, prediction: ScalingPrediction): Promise<ScalingRecommendation>;
  getPerformanceBaseline(resourceId: string): Promise<PerformanceBaseline>;
}

/**
 * Interface for cost optimization capabilities
 */
export interface ICostOptimizedProvider extends ICloudProvider {
  identifyUnderUtilizedResources(): Promise<ResourceOptimization[]>;
  suggestCostOptimizations(): Promise<CostOptimization[]>;
  implementCostOptimization(optimization: CostOptimization): Promise<void>;
}

/**
 * Cloud resource representation
 */
export interface CloudResource {
  id: string;
  name: string;
  type: ResourceType;
  provider: CloudProvider;
  region: string;
  status: ResourceStatus;
  config: DeploymentConfig;
  createdAt: Date;
  updatedAt: Date;
  tags: Record<string, string>;
}

/**
 * Health status enumeration
 */
export enum HealthStatus {
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  UNHEALTHY = 'unhealthy',
  UNKNOWN = 'unknown'
}

/**
 * Time range for queries
 */
export interface TimeRange {
  start: Date;
  end: Date;
}

/**
 * Resource status enumeration
 */
export enum ResourceStatus {
  CREATING = 'creating',
  RUNNING = 'running',
  STOPPED = 'stopped',
  DELETING = 'deleting',
  ERROR = 'error'
}

/**
 * Scaling limits for resources
 */
export interface ScalingLimits {
  minSize: number;
  maxSize: number;
  currentSize: number;
  scaleUpCooldown: number;
  scaleDownCooldown: number;
}

/**
 * Scaling recommendation from ML predictions
 */
export interface ScalingRecommendation {
  resourceId: string;
  currentSize: number;
  recommendedSize: number;
  confidence: number;
  reasoning: string;
  estimatedCostImpact: number;
  implementBy: Date;
}

/**
 * Performance baseline for resources
 */
export interface PerformanceBaseline {
  resourceId: string;
  averageCpuUtilization: number;
  averageMemoryUtilization: number;
  averageNetworkIn: number;
  averageNetworkOut: number;
  peakUtilizationTime: string;
  baselineEstablishedAt: Date;
}

/**
 * Resource optimization recommendation
 */
export interface ResourceOptimization {
  resourceId: string;
  type: OptimizationType;
  currentCost: number;
  projectedSavings: number;
  description: string;
  riskLevel: RiskLevel;
}

/**
 * Cost optimization recommendation
 */
export interface CostOptimization {
  id: string;
  type: OptimizationType;
  description: string;
  potentialSavings: number;
  implementationEffort: EffortLevel;
  riskLevel: RiskLevel;
  affectedResources: string[];
}

/**
 * Optimization type enumeration
 */
export enum OptimizationType {
  RIGHTSIZING = 'rightsizing',
  SCHEDULING = 'scheduling',
  RESERVED_INSTANCES = 'reserved_instances',
  SPOT_INSTANCES = 'spot_instances',
  STORAGE_OPTIMIZATION = 'storage_optimization'
}

/**
 * Risk level enumeration
 */
export enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high'
}

/**
 * Implementation effort level
 */
export enum EffortLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high'
}