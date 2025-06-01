export enum CloudProviderType {
  AWS = 'aws',
  AZURE = 'azure',
  GCP = 'gcp'
}

export enum ResourceType {
  COMPUTE_INSTANCE = 'compute_instance',
  CONTAINER = 'container',
  FUNCTION = 'function',
  DATABASE = 'database',
  STORAGE = 'storage',
  LOAD_BALANCER = 'load_balancer',
  NETWORK = 'network',
  SECURITY_GROUP = 'security_group'
}

export enum ResourceStatus {
  RUNNING = 'running',
  STOPPED = 'stopped',
  PENDING = 'pending',
  TERMINATED = 'terminated',
  ERROR = 'error',
  UNKNOWN = 'unknown'
}

export interface CloudResource {
  id: string;
  name: string;
  type: ResourceType;
  provider: string;
  region: string;
  status: ResourceStatus;
  tags: Record<string, string>;
  metadata: Record<string, any>;
  createdAt: Date;
  lastSeen?: Date;
  cost?: {
    hourly: number;
    monthly: number;
    currency: string;
  };
}

export interface CloudCredentials {
  accessKeyId?: string;
  secretAccessKey?: string;
  subscriptionId?: string;
  clientId?: string;
  clientSecret?: string;
  tenantId?: string;
  projectId?: string;
  keyFile?: string;
  [key: string]: any;
}

export interface CloudProvider {
  name: string;
  type: CloudProviderType;
  region: string;
  credentials: CloudCredentials;
  isHealthy(): Promise<boolean>;
  listResources(options: ListResourcesOptions): Promise<CloudResource[]>;
  getResource(resourceId: string): Promise<CloudResource | null>;
  createResource(config: CreateResourceConfig): Promise<CloudResource>;
  deleteResource(resourceId: string): Promise<boolean>;
  getAvailableRegions(): Promise<string[]>;
}

export interface ListResourcesOptions {
  type?: ResourceType;
  region?: string;
  tags?: Record<string, string>;
  includeTerminated?: boolean;
}

export interface CreateResourceConfig {
  type: ResourceType;
  name: string;
  region: string;
  configuration: Record<string, any>;
  tags?: Record<string, string>;
}