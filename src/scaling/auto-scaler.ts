import { EventEmitter } from 'events';
import { MLPredictor } from '../ml/predictor';
import { Logger } from '../utils/logger';
import { ScalingMetrics, ScalingDecision, ScalingPolicy, ScalingEvent, ScalingRule } from '../types/scaling';

export class AutoScaler extends EventEmitter {
  private logger: Logger;
  private mlPredictor: MLPredictor;
  private scalingPolicies: Map<string, ScalingPolicy> = new Map();
  private lastScalingActions: Map<string, Date> = new Map();
  private metricsHistory: Map<string, ScalingMetrics[]> = new Map();

  constructor(mlPredictor: MLPredictor) {
    super();
    this.logger = new Logger('AutoScaler');
    this.mlPredictor = mlPredictor;
  }

  public addPolicy(policy: ScalingPolicy): void {
    this.scalingPolicies.set(policy.id, policy);
    this.logger.info(`Added scaling policy: ${policy.name}`);
  }

  public removePolicy(policyId: string): void {
    this.scalingPolicies.delete(policyId);
    this.logger.info(`Removed scaling policy: ${policyId}`);
  }

  public async evaluateScaling(
    resourceId: string, 
    currentMetrics: ScalingMetrics, 
    currentReplicas: number
  ): Promise<ScalingDecision> {
    const policy = this.scalingPolicies.get(resourceId);
    if (!policy) {
      throw new Error(`No scaling policy found for resource: ${resourceId}`);
    }

    // Store metrics history
    this.updateMetricsHistory(resourceId, currentMetrics);

    // Check cooldown period
    if (this.isInCooldown(resourceId, policy)) {
      return {
        action: 'maintain',
        targetCount: currentReplicas,
        confidence: 1.0,
        reasoning: 'Cooling down from previous scaling action',
        metrics: currentMetrics
      };
    }

    let decision: ScalingDecision;

    if (policy.mlEnabled) {
      decision = await this.getMLDecision(resourceId, currentMetrics, currentReplicas, policy);
    } else {
      decision = this.getRuleBasedDecision(currentMetrics, currentReplicas, policy);
    }

    // Ensure decision respects policy limits
    decision.targetCount = Math.max(
      policy.minReplicas,
      Math.min(policy.maxReplicas, decision.targetCount)
    );

    if (decision.action !== 'maintain') {
      this.recordScalingAction(resourceId, decision, currentReplicas);
    }

    return decision;
  }

  private async getMLDecision(
    resourceId: string,
    metrics: ScalingMetrics,
    currentReplicas: number,
    policy: ScalingPolicy
  ): Promise<ScalingDecision> {
    try {
      const prediction = await this.mlPredictor.predictScaling({
        resourceId,
        currentMetrics: metrics,
        historicalData: this.metricsHistory.get(resourceId) || [],
        currentReplicas,
        policy
      });

      const action = this.determineActionFromPrediction(prediction, currentReplicas, policy);
      
      return {
        action,
        targetCount: prediction.recommendedReplicas,
        confidence: prediction.confidence,
        reasoning: `ML prediction: ${prediction.reasoning}`,
        metrics
      };
    } catch (error) {
      this.logger.warn(`ML prediction failed, falling back to rule-based: ${error}`);
      return this.getRuleBasedDecision(metrics, currentReplicas, policy);
    }
  }

  private getRuleBasedDecision(
    metrics: ScalingMetrics,
    currentReplicas: number,
    policy: ScalingPolicy
  ): ScalingDecision {
    const triggeredRules = policy.rules.filter(rule => 
      rule.enabled && this.evaluateRule(rule, metrics)
    );

    if (triggeredRules.length === 0) {
      return {
        action: 'maintain',
        targetCount: currentReplicas,
        confidence: 1.0,
        reasoning: 'No scaling rules triggered',
        metrics
      };
    }

    // Prioritize scale-up over scale-down
    const scaleUpRules = triggeredRules.filter(r => r.action === 'scale-up');
    const scaleDownRules = triggeredRules.filter(r => r.action === 'scale-down');

    if (scaleUpRules.length > 0) {
      const targetCount = Math.min(policy.maxReplicas, currentReplicas + 1);
      return {
        action: 'scale-up',
        targetCount,
        confidence: 0.8,
        reasoning: `Rules triggered: ${scaleUpRules.map(r => r.name).join(', ')}`,
        metrics
      };
    }

    if (scaleDownRules.length > 0 && currentReplicas > policy.minReplicas) {
      const targetCount = Math.max(policy.minReplicas, currentReplicas - 1);
      return {
        action: 'scale-down',
        targetCount,
        confidence: 0.8,
        reasoning: `Rules triggered: ${scaleDownRules.map(r => r.name).join(', ')}`,
        metrics
      };
    }

    return {
      action: 'maintain',
      targetCount: currentReplicas,
      confidence: 1.0,
      reasoning: 'At scaling limits',
      metrics
    };
  }

  private evaluateRule(rule: ScalingRule, metrics: ScalingMetrics): boolean {
    const value = metrics[rule.metric];
    const threshold = rule.threshold;

    switch (rule.operator) {
      case 'gt': return value > threshold;
      case 'gte': return value >= threshold;
      case 'lt': return value < threshold;
      case 'lte': return value <= threshold;
      default: return false;
    }
  }

  private determineActionFromPrediction(
    prediction: any,
    currentReplicas: number,
    policy: ScalingPolicy
  ): 'scale-up' | 'scale-down' | 'maintain' {
    const recommendedReplicas = prediction.recommendedReplicas;
    
    if (recommendedReplicas > currentReplicas) {
      return 'scale-up';
    } else if (recommendedReplicas < currentReplicas) {
      return 'scale-down';
    } else {
      return 'maintain';
    }
  }

  private isInCooldown(resourceId: string, policy: ScalingPolicy): boolean {
    const lastAction = this.lastScalingActions.get(resourceId);
    if (!lastAction) return false;

    const cooldownPeriod = Math.min(...policy.rules.map(r => r.cooldown)) * 1000;
    return Date.now() - lastAction.getTime() < cooldownPeriod;
  }

  private updateMetricsHistory(resourceId: string, metrics: ScalingMetrics): void {
    const history = this.metricsHistory.get(resourceId) || [];
    history.push(metrics);
    
    // Keep only last 100 entries
    if (history.length > 100) {
      history.shift();
    }
    
    this.metricsHistory.set(resourceId, history);
  }

  private recordScalingAction(
    resourceId: string,
    decision: ScalingDecision,
    previousCount: number
  ): void {
    const event: ScalingEvent = {
      timestamp: new Date(),
      resourceId,
      decision,
      previousCount,
      newCount: decision.targetCount,
      triggeredBy: 'ml' // This could be determined based on the decision source
    };

    this.lastScalingActions.set(resourceId, new Date());
    this.emit('scaling-decision', event);
    
    this.logger.info(
      `Scaling decision for ${resourceId}: ${decision.action} ` +
      `(${previousCount} -> ${decision.targetCount}), confidence: ${decision.confidence}`
    );
  }

  public getScalingHistory(resourceId: string): ScalingMetrics[] {
    return this.metricsHistory.get(resourceId) || [];
  }

  public getPolicies(): ScalingPolicy[] {
    return Array.from(this.scalingPolicies.values());
  }
}