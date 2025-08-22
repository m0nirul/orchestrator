import { ErrorResponse } from './errors';
import { CloudResource, CloudProvider } from './cloud';

export interface SuccessResponse<T = any> {
  success: true;
  data: T;
  metadata?: {
    provider?: CloudProvider;
    resourceId?: string;
    timestamp: Date;
    duration?: number;
    cost?: number;
  };
}

export type ApiResponse<T = any> = SuccessResponse<T> | ErrorResponse;

export interface DeploymentResponse {
  resourceId: string;
  status: 'pending' | 'deploying' | 'deployed' | 'failed';
  provider: CloudProvider;
  region: string;
  endpoint?: string;
  cost: number;
  estimatedMonthlyBilling: number;
}

export interface ScalingResponse {
  resourceId: string;
  previousCapacity: number;
  newCapacity: number;
  provider: CloudProvider;
  scalingReason: string;
  estimatedCostImpact: number;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: {
    name: string;
    status: 'pass' | 'fail' | 'warn';
    message?: string;
    duration: number;
  }[];
  uptime: number;
  lastCheck: Date;
}

export interface CostAnalysisResponse {
  totalCost: number;
  breakdown: {
    provider: CloudProvider;
    service: string;
    cost: number;
    percentage: number;
  }[];
  recommendations: {
    type: 'resize' | 'migrate' | 'schedule' | 'terminate';
    resource: string;
    potentialSavings: number;
    description: string;
  }[];
  period: {
    start: Date;
    end: Date;
  };
}

export interface PredictionResponse {
  metric: string;
  predictions: {
    timestamp: Date;
    value: number;
    confidence: number;
  }[];
  recommendations: {
    action: 'scale_up' | 'scale_down' | 'maintain';
    reason: string;
    confidence: number;
  }[];
}