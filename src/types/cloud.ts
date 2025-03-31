export enum CloudProvider {
  AWS = 'aws',
  AZURE = 'azure',
  GCP = 'gcp'
}

export interface CloudCredentials {
  provider: CloudProvider;
  accessKeyId?: string;
  secretAccessKey?: string;
  subscriptionId?: string;
  tenantId?: string;
  clientId?: string;
  clientSecret?: string;
  projectId?: string;
  keyFile?: string;
}

export interface CloudResource {
  id: string;
  name: string;
  type: string;
  provider: CloudProvider;
  region: string;
  status: ResourceStatus;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export enum ResourceStatus {
  CREATING = 'creating',
  RUNNING = 'running',
  STOPPED = 'stopped',
  DELETING = 'deleting',
  ERROR = 'error'
}

export interface DeploymentConfig {
  name: string;
  provider: CloudProvider;
  region: string;
  resources: ResourceDefinition[];
  scalingPolicy?: ScalingPolicy;
}

export interface ResourceDefinition {
  type: string;
  name: string;
  config: Record<string, any>;
  dependencies?: string[];
}

export interface ScalingPolicy {
  enabled: boolean;
  minInstances: number;
  maxInstances: number;
  targetCpuUtilization: number;
  targetMemoryUtilization: number;
  predictiveScaling: boolean;
}