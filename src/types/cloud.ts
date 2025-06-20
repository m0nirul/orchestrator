export enum CloudProvider {
  AWS = 'aws',
  AZURE = 'azure',
  GCP = 'gcp'
}

export enum ResourceType {
  COMPUTE = 'compute',
  STORAGE = 'storage',
  NETWORK = 'network',
  DATABASE = 'database',
  LOAD_BALANCER = 'load_balancer',
  CONTAINER = 'container'
}

export enum ResourceStatus {
  PENDING = 'pending',
  PROVISIONING = 'provisioning',
  RUNNING = 'running',
  STOPPING = 'stopping',
  STOPPED = 'stopped',
  TERMINATING = 'terminating',
  TERMINATED = 'terminated',
  ERROR = 'error'
}

export interface ResourceDependency {
  id: string;
  type: ResourceType;
  required: boolean;
}

export interface CloudResource {
  id: string;
  name: string;
  type: ResourceType;
  provider: string;
  region: string;
  status: ResourceStatus;
  configuration: Record<string, any>;
  tags: Record<string, string>;
  dependencies?: ResourceDependency[];
  createdAt?: Date;
  updatedAt?: Date;
  cost?: {
    hourly: number;
    monthly: number;
    currency: string;
  };
}

export interface CloudCredentials {
  accessKey?: string;
  secretKey?: string;
  subscriptionId?: string;
  tenantId?: string;
  clientId?: string;
  clientSecret?: string;
  projectId?: string;
  keyFile?: string;
  region?: string;
}

export interface CloudRegion {
  id: string;
  name: string;
  location: string;
  available: boolean;
  zones: string[];
}

export interface ScalingMetrics {
  cpu: number;
  memory: number;
  network: number;
  requests: number;
  responseTime: number;
  timestamp: Date;
}

export interface CostMetrics {
  provider: string;
  service: string;
  cost: number;
  currency: string;
  period: {
    start: Date;
    end: Date;
  };
  breakdown: Record<string, number>;
}