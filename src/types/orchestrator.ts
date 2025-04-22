import { CloudProvider, ResourceMetrics } from './cloud';

/**
 * Configuration for multi-cloud deployment
 */
export interface DeploymentConfig {
  id: string;
  name: string;
  image: string;
  replicas: number;
  resources: {
    cpu: string;
    memory: string;
    storage?: string;
  };
  providers: CloudProvider[];
  autoScaling?: {
    enabled: boolean;
    minReplicas: number;
    maxReplicas: number;
    targetCPUUtilization: number;
  };
  costOptimization?: {
    enabled: boolean;
    maxMonthlyCost?: number;
    preferredProviders?: CloudProvider[];
  };
}

/**
 * Status of a deployment across multiple providers
 */
export interface DeploymentStatus {
  id: string;
  status: 'pending' | 'deploying' | 'running' | 'scaling' | 'failed';
  providers: Array<{
    provider: CloudProvider;
    status: 'pending' | 'running' | 'failed';
    replicas: number;
    region?: string;
    lastUpdated: Date;
  }>;
  totalReplicas: number;
  healthScore: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * ML-based scaling prediction
 */
export interface ScalingPrediction {
  recommendedReplicas: number;
  confidence: number; // 0-1 scale
  reasoning: string;
  predictedLoadIncrease?: number;
  timeToScale?: number; // minutes
}

/**
 * Cost analysis results
 */
export interface CostAnalysis {
  currentDailyCost: number;
  projectedMonthlyCost: number;
  potentialSavings: number;
  recommendations: string[];
  costBreakdown?: {
    compute: number;
    storage: number;
    network: number;
  };
}

/**
 * Resource cost tracking
 */
export interface ResourceCost {
  deploymentId: string;
  provider: CloudProvider;
  hourlyCost: number;
  dailyCost: number;
  monthlyCost: number;
  timestamp: Date;
  instanceType?: string;
  region?: string;
}

/**
 * Auto-scaling event
 */
export interface ScalingEvent {
  deploymentId: string;
  timestamp: Date;
  trigger: 'cpu' | 'memory' | 'traffic' | 'prediction' | 'manual';
  action: 'scale-up' | 'scale-down';
  fromReplicas: number;
  toReplicas: number;
  provider: CloudProvider;
  reason: string;
}

/**
 * Orchestrator configuration
 */
export interface OrchestratorConfig {
  providers: CloudProvider[];
  defaultRegions: Partial<Record<CloudProvider, string[]>>;
  scalingStrategy: 'aggressive' | 'conservative' | 'ml-driven';
  costOptimization: {
    enabled: boolean;
    checkInterval: number; // minutes
    maxCostIncrease: number; // percentage
  };
  monitoring: {
    metricsInterval: number; // seconds
    retentionDays: number;
  };
}