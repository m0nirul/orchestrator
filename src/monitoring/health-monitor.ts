import { EventEmitter } from 'events';
import { Logger } from '../utils/logger';
import { HealthStatus, HealthMetrics, MonitoringConfig } from '../types/monitoring';
import { CloudProvider } from '../interfaces/providers';

export class HealthMonitor extends EventEmitter {
  private logger: Logger;
  private providers: Map<string, CloudProvider>;
  private healthChecks: Map<string, NodeJS.Timeout>;
  private isRunning: boolean;
  private config: MonitoringConfig;
  private meticsBuffer: Map<string, HealthMetrics[]>;
  private maxBufferSize: number = 100;

  constructor(config: MonitoringConfig, logger: Logger) {
    super();
    this.config = config;
    this.logger = logger;
    this.providers = new Map();
    this.healthChecks = new Map();
    this.meticsBuffer = new Map();
    this.isRunning = false;
    
    // Set max listeners to prevent memory leak warnings
    this.setMaxListeners(50);
  }

  addProvider(providerId: string, provider: CloudProvider): void {
    try {
      this.providers.set(providerId, provider);
      this.meticsBuffer.set(providerId, []);
      
      if (this.isRunning) {
        this.startHealthCheck(providerId);
      }
    } catch (error) {
      this.logger.error(`Failed to add provider ${providerId}:`, error);
      throw error;
    }
  }

  removeProvider(providerId: string): void {
    try {
      this.stopHealthCheck(providerId);
      this.providers.delete(providerId);
      this.meticsBuffer.delete(providerId);
      this.logger.info(`Removed provider ${providerId} from health monitoring`);
    } catch (error) {
      this.logger.error(`Failed to remove provider ${providerId}:`, error);
    }
  }

  start(): void {
    if (this.isRunning) {
      this.logger.warn('Health monitor is already running');
      return;
    }

    try {
      this.isRunning = true;
      
      for (const [providerId] of this.providers) {
        this.startHealthCheck(providerId);
      }
      
      this.logger.info('Health monitor started');
      this.emit('started');
    } catch (error) {
      this.logger.error('Failed to start health monitor:', error);
      this.isRunning = false;
      throw error;
    }
  }

  stop(): void {
    if (!this.isRunning) {
      return;
    }

    try {
      this.isRunning = false;
      
      // Clear all health check intervals
      for (const [providerId, interval] of this.healthChecks) {
        clearInterval(interval);
        this.healthChecks.delete(providerId);
      }
      
      // Clear metrics buffer to free memory
      this.meticsBuffer.clear();
      
      // Remove all listeners to prevent memory leaks
      this.removeAllListeners();
      
      this.logger.info('Health monitor stopped');
      this.emit('stopped');
    } catch (error) {
      this.logger.error('Error stopping health monitor:', error);
    }
  }

  private startHealthCheck(providerId: string): void {
    const interval = setInterval(async () => {
      try {
        await this.performHealthCheck(providerId);
      } catch (error) {
        this.logger.error(`Health check failed for provider ${providerId}:`, error);
        this.emit('healthCheckFailed', { providerId, error });
      }
    }, this.config.healthCheckInterval);
    
    this.healthChecks.set(providerId, interval);
    this.logger.debug(`Started health check for provider ${providerId}`);
  }

  private stopHealthCheck(providerId: string): void {
    const interval = this.healthChecks.get(providerId);
    if (interval) {
      clearInterval(interval);
      this.healthChecks.delete(providerId);
      this.logger.debug(`Stopped health check for provider ${providerId}`);
    }
  }

  private async performHealthCheck(providerId: string): Promise<void> {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new Error(`Provider ${providerId} not found`);
    }

    try {
      const startTime = Date.now();
      const healthStatus = await provider.getHealthStatus();
      const responseTime = Date.now() - startTime;
      
      const metrics: HealthMetrics = {
        timestamp: new Date(),
        providerId,
        status: healthStatus.status,
        responseTime,
        resourceCount: healthStatus.resourceCount,
        errorRate: healthStatus.errorRate || 0,
        availability: healthStatus.availability || 100
      };
      
      this.addMetricsToBuffer(providerId, metrics);
      this.emit('healthMetrics', metrics);
      
      if (healthStatus.status !== 'healthy') {
        this.emit('providerUnhealthy', { providerId, status: healthStatus.status });
      }
    } catch (error) {
      const errorMetrics: HealthMetrics = {
        timestamp: new Date(),
        providerId,
        status: 'error',
        responseTime: -1,
        resourceCount: 0,
        errorRate: 100,
        availability: 0
      };
      
      this.addMetricsToBuffer(providerId, errorMetrics);
      this.emit('healthMetrics', errorMetrics);
      throw error;
    }
  }

  private addMetricsToBuffer(providerId: string, metrics: HealthMetrics): void {
    const buffer = this.meticsBuffer.get(providerId);
    if (buffer) {
      buffer.push(metrics);
      
      // Prevent memory leaks by limiting buffer size
      if (buffer.length > this.maxBufferSize) {
        buffer.shift(); // Remove oldest entry
      }
    }
  }

  getProviderMetrics(providerId: string): HealthMetrics[] {
    return this.meticsBuffer.get(providerId) || [];
  }

  getAllMetrics(): Map<string, HealthMetrics[]> {
    return new Map(this.meticsBuffer);
  }

  getProviderHealth(providerId: string): HealthStatus | null {
    const metrics = this.meticsBuffer.get(providerId);
    if (!metrics || metrics.length === 0) {
      return null;
    }
    
    const latest = metrics[metrics.length - 1];
    return {
      status: latest.status,
      resourceCount: latest.resourceCount,
      errorRate: latest.errorRate,
      availability: latest.availability,
      lastCheck: latest.timestamp
    };
  }
}