export interface ScalingMetrics {
  cpu: number;
  memory: number;
  network: number;
  requestRate: number;
  responseTime: number;
  errorRate: number;
}

export interface ScalingDecision {
  action: 'scale-up' | 'scale-down' | 'maintain';
  targetCount: number;
  confidence: number;
  reasoning: string;
  metrics: ScalingMetrics;
}

export interface ScalingRule {
  id: string;
  name: string;
  metric: keyof ScalingMetrics;
  threshold: number;
  operator: 'gt' | 'lt' | 'gte' | 'lte';
  action: 'scale-up' | 'scale-down';
  cooldown: number;
  enabled: boolean;
}

export interface ScalingPolicy {
  id: string;
  name: string;
  minReplicas: number;
  maxReplicas: number;
  targetUtilization: number;
  rules: ScalingRule[];
  mlEnabled: boolean;
  aggressiveness: 'conservative' | 'moderate' | 'aggressive';
}

export interface ScalingEvent {
  timestamp: Date;
  resourceId: string;
  decision: ScalingDecision;
  previousCount: number;
  newCount: number;
  triggeredBy: 'rule' | 'ml' | 'manual';
}