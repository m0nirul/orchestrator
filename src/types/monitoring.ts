export interface ResourceHealth {
  id: string;
  provider: string;
  region: string;
  type: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  lastChecked: Date;
  uptime: number;
  responseTime?: number;
  errorRate?: number;
  metadata: Record<string, any>;
}

export interface HealthCheckConfig {
  interval: number;
  timeout: number;
  retries: number;
  healthyThreshold: number;
  unhealthyThreshold: number;
}

export interface MonitoringMetrics {
  cpu: number;
  memory: number;
  network: {
    inbound: number;
    outbound: number;
  };
  storage: {
    used: number;
    total: number;
  };
  timestamp: Date;
}

export interface AlertRule {
  id: string;
  name: string;
  condition: string;
  threshold: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  notificationChannels: string[];
}

export interface MonitoringEvent {
  id: string;
  resourceId: string;
  type: 'health_check' | 'metric_threshold' | 'resource_change' | 'alert';
  severity: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}