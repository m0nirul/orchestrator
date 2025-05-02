import { config } from 'dotenv';

// Load environment variables from .env file
config();

export interface AppConfig {
  nodeEnv: string;
  port: number;
  logLevel: string;
  aws: AwsConfig;
  azure: AzureConfig;
  gcp: GcpConfig;
  ml: MlConfig;
  cost: CostConfig;
  database: DatabaseConfig;
}

export interface AwsConfig {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

export interface AzureConfig {
  subscriptionId: string;
  clientId: string;
  clientSecret: string;
  tenantId: string;
}

export interface GcpConfig {
  projectId: string;
  keyFilePath: string;
}

export interface MlConfig {
  modelPath: string;
  predictionInterval: number;
  trainingDataRetention: number;
}

export interface CostConfig {
  analysisInterval: number;
  thresholdWarning: number;
  thresholdCritical: number;
}

export interface DatabaseConfig {
  url: string;
  redisUrl: string;
}

const getEnvVar = (name: string, defaultValue?: string): string => {
  const value = process.env[name];
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return value || defaultValue!;
};

const getEnvNumber = (name: string, defaultValue?: number): number => {
  const value = process.env[name];
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return parseInt(value || defaultValue!.toString(), 10);
};

export const appConfig: AppConfig = {
  nodeEnv: getEnvVar('NODE_ENV', 'development'),
  port: getEnvNumber('PORT', 3000),
  logLevel: getEnvVar('LOG_LEVEL', 'info'),
  aws: {
    accessKeyId: getEnvVar('AWS_ACCESS_KEY_ID'),
    secretAccessKey: getEnvVar('AWS_SECRET_ACCESS_KEY'),
    region: getEnvVar('AWS_REGION', 'us-east-1')
  },
  azure: {
    subscriptionId: getEnvVar('AZURE_SUBSCRIPTION_ID'),
    clientId: getEnvVar('AZURE_CLIENT_ID'),
    clientSecret: getEnvVar('AZURE_CLIENT_SECRET'),
    tenantId: getEnvVar('AZURE_TENANT_ID')
  },
  gcp: {
    projectId: getEnvVar('GCP_PROJECT_ID'),
    keyFilePath: getEnvVar('GCP_KEY_FILE')
  },
  ml: {
    modelPath: getEnvVar('ML_MODEL_PATH', './models'),
    predictionInterval: getEnvNumber('ML_PREDICTION_INTERVAL', 300000),
    trainingDataRetention: getEnvNumber('ML_TRAINING_DATA_RETENTION', 30)
  },
  cost: {
    analysisInterval: getEnvNumber('COST_ANALYSIS_INTERVAL', 3600000),
    thresholdWarning: getEnvNumber('COST_THRESHOLD_WARNING', 80),
    thresholdCritical: getEnvNumber('COST_THRESHOLD_CRITICAL', 95)
  },
  database: {
    url: getEnvVar('DATABASE_URL'),
    redisUrl: getEnvVar('REDIS_URL')
  }
};