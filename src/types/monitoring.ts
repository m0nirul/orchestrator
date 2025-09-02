export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy' | 'error';
  resourceCount: number;
  errorRate?: number;
  availability?: number;
  lastCheck?: Date;
}

export interface HealthMetrics {
  timestamp: Date;
  providerId: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'error';
  responseTime: number;
  resourceCount: number;
  errorRate: number;
  availability: number;
}

export interface MonitoringConfig {
  healthCheckInterval: number;
  alertThresholds: {
    errorRate: number;
    responseTime: number;
    availability: number;
  };
  retentionPeriod: number;
  maxMetricsBufferSize?: number;
}

export interface AlertRule {
  id: string;
  name: string;
  condition: string;
  threshold: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
}

export interface MonitoringAlert {
  id: string;
  ruleId: string;
  providerId: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: Date;
  resolved: boolean;
  resolvedAt?: Date;
}

export interface PerformanceMetrics {
  timestamp: Date;
  providerId: string;
  cpuUsage: number;
  memoryUsage: number;
  networkIO: {
    inbound: number;
    outbound: number;
  };
  diskIO: {
    read: number;
    write: number;
  };
  activeConnections: number;
}