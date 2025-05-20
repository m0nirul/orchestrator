export type CloudProviderType = 'aws' | 'azure' | 'gcp';

export interface CloudCredentials {
  // AWS credentials
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  
  // Azure credentials
  clientId?: string;
  clientSecret?: string;
  tenantId?: string;
  subscriptionId?: string;
  
  // GCP credentials
  projectId?: string;
  keyFilename?: string;
  clientEmail?: string;
  privateKey?: string;
}

export interface CloudConfig {
  provider: CloudProviderType;
  region: string;
  credentials: CloudCredentials;
  tags?: Record<string, string>;
}

export interface ResourceRequirements {
  cpu: number;
  memory: number; // in GB
  storage: number; // in GB
  instanceType: string;
  networkBandwidth?: number; // in Mbps
}

export interface DeploymentMetadata {
  name: string;
  namespace?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
}

export interface NetworkConfig {
  vpc?: string;
  subnet?: string;
  securityGroups?: string[];
  publicIp?: boolean;
  loadBalancer?: {
    enabled: boolean;
    type?: 'application' | 'network';
  };
}