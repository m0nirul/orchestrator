export interface CloudCredentials {
  [key: string]: string;
}

export interface DeploymentConfig {
  name: string;
  region: string;
  resources: ResourceSpec[];
  scaling?: ScalingConfig;
  tags?: { [key: string]: string };
}

export interface ResourceSpec {
  type: 'compute' | 'storage' | 'network' | 'database';
  name: string;
  config: { [key: string]: any };
  dependencies?: string[];
}

export interface ScalingConfig {
  minInstances: number;
  maxInstances: number;
  targetUtilization: number;
  scaleUpCooldown: number;
  scaleDownCooldown: number;
}

export interface DeploymentResult {
  success: boolean;
  deploymentId: string;
  resources: ResourceInfo[];
  errors?: CloudError[];
  metadata?: { [key: string]: any };
}

export interface ResourceInfo {
  id: string;
  name: string;
  type: string;
  status: 'creating' | 'running' | 'stopping' | 'stopped' | 'failed';
  endpoint?: string;
  cost?: number;
  region: string;
  tags: { [key: string]: string };
}

export interface CloudError {
  code: string;
  message: string;
  resource?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: Date;
  recoverable: boolean;
}

export interface ProviderMetrics {
  totalResources: number;
  runningResources: number;
  totalCost: number;
  regionDistribution: { [region: string]: number };
  healthScore: number;
  lastUpdated: Date;
}

export interface CloudProvider {
  readonly name: string;
  readonly supportedRegions: string[];
  readonly supportedResourceTypes: string[];
  
  initialize(credentials: CloudCredentials): Promise<void>;
  validateCredentials(): Promise<boolean>;
  
  deploy(config: DeploymentConfig): Promise<DeploymentResult>;
  undeploy(deploymentId: string): Promise<boolean>;
  
  getResources(deploymentId?: string): Promise<ResourceInfo[]>;
  getResourceStatus(resourceId: string): Promise<ResourceInfo | null>;
  
  scaleResource(resourceId: string, targetCapacity: number): Promise<boolean>;
  
  getCostAnalysis(timeframe: 'daily' | 'weekly' | 'monthly'): Promise<CostAnalysis>;
  getMetrics(): Promise<ProviderMetrics>;
  
  validateConfig(config: DeploymentConfig): Promise<ValidationResult>;
}

export interface CostAnalysis {
  totalCost: number;
  breakdown: CostBreakdown[];
  trends: CostTrend[];
  recommendations: CostRecommendation[];
  period: {
    start: Date;
    end: Date;
  };
}

export interface CostBreakdown {
  resource: string;
  cost: number;
  percentage: number;
  category: 'compute' | 'storage' | 'network' | 'other';
}

export interface CostTrend {
  date: Date;
  cost: number;
  usage: number;
}

export interface CostRecommendation {
  type: 'rightsizing' | 'scheduling' | 'reserved_instances' | 'spot_instances';
  description: string;
  potentialSavings: number;
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ValidationWarning {
  field: string;
  message: string;
  suggestion?: string;
}