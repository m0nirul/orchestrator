import { ICloudProvider, DeploymentRequest, DeploymentResult, ResourceStatus } from '../../interfaces/providers';
import { CloudResource, CloudProvider } from '../../types/cloud';
import { ResourceManagementClient } from '@azure/arm-resources';
import { ComputeManagementClient } from '@azure/arm-compute';
import { MonitorClient } from '@azure/arm-monitor';
import { DefaultAzureCredential } from '@azure/identity';

export class AzureProvider implements ICloudProvider {
  private resourceClient: ResourceManagementClient;
  private computeClient: ComputeManagementClient;
  private monitorClient: MonitorClient;
  private credential: DefaultAzureCredential;
  
  constructor(private config: {
    subscriptionId: string;
    resourceGroup: string;
    location: string;
  }) {
    this.credential = new DefaultAzureCredential();
    this.resourceClient = new ResourceManagementClient(this.credential, config.subscriptionId);
    this.computeClient = new ComputeManagementClient(this.credential, config.subscriptionId);
    this.monitorClient = new MonitorClient(this.credential, config.subscriptionId);
  }

  getName(): CloudProvider {
    return CloudProvider.AZURE;
  }

  async deploy(request: DeploymentRequest): Promise<DeploymentResult> {
    try {
      const deploymentName = `orchestrator-${request.name}-${Date.now()}`;
      
      const template = this.generateARMTemplate(request);
      
      const deploymentParams = {
        properties: {
          mode: 'Incremental' as const,
          template: template,
          parameters: {
            vmName: { value: request.name },
            adminUsername: { value: 'azureuser' },
            location: { value: this.config.location }
          }
        }
      };

      const deployment = await this.resourceClient.deployments.beginCreateOrUpdate(
        this.config.resourceGroup,
        deploymentName,
        deploymentParams
      );
      
      return {
        id: deploymentName,
        status: 'deploying',
        resources: [],
        metadata: {
          deploymentName,
          resourceGroup: this.config.resourceGroup,
          location: this.config.location
        }
      };
    } catch (error) {
      throw new Error(`Azure deployment failed: ${error.message}`);
    }
  }

  async getResourceStatus(deploymentId: string): Promise<ResourceStatus> {
    try {
      const deployment = await this.resourceClient.deployments.get(
        this.config.resourceGroup,
        deploymentId
      );
      
      const statusMap: Record<string, 'deploying' | 'running' | 'failed' | 'stopped' | 'unknown'> = {
        'Running': 'deploying',
        'Succeeded': 'running',
        'Failed': 'failed',
        'Canceled': 'stopped',
        'Deleting': 'stopped'
      };
      
      return {
        status: statusMap[deployment.properties?.provisioningState || ''] || 'unknown',
        lastUpdated: new Date(deployment.properties?.timestamp || Date.now()),
        metadata: {
          provisioningState: deployment.properties?.provisioningState,
          outputs: deployment.properties?.outputs
        }
      };
    } catch (error) {
      throw new Error(`Failed to get Azure resource status: ${error.message}`);
    }
  }

  async scaleResource(resourceId: string, targetCapacity: number): Promise<void> {
    try {
      // Implementation for scaling Azure VM Scale Sets
      const [resourceGroup, scaleSetName] = resourceId.split('/');
      
      await this.computeClient.virtualMachineScaleSets.beginUpdateAndWait(
        resourceGroup,
        scaleSetName,
        {
          sku: {
            capacity: targetCapacity
          }
        }
      );
    } catch (error) {
      throw new Error(`Failed to scale Azure resource: ${error.message}`);
    }
  }

  async getMetrics(resourceId: string, metricName: string, startTime: Date, endTime: Date): Promise<any[]> {
    try {
      const resourceUri = `/subscriptions/${this.config.subscriptionId}/resourceGroups/${this.config.resourceGroup}/providers/Microsoft.Compute/virtualMachines/${resourceId}`;
      
      const metrics = await this.monitorClient.metrics.list(
        resourceUri,
        {
          timespan: `${startTime.toISOString()}/${endTime.toISOString()}`,
          interval: 'PT5M',
          metricnames: metricName,
          aggregation: 'Average,Maximum'
        }
      );
      
      return metrics.value?.[0]?.timeseries?.[0]?.data || [];
    } catch (error) {
      throw new Error(`Failed to get Azure metrics: ${error.message}`);
    }
  }

  async getCostData(resourceId: string, startDate: Date, endDate: Date): Promise<number> {
    // Implementation would use Azure Cost Management API
    // For now, return a placeholder
    return 0;
  }

  private generateARMTemplate(request: DeploymentRequest): any {
    return {
      '$schema': 'https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#',
      'contentVersion': '1.0.0.0',
      'parameters': {
        'vmName': {
          'type': 'string',
          'metadata': {
            'description': 'Name of the virtual machine'
          }
        },
        'adminUsername': {
          'type': 'string',
          'metadata': {
            'description': 'Admin username for the VM'
          }
        },
        'location': {
          'type': 'string',
          'defaultValue': '[resourceGroup().location]',
          'metadata': {
            'description': 'Location for all resources'
          }
        }
      },
      'variables': {
        'vnetName': '[concat(parameters(\'vmName\'), \'-vnet\')]',
        'subnetName': 'default',
        'networkSecurityGroupName': '[concat(parameters(\'vmName\'), \'-nsg\')]',
        'publicIPAddressName': '[concat(parameters(\'vmName\'), \'-ip\')]',
        'networkInterfaceName': '[concat(parameters(\'vmName\'), \'-nic\')]'
      },
      'resources': [
        {
          'type': 'Microsoft.Network/virtualNetworks',
          'apiVersion': '2021-02-01',
          'name': '[variables(\'vnetName\')]',
          'location': '[parameters(\'location\')]',
          'properties': {
            'addressSpace': {
              'addressPrefixes': ['10.0.0.0/16']
            },
            'subnets': [
              {
                'name': '[variables(\'subnetName\')]',
                'properties': {
                  'addressPrefix': '10.0.0.0/24'
                }
              }
            ]
          }
        },
        {
          'type': 'Microsoft.Compute/virtualMachines',
          'apiVersion': '2021-07-01',
          'name': '[parameters(\'vmName\')]',
          'location': '[parameters(\'location\')]',
          'dependsOn': [
            '[resourceId(\'Microsoft.Network/networkInterfaces\', variables(\'networkInterfaceName\'))]'
          ],
          'properties': {
            'hardwareProfile': {
              'vmSize': request.config.vmSize || 'Standard_B2s'
            },
            'osProfile': {
              'computerName': '[parameters(\'vmName\')]',
              'adminUsername': '[parameters(\'adminUsername\')]',
              'linuxConfiguration': {
                'disablePasswordAuthentication': false
              }
            },
            'storageProfile': {
              'imageReference': {
                'publisher': 'Canonical',
                'offer': 'UbuntuServer',
                'sku': '18.04-LTS',
                'version': 'latest'
              },
              'osDisk': {
                'createOption': 'FromImage',
                'managedDisk': {
                  'storageAccountType': 'Standard_LRS'
                }
              }
            },
            'networkProfile': {
              'networkInterfaces': [
                {
                  'id': '[resourceId(\'Microsoft.Network/networkInterfaces\', variables(\'networkInterfaceName\'))]'
                }
              ]
            }
          }
        }
      ]
    };
  }
}