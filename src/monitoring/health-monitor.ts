import { ResourceHealth, HealthCheckConfig, MonitoringMetrics, MonitoringEvent, AlertRule } from '../types/monitoring';
import { CloudResource } from '../types/cloud';
import { logger } from '../utils/logger';
import { EventEmitter } from 'events';

export class HealthMonitor extends EventEmitter {
  private healthChecks: Map<string, ResourceHealth> = new Map();
  private checkIntervals: Map<string, NodeJS.Timeout> = new Map();
  private alertRules: Map<string, AlertRule> = new Map();
  private config: HealthCheckConfig;

  constructor(config: HealthCheckConfig) {
    super();
    this.config = config;
  }

  public startMonitoring(resource: CloudResource): void {
    const healthCheck: ResourceHealth = {
      id: resource.id,
      provider: resource.provider,
      region: resource.region,
      type: resource.type,
      status: 'unknown',
      lastChecked: new Date(),
      uptime: 0,
      metadata: resource.metadata
    };

    this.healthChecks.set(resource.id, healthCheck);
    this.scheduleHealthCheck(resource.id);
    
    logger.info(`Started monitoring resource ${resource.id}`);
  }

  public stopMonitoring(resourceId: string): void {
    const interval = this.checkIntervals.get(resourceId);
    if (interval) {
      clearInterval(interval);
      this.checkIntervals.delete(resourceId);
    }
    
    this.healthChecks.delete(resourceId);
    logger.info(`Stopped monitoring resource ${resourceId}`);
  }

  public getResourceHealth(resourceId: string): ResourceHealth | undefined {
    return this.healthChecks.get(resourceId);
  }

  public getAllHealthStatus(): ResourceHealth[] {
    return Array.from(this.healthChecks.values());
  }

  public addAlertRule(rule: AlertRule): void {
    this.alertRules.set(rule.id, rule);
    logger.info(`Added alert rule: ${rule.name}`);
  }

  public removeAlertRule(ruleId: string): void {
    this.alertRules.delete(ruleId);
    logger.info(`Removed alert rule: ${ruleId}`);
  }

  private scheduleHealthCheck(resourceId: string): void {
    const interval = setInterval(async () => {
      await this.performHealthCheck(resourceId);
    }, this.config.interval);
    
    this.checkIntervals.set(resourceId, interval);
  }

  private async performHealthCheck(resourceId: string): Promise<void> {
    const health = this.healthChecks.get(resourceId);
    if (!health) return;

    try {
      const startTime = Date.now();
      const isHealthy = await this.checkResourceHealth(resourceId);
      const responseTime = Date.now() - startTime;

      const previousStatus = health.status;
      health.status = isHealthy ? 'healthy' : 'unhealthy';
      health.lastChecked = new Date();
      health.responseTime = responseTime;
      
      if (isHealthy) {
        health.uptime += this.config.interval;
      }

      // Emit status change event
      if (previousStatus !== health.status) {
        const event: MonitoringEvent = {
          id: `${resourceId}-${Date.now()}`,
          resourceId,
          type: 'health_check',
          severity: health.status === 'healthy' ? 'info' : 'error',
          message: `Resource ${resourceId} status changed from ${previousStatus} to ${health.status}`,
          timestamp: new Date()
        };
        
        this.emit('statusChange', event);
        this.evaluateAlertRules(health, event);
      }

    } catch (error) {
      health.status = 'unknown';
      health.lastChecked = new Date();
      
      logger.error(`Health check failed for resource ${resourceId}:`, error);
      
      const event: MonitoringEvent = {
        id: `${resourceId}-${Date.now()}`,
        resourceId,
        type: 'health_check',
        severity: 'error',
        message: `Health check failed for resource ${resourceId}: ${error}`,
        timestamp: new Date(),
        metadata: { error: error instanceof Error ? error.message : String(error) }
      };
      
      this.emit('healthCheckError', event);
    }
  }

  private async checkResourceHealth(resourceId: string): Promise<boolean> {
    // This is a simplified health check - in real implementation,
    // this would make actual calls to cloud provider APIs
    // or perform HTTP health checks on the resources
    
    return new Promise((resolve) => {
      // Simulate health check with 95% success rate
      setTimeout(() => {
        resolve(Math.random() > 0.05);
      }, Math.random() * 1000);
    });
  }

  private evaluateAlertRules(health: ResourceHealth, event: MonitoringEvent): void {
    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;

      let shouldAlert = false;
      
      switch (rule.condition) {
        case 'status_unhealthy':
          shouldAlert = health.status === 'unhealthy';
          break;
        case 'response_time_high':
          shouldAlert = (health.responseTime || 0) > rule.threshold;
          break;
        case 'uptime_low':
          shouldAlert = health.uptime < rule.threshold;
          break;
      }

      if (shouldAlert) {
        const alertEvent: MonitoringEvent = {
          id: `alert-${rule.id}-${Date.now()}`,
          resourceId: health.id,
          type: 'alert',
          severity: rule.severity as any,
          message: `Alert triggered: ${rule.name} for resource ${health.id}`,
          timestamp: new Date(),
          metadata: { ruleId: rule.id, ruleName: rule.name }
        };
        
        this.emit('alert', alertEvent);
        logger.warn(`Alert triggered: ${rule.name} for resource ${health.id}`);
      }
    }
  }

  public getHealthSummary(): { healthy: number; unhealthy: number; unknown: number; total: number } {
    const summary = { healthy: 0, unhealthy: 0, unknown: 0, total: 0 };
    
    for (const health of this.healthChecks.values()) {
      summary.total++;
      switch (health.status) {
        case 'healthy':
          summary.healthy++;
          break;
        case 'unhealthy':
        case 'degraded':
          summary.unhealthy++;
          break;
        default:
          summary.unknown++;
      }
    }
    
    return summary;
  }
}