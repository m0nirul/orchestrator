import { ScalingConfig, ScalingMetrics, ScalingDecision, ScalingAction } from '../types/scaling';
import { CloudProvider } from '../interfaces/providers';
import { Logger } from '../utils/logger';
import { EventEmitter } from 'events';

export class AutoScaler extends EventEmitter {
  private config: ScalingConfig;
  private logger: Logger;
  private providers: Map<string, CloudProvider> = new Map();
  private scalingTimers: Map<string, NodeJS.Timeout> = new Map();
  private cooldownTimers: Map<string, NodeJS.Timeout> = new Map();
  private isActive: boolean = false;

  constructor(config: ScalingConfig, logger: Logger) {
    super();
    this.config = config;
    this.logger = logger;
    this.setMaxListeners(15); // Prevent memory leak warnings
  }

  public addProvider(id: string, provider: CloudProvider): void {
    this.providers.set(id, provider);
    this.logger.info(`Provider ${id} added to auto-scaler`);
  }

  public removeProvider(id: string): void {
    // Clear any active timers for this provider
    this.clearProviderTimers(id);
    this.providers.delete(id);
    this.logger.info(`Provider ${id} removed from auto-scaler`);
  }

  private clearProviderTimers(providerId: string): void {
    const scalingTimer = this.scalingTimers.get(providerId);
    if (scalingTimer) {
      clearTimeout(scalingTimer);
      this.scalingTimers.delete(providerId);
    }

    const cooldownTimer = this.cooldownTimers.get(providerId);
    if (cooldownTimer) {
      clearTimeout(cooldownTimer);
      this.cooldownTimers.delete(providerId);
    }
  }

  public async startScaling(): Promise<void> {
    if (this.isActive) {
      this.logger.warn('Auto-scaling is already active');
      return;
    }

    this.isActive = true;
    this.logger.info('Auto-scaling started');

    // Start monitoring for each provider
    for (const [id] of this.providers) {
      this.scheduleScalingCheck(id);
    }
  }

  public async stopScaling(): Promise<void> {
    if (!this.isActive) {
      return;
    }

    this.isActive = false;
    this.logger.info('Auto-scaling stopped');

    // Clear all timers
    this.clearAllTimers();

    // Remove all listeners to prevent memory leaks
    this.removeAllListeners();
  }

  private clearAllTimers(): void {
    // Clear all scaling timers
    for (const [id, timer] of this.scalingTimers) {
      clearTimeout(timer);
    }
    this.scalingTimers.clear();

    // Clear all cooldown timers
    for (const [id, timer] of this.cooldownTimers) {
      clearTimeout(timer);
    }
    this.cooldownTimers.clear();
  }

  private scheduleScalingCheck(providerId: string): void {
    if (!this.isActive) return;

    const timer = setTimeout(async () => {
      try {
        await this.performScalingCheck(providerId);
        // Schedule next check if still active
        if (this.isActive) {
          this.scheduleScalingCheck(providerId);
        }
      } catch (error) {
        this.logger.error(`Scaling check failed for provider ${providerId}:`, error);
        // Still schedule next check to maintain resilience
        if (this.isActive) {
          this.scheduleScalingCheck(providerId);
        }
      }
    }, this.config.checkInterval);

    this.scalingTimers.set(providerId, timer);
  }

  private async performScalingCheck(providerId: string): Promise<void> {
    const provider = this.providers.get(providerId);
    if (!provider) {
      this.logger.warn(`Provider ${providerId} not found for scaling check`);
      return;
    }

    const metrics = await this.collectMetrics(providerId, provider);
    const decision = await this.makeScalingDecision(metrics);

    if (decision.shouldScale) {
      await this.executeScalingAction(providerId, provider, decision.action);
    }
  }

  private async collectMetrics(providerId: string, provider: CloudProvider): Promise<ScalingMetrics> {
    // This would collect actual metrics from the provider
    return {
      providerId,
      timestamp: new Date(),
      cpuUtilization: 0,
      memoryUtilization: 0,
      requestCount: 0,
      responseTime: 0,
      activeConnections: 0
    };
  }

  private async makeScalingDecision(metrics: ScalingMetrics): Promise<ScalingDecision> {
    const { cpuUtilization, memoryUtilization } = metrics;
    
    // Simple scaling logic
    if (cpuUtilization > this.config.scaleUpThreshold || memoryUtilization > this.config.scaleUpThreshold) {
      return {
        shouldScale: true,
        action: {
          type: 'scale-up',
          targetInstances: Math.ceil(cpuUtilization / this.config.scaleUpThreshold),
          reason: `High resource utilization: CPU ${cpuUtilization}%, Memory ${memoryUtilization}%`
        }
      };
    }

    if (cpuUtilization < this.config.scaleDownThreshold && memoryUtilization < this.config.scaleDownThreshold) {
      return {
        shouldScale: true,
        action: {
          type: 'scale-down',
          targetInstances: Math.max(1, Math.floor(cpuUtilization / this.config.scaleDownThreshold)),
          reason: `Low resource utilization: CPU ${cpuUtilization}%, Memory ${memoryUtilization}%`
        }
      };
    }

    return { shouldScale: false };
  }

  private async executeScalingAction(providerId: string, provider: CloudProvider, action: ScalingAction): Promise<void> {
    try {
      this.logger.info(`Executing ${action.type} for provider ${providerId}: ${action.reason}`);
      
      // Execute the scaling action
      // await provider.scale(action);
      
      this.emit('scalingAction', { providerId, action });
      
      // Set cooldown timer to prevent rapid scaling
      this.setCooldownTimer(providerId);
      
    } catch (error) {
      this.logger.error(`Scaling action failed for provider ${providerId}:`, error);
      this.emit('scalingError', { providerId, action, error });
    }
  }

  private setCooldownTimer(providerId: string): void {
    // Clear existing cooldown timer if any
    const existingTimer = this.cooldownTimers.get(providerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.cooldownTimers.delete(providerId);
      this.logger.debug(`Cooldown period ended for provider ${providerId}`);
    }, this.config.cooldownPeriod);

    this.cooldownTimers.set(providerId, timer);
  }

  public isInCooldown(providerId: string): boolean {
    return this.cooldownTimers.has(providerId);
  }

  // Cleanup method to be called before destroying the instance
  public async cleanup(): Promise<void> {
    await this.stopScaling();
    this.providers.clear();
    this.logger.info('Auto-scaler cleanup completed');
  }
}