# Deployment Guide

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- Cloud provider accounts (AWS, Azure, GCP)
- Valid cloud provider credentials

### Installation

1. Clone the repository:
```bash
git clone https://github.com/your-org/orchestrator.git
cd orchestrator
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Build the application:
```bash
npm run build
```

5. Start the service:
```bash
npm start
```

## Configuration

### Environment Variables

```bash
# Server Configuration
PORT=3000
NODE_ENV=production
LOG_LEVEL=info

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/orchestrator
REDIS_URL=redis://localhost:6379

# API Keys
API_SECRET_KEY=your-secret-key

# AWS Configuration
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_DEFAULT_REGION=us-west-2

# Azure Configuration
AZURE_CLIENT_ID=your-azure-client-id
AZURE_CLIENT_SECRET=your-azure-client-secret
AZURE_TENANT_ID=your-azure-tenant-id
AZURE_SUBSCRIPTION_ID=your-azure-subscription-id

# GCP Configuration
GCP_PROJECT_ID=your-gcp-project-id
GCP_KEY_FILE=path/to/service-account-key.json

# ML Model Configuration
ML_MODEL_PATH=./models/scaling-model.joblib
PREDICTION_INTERVAL=300

# Cost Optimization
COST_ANALYSIS_INTERVAL=3600
COST_THRESHOLD_ALERT=1000

# Monitoring
HEALTH_CHECK_INTERVAL=60
METRICS_RETENTION_DAYS=30
```

### Cloud Provider Setup

#### AWS Setup

1. Create IAM user with required permissions:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ec2:*",
        "ecs:*",
        "lambda:*",
        "cloudwatch:*",
        "iam:PassRole",
        "iam:ListRoles"
      ],
      "Resource": "*"
    }
  ]
}
```

2. Create access key and add to environment variables

#### Azure Setup

1. Create service principal:
```bash
az ad sp create-for-rbac --name orchestrator-sp --role Contributor
```

2. Add returned credentials to environment variables

#### GCP Setup

1. Create service account:
```bash
gcloud iam service-accounts create orchestrator \
    --description="Orchestrator service account" \
    --display-name="Orchestrator"
```

2. Grant required roles:
```bash
gcloud projects add-iam-policy-binding PROJECT_ID \
    --member="serviceAccount:orchestrator@PROJECT_ID.iam.gserviceaccount.com" \
    --role="roles/compute.admin"
```

3. Create and download key file:
```bash
gcloud iam service-accounts keys create key.json \
    --iam-account=orchestrator@PROJECT_ID.iam.gserviceaccount.com
```

## Docker Deployment

### Using Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  orchestrator:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://postgres:password@db:5432/orchestrator
      - REDIS_URL=redis://redis:6379
    depends_on:
      - db
      - redis
    volumes:
      - ./config:/app/config:ro
      - ./models:/app/models:ro

  db:
    image: postgres:15
    environment:
      POSTGRES_DB: orchestrator
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

Start with:
```bash
docker-compose up -d
```

### Kubernetes Deployment

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orchestrator
  labels:
    app: orchestrator
spec:
  replicas: 3
  selector:
    matchLabels:
      app: orchestrator
  template:
    metadata:
      labels:
        app: orchestrator
    spec:
      containers:
      - name: orchestrator
        image: orchestrator:latest
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: orchestrator-secrets
              key: database-url
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: orchestrator-service
spec:
  selector:
    app: orchestrator
  ports:
    - protocol: TCP
      port: 80
      targetPort: 3000
  type: LoadBalancer
```

Deploy with:
```bash
kubectl apply -f k8s/
```

## Production Considerations

### Security

- Use strong API keys and rotate regularly
- Enable HTTPS with valid SSL certificates
- Implement network security groups/firewalls
- Use secrets management (AWS Secrets Manager, Azure Key Vault, etc.)
- Enable audit logging
- Regular security updates

### High Availability

- Deploy multiple instances behind load balancer
- Use managed database services (RDS, Azure SQL, Cloud SQL)
- Implement health checks and auto-recovery
- Set up monitoring and alerting
- Use container orchestration (Kubernetes, ECS)

### Performance

- Enable Redis caching
- Configure database connection pooling
- Set appropriate resource limits
- Monitor and tune JVM settings
- Use CDN for static assets

### Monitoring

- Application metrics (Prometheus/Grafana)
- Log aggregation (ELK stack, Fluentd)
- APM tools (New Relic, DataDog)
- Cloud provider monitoring
- Custom dashboards

### Backup and Recovery

- Automated database backups
- Configuration backup
- Disaster recovery procedures
- Test restore procedures regularly
- Document recovery processes

## Scaling

### Horizontal Scaling

The orchestrator is designed to be stateless and can be horizontally scaled:

```bash
# Docker Compose
docker-compose up --scale orchestrator=3

# Kubernetes
kubectl scale deployment orchestrator --replicas=5
```

### Database Scaling

- Use read replicas for read-heavy workloads
- Implement database sharding if needed
- Consider managed database services
- Monitor query performance

## Troubleshooting

### Common Issues

1. **Cloud Provider Authentication Failures**
   - Verify credentials are correct
   - Check IAM permissions
   - Ensure service accounts are active

2. **High Memory Usage**
   - Check for memory leaks in ML models
   - Adjust garbage collection settings
   - Monitor resource usage patterns

3. **Slow API Responses**
   - Enable caching
   - Check database query performance
   - Review cloud provider API limits

### Logs

Logs are structured JSON and can be queried:

```bash
# View recent logs
docker-compose logs -f orchestrator

# Filter by level
docker-compose logs orchestrator | grep ERROR

# Query specific deployment
kubectl logs -l app=orchestrator | grep "deploymentId=dep-123"
```

### Health Checks

Health endpoints:
- `GET /health` - Basic health check
- `GET /ready` - Readiness check with dependencies
- `GET /metrics` - Prometheus metrics

## Updates and Maintenance

### Rolling Updates

```bash
# Build new image
docker build -t orchestrator:v1.2.0 .

# Update deployment
kubectl set image deployment/orchestrator orchestrator=orchestrator:v1.2.0

# Monitor rollout
kubectl rollout status deployment/orchestrator
```

### Database Migrations

```bash
# Run pending migrations
npm run migrate

# Check migration status
npm run migrate:status
```

### Backup Procedures

```bash
# Database backup
pg_dump $DATABASE_URL > backup-$(date +%Y%m%d).sql

# Configuration backup
tar -czf config-backup-$(date +%Y%m%d).tar.gz config/
```