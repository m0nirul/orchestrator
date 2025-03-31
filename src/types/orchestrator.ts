import { CloudProvider, CloudResource } from './cloud';

export interface OrchestrationPlan {
  id: string;
  name: string;
  description?: string;
  providers: CloudProvider[];
  resources: ResourceAllocation[];
  estimatedCost: CostEstimate;
  createdAt: Date;
}

export interface ResourceAllocation {
  provider: CloudProvider;
  region: string;
  resources: CloudResource[];
  allocation: AllocationStrategy;
}

export enum AllocationStrategy {
  COST_OPTIMIZED = 'cost_optimized',
  PERFORMANCE_OPTIMIZED = 'performance_optimized',
  BALANCED = 'balanced',
  CUSTOM = 'custom'
}

export interface CostEstimate {
  totalMonthlyCost: number;
  costByProvider: Record<CloudProvider, number>;
  costByResource: Record<string, number>;
  currency: string;
  confidence: number;
}

export interface MetricData {
  timestamp: Date;
  resourceId: string;
  cpuUtilization: number;
  memoryUtilization: number;
  networkIn: number;
  networkOut: number;
  requestsPerSecond?: number;
  responseTime?: number;
}

export interface ScalingRecommendation {
  resourceId: string;
  currentCapacity: number;
  recommendedCapacity: number;
  reason: string;
  confidence: number;
  estimatedSavings?: number;
  priority: RecommendationPriority;
}

export enum RecommendationPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}