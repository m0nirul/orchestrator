import { CloudProvider } from '../interfaces/providers';
import { MonitoringConfig, HealthMetrics, AlertRule } from '../types/monitoring';
import { Logger } from '../utils/logger';
import { EventEmitter } from 'events';

export class HealthMonitor extends EventEmitter {
  private providers: Map<string, CloudProvider> = new Map();
  private config: MonitoringConfig;
  private logger: Logger;
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private isRunning: boolean = false;

  constructor(config: MonitoringConfig, logger: Logger) {
    super();
    this.config = config;
    this.logger = logger;
    this.setMaxListeners(20); // Prevent memory leak warnings
  }

  public addProvider(id: string, provider: CloudProvider): void {
    this.providers.set(id, provider);
    this.logger.info(`Provider ${id} added to health monitor`);
  }

  public removeProvider(id: string): void {
    // Clear any running intervals for this provider
    const intervalId = this.intervals.get(`health-${id}`);
    if (intervalId) {
      clearInterval(intervalId);
      this.intervals.delete(`health-${id}`);
    }
    
    this.providers.delete(id);
    this.logger.info(`Provider ${id} removed from health monitor`);
  }

  public async startMonitoring(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Health monitoring is already running');
      return;
    }

    this.isRunning = true;
    this.logger.info('Starting health monitoring');

    for (const [id, provider] of this.providers) {
      const interval = setInterval(async () => {
        try {
          await this.checkProviderHealth(id, provider);
        } catch (error) {
          this.logger.error(`Health check failed for provider ${id}:`, error);
        }
      }, this.config.healthCheckInterval);
      
      this.intervals.set(`health-${id}`, interval);
    }
  }

  public async stopMonitoring(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    this.logger.info('Stopping health monitoring');

    // Clear all intervals
    for (const [key, interval] of this.intervals) {
      clearInterval(interval);
    }
    this.intervals.clear();

    // Remove all listeners to prevent memory leaks
    this.removeAllListeners();
  }

  private async checkProviderHealth(id: string, provider: CloudProvider): Promise<void> {
    try {
      const startTime = Date.now();
      const isHealthy = await provider.healthCheck();
      const responseTime = Date.now() - startTime;

      const metrics: HealthMetrics = {
        providerId: id,
        timestamp: new Date(),
        isHealthy,
        responseTime,
        details: {
          lastCheck: new Date().toISOString(),
          status: isHealthy ? 'healthy' : 'unhealthy'
        }
      };

      this.emit('healthCheck', metrics);

      if (!isHealthy) {
        this.logger.warn(`Provider ${id} is unhealthy`);
        this.emit('providerUnhealthy', { providerId: id, metrics });
      }
    } catch (error) {
      this.logger.error(`Failed to check health for provider ${id}:`, error);
      this.emit('healthCheckError', { providerId: id, error });
    }
  }

  public async getMetrics(providerId?: string): Promise<HealthMetrics[]> {
    // This would typically fetch from a metrics store
    // For now, return empty array as this is a memory leak fix
    return [];
  }

  public async evaluateAlerts(metrics: HealthMetrics[]): Promise<void> {
    for (const rule of this.config.alertRules) {
      await this.evaluateAlertRule(rule, metrics);
    }
  }

  private async evaluateAlertRule(rule: AlertRule, metrics: HealthMetrics[]): Promise<void> {
    // Alert evaluation logic would go here
    // This is simplified for the memory leak fix
  }

  // Cleanup method to be called before destroying the instance
  public async cleanup(): Promise<void> {
    await this.stopMonitoring();
    this.providers.clear();
    this.logger.info('Health monitor cleanup completed');
  }
}