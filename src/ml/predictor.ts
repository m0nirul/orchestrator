import { ResourceMetrics, ScalingPrediction } from '../types/orchestrator';

/**
 * ML-driven predictor for resource scaling decisions
 */
export class MLPredictor {
  private trafficPatterns: Map<string, number[]> = new Map();
  private resourceUsageHistory: Map<string, ResourceMetrics[]> = new Map();

  /**
   * Records traffic data for pattern analysis
   */
  recordTrafficData(deploymentId: string, requestsPerSecond: number): void {
    if (!this.trafficPatterns.has(deploymentId)) {
      this.trafficPatterns.set(deploymentId, []);
    }
    
    const pattern = this.trafficPatterns.get(deploymentId)!;
    pattern.push(requestsPerSecond);
    
    // Keep only last 168 hours (1 week) of data
    if (pattern.length > 168) {
      pattern.shift();
    }
  }

  /**
   * Records resource usage metrics for analysis
   */
  recordResourceUsage(deploymentId: string, metrics: ResourceMetrics): void {
    if (!this.resourceUsageHistory.has(deploymentId)) {
      this.resourceUsageHistory.set(deploymentId, []);
    }
    
    const history = this.resourceUsageHistory.get(deploymentId)!;
    history.push(metrics);
    
    // Keep only last 72 hours of resource data
    if (history.length > 72) {
      history.shift();
    }
  }

  /**
   * Predicts scaling requirements based on historical patterns
   */
  predictScaling(deploymentId: string): ScalingPrediction {
    const trafficPattern = this.trafficPatterns.get(deploymentId) || [];
    const resourceHistory = this.resourceUsageHistory.get(deploymentId) || [];

    if (trafficPattern.length < 24) {
      return {
        recommendedReplicas: 1,
        confidence: 0.1,
        reasoning: 'Insufficient historical data'
      };
    }

    // Simple pattern-based prediction (to be enhanced with actual ML models)
    const recentAverage = this.calculateRecentAverage(trafficPattern);
    const historicalPeak = Math.max(...trafficPattern);
    const growthTrend = this.calculateGrowthTrend(trafficPattern);

    let recommendedReplicas = Math.max(1, Math.ceil(recentAverage / 100));
    
    if (growthTrend > 0.1) {
      recommendedReplicas = Math.ceil(recommendedReplicas * 1.3);
    }

    const confidence = Math.min(0.95, trafficPattern.length / 168);

    return {
      recommendedReplicas,
      confidence,
      reasoning: `Based on ${trafficPattern.length}h of data. Growth trend: ${(growthTrend * 100).toFixed(1)}%`
    };
  }

  private calculateRecentAverage(pattern: number[]): number {
    const recentData = pattern.slice(-6); // Last 6 hours
    return recentData.reduce((sum, val) => sum + val, 0) / recentData.length;
  }

  private calculateGrowthTrend(pattern: number[]): number {
    if (pattern.length < 12) return 0;
    
    const first6Hours = pattern.slice(0, 6);
    const last6Hours = pattern.slice(-6);
    
    const firstAvg = first6Hours.reduce((sum, val) => sum + val, 0) / first6Hours.length;
    const lastAvg = last6Hours.reduce((sum, val) => sum + val, 0) / last6Hours.length;
    
    return (lastAvg - firstAvg) / firstAvg;
  }
}