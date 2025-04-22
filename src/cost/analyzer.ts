import { CloudProvider, ResourceMetrics } from '../types/cloud';
import { CostAnalysis, ResourceCost } from '../types/orchestrator';

/**
 * Cost analysis and optimization engine
 */
export class CostAnalyzer {
  private costHistory: Map<string, ResourceCost[]> = new Map();
  private providerPricing: Map<CloudProvider, any> = new Map();

  constructor() {
    this.initializePricingData();
  }

  /**
   * Initialize pricing data for different cloud providers
   */
  private initializePricingData(): void {
    // Simplified pricing data (in real implementation, this would be fetched from APIs)
    this.providerPricing.set('aws', {
      compute: { small: 0.096, medium: 0.192, large: 0.384 },
      storage: { gb: 0.023 },
      network: { gbOut: 0.09 }
    });
    
    this.providerPricing.set('gcp', {
      compute: { small: 0.095, medium: 0.190, large: 0.380 },
      storage: { gb: 0.020 },
      network: { gbOut: 0.08 }
    });
    
    this.providerPricing.set('azure', {
      compute: { small: 0.098, medium: 0.196, large: 0.392 },
      storage: { gb: 0.024 },
      network: { gbOut: 0.087 }
    });
  }

  /**
   * Calculates current cost for a deployment
   */
  calculateCurrentCost(
    deploymentId: string,
    provider: CloudProvider,
    resources: ResourceMetrics,
    instanceType: string = 'medium'
  ): ResourceCost {
    const pricing = this.providerPricing.get(provider);
    if (!pricing) {
      throw new Error(`Pricing data not available for provider: ${provider}`);
    }

    const computeCost = pricing.compute[instanceType] || pricing.compute.medium;
    const storageCost = (resources.storage / 1024) * pricing.storage.gb; // Convert MB to GB
    const networkCost = (resources.networkOut / 1024) * pricing.network.gbOut;

    const totalHourlyCost = computeCost + storageCost + networkCost;

    const cost: ResourceCost = {
      deploymentId,
      provider,
      hourlyCost: totalHourlyCost,
      dailyCost: totalHourlyCost * 24,
      monthlyCost: totalHourlyCost * 24 * 30,
      timestamp: new Date()
    };

    this.recordCost(deploymentId, cost);
    return cost;
  }

  /**
   * Analyzes costs and provides optimization recommendations
   */
  analyzeCostOptimization(deploymentId: string): CostAnalysis {
    const costHistory = this.costHistory.get(deploymentId) || [];
    
    if (costHistory.length === 0) {
      return {
        currentDailyCost: 0,
        projectedMonthlyCost: 0,
        potentialSavings: 0,
        recommendations: ['No cost data available yet']
      };
    }

    const latestCost = costHistory[costHistory.length - 1];
    const recommendations: string[] = [];
    let potentialSavings = 0;

    // Analyze cost trends
    if (costHistory.length > 24) { // At least 24 hours of data
      const last24Hours = costHistory.slice(-24);
      const avgHourlyCost = last24Hours.reduce((sum, c) => sum + c.hourlyCost, 0) / 24;
      
      if (avgHourlyCost > latestCost.hourlyCost * 1.2) {
        recommendations.push('Consider right-sizing instances based on actual usage');
        potentialSavings += avgHourlyCost * 0.2 * 24 * 30; // 20% potential savings
      }
    }

    // Compare provider costs
    const providerComparison = this.compareProviderCosts(deploymentId);
    if (providerComparison.savings > 0) {
      recommendations.push(`Consider migrating to ${providerComparison.cheapestProvider} for ${providerComparison.savings.toFixed(2)}% cost reduction`);
      potentialSavings += latestCost.monthlyCost * (providerComparison.savings / 100);
    }

    // Check for idle resources
    if (latestCost.hourlyCost > 0.5 && costHistory.length > 6) {
      const recent6Hours = costHistory.slice(-6);
      const avgCost = recent6Hours.reduce((sum, c) => sum + c.hourlyCost, 0) / 6;
      
      if (avgCost < latestCost.hourlyCost * 0.3) {
        recommendations.push('Detected potentially idle resources - consider auto-scaling policies');
      }
    }

    return {
      currentDailyCost: latestCost.dailyCost,
      projectedMonthlyCost: latestCost.monthlyCost,
      potentialSavings,
      recommendations
    };
  }

  private recordCost(deploymentId: string, cost: ResourceCost): void {
    if (!this.costHistory.has(deploymentId)) {
      this.costHistory.set(deploymentId, []);
    }
    
    const history = this.costHistory.get(deploymentId)!;
    history.push(cost);
    
    // Keep only last 7 days of cost data
    if (history.length > 168) {
      history.shift();
    }
  }

  private compareProviderCosts(deploymentId: string): { cheapestProvider: CloudProvider; savings: number } {
    // Simplified comparison - in real implementation would consider actual resource requirements
    const providers: CloudProvider[] = ['aws', 'gcp', 'azure'];
    const costs = providers.map(provider => {
      const pricing = this.providerPricing.get(provider);
      return {
        provider,
        cost: pricing?.compute.medium || 0.2
      };
    });

    costs.sort((a, b) => a.cost - b.cost);
    const cheapest = costs[0];
    const current = costs.find(c => c.provider === 'aws') || costs[1]; // Default assumption
    
    const savings = ((current.cost - cheapest.cost) / current.cost) * 100;
    
    return {
      cheapestProvider: cheapest.provider,
      savings: Math.max(0, savings)
    };
  }
}