import { CloudProvider } from '../interfaces/providers';
import { CloudConfig } from '../types/cloud';
import { AWSProvider } from './aws/aws-provider';
import { AzureProvider } from './azure/azure-provider';
import { GCPProvider } from './gcp/gcp-provider';

export function createProvider(config: CloudConfig): CloudProvider {
  switch (config.provider) {
    case 'aws':
      return new AWSProvider(config);
    case 'azure':
      return new AzureProvider(config);
    case 'gcp':
      return new GCPProvider(config);
    default:
      throw new Error(`Unsupported cloud provider: ${config.provider}`);
  }
}

export { AWSProvider } from './aws/aws-provider';
export { AzureProvider } from './azure/azure-provider';
export { GCPProvider } from './gcp/gcp-provider';