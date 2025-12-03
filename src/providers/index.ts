import { AWSProvider } from './aws/aws-provider';
import { AzureProvider } from './azure/azure-provider';
import { GCPProvider } from './gcp/gcp-provider';
import { CloudProvider } from '../interfaces/providers';
import { CloudProviderType } from '../types/cloud';

// Provider registry
const providerRegistry = new Map<CloudProviderType, new () => CloudProvider>([
  ['aws', AWSProvider],
  ['azure', AzureProvider],
  ['gcp', GCPProvider]
]);

/**
 * Factory function to create provider instances
 */
export function createProvider(type: CloudProviderType): CloudProvider {
  const ProviderClass = providerRegistry.get(type);
  if (!ProviderClass) {
    throw new Error(`Unsupported provider type: ${type}`);
  }
  return new ProviderClass();
}

/**
 * Get all available provider types
 */
export function getAvailableProviders(): CloudProviderType[] {
  return Array.from(providerRegistry.keys());
}

/**
 * Check if a provider type is supported
 */
export function isProviderSupported(type: string): type is CloudProviderType {
  return providerRegistry.has(type as CloudProviderType);
}

// Named exports
export {
  AWSProvider,
  AzureProvider,
  GCPProvider
};

// Type exports
export type { CloudProvider } from '../interfaces/providers';
export type { CloudProviderType } from '../types/cloud';