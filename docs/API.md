# Orchestrator API Documentation

## Overview

The Orchestrator provides a unified REST API for managing multi-cloud infrastructure deployments with intelligent auto-scaling and cost optimization.

## Base URL

```
http://localhost:3000/api/v1
```

## Authentication

All API requests require authentication via API key in the header:

```
Authorization: Bearer <your-api-key>
```

## Endpoints

### Deployments

#### Create Deployment

```http
POST /deployments
```

**Request Body:**
```json
{
  "name": "my-app",
  "provider": "aws",
  "region": "us-west-2",
  "resources": [
    {
      "type": "compute",
      "config": {
        "instanceType": "t3.medium",
        "minInstances": 2,
        "maxInstances": 10
      }
    }
  ]
}
```

**Response:**
```json
{
  "id": "dep-123",
  "status": "creating",
  "createdAt": "2024-01-01T00:00:00Z"
}
```

#### Get Deployment Status

```http
GET /deployments/{id}
```

**Response:**
```json
{
  "id": "dep-123",
  "name": "my-app",
  "status": "running",
  "health": "healthy",
  "resources": [
    {
      "id": "res-456",
      "type": "compute",
      "status": "running",
      "metrics": {
        "cpu": 45.2,
        "memory": 67.8
      }
    }
  ],
  "cost": {
    "current": 125.50,
    "projected": 3765.00
  }
}
```

#### List Deployments

```http
GET /deployments
```

**Query Parameters:**
- `provider` (optional): Filter by cloud provider
- `status` (optional): Filter by deployment status
- `limit` (optional): Number of results (default: 50)
- `offset` (optional): Pagination offset (default: 0)

#### Update Deployment

```http
PUT /deployments/{id}
```

**Request Body:**
```json
{
  "resources": [
    {
      "type": "compute",
      "config": {
        "maxInstances": 15
      }
    }
  ]
}
```

#### Delete Deployment

```http
DELETE /deployments/{id}
```

### Scaling

#### Get Scaling Predictions

```http
GET /deployments/{id}/scaling/predictions
```

**Query Parameters:**
- `hours` (optional): Prediction horizon in hours (default: 24)

**Response:**
```json
{
  "predictions": [
    {
      "timestamp": "2024-01-01T01:00:00Z",
      "expectedLoad": 75.5,
      "recommendedInstances": 5
    }
  ],
  "confidence": 0.87
}
```

#### Manual Scale

```http
POST /deployments/{id}/scaling/manual
```

**Request Body:**
```json
{
  "instances": 8,
  "reason": "Expected traffic spike"
}
```

### Cost Analysis

#### Get Cost Report

```http
GET /deployments/{id}/cost
```

**Query Parameters:**
- `period` (optional): Time period (hour, day, week, month)
- `start` (optional): Start date (ISO 8601)
- `end` (optional): End date (ISO 8601)

**Response:**
```json
{
  "current": {
    "total": 125.50,
    "breakdown": {
      "compute": 95.00,
      "storage": 20.50,
      "network": 10.00
    }
  },
  "optimization": {
    "potentialSavings": 35.75,
    "recommendations": [
      {
        "type": "rightsizing",
        "description": "Downsize underutilized instances",
        "savings": 25.00
      }
    ]
  }
}
```

### Monitoring

#### Get Health Status

```http
GET /deployments/{id}/health
```

**Response:**
```json
{
  "overall": "healthy",
  "components": [
    {
      "name": "web-server",
      "status": "healthy",
      "checks": [
        {
          "name": "http_response",
          "status": "passing",
          "lastCheck": "2024-01-01T00:00:00Z"
        }
      ]
    }
  ]
}
```

#### Get Metrics

```http
GET /deployments/{id}/metrics
```

**Query Parameters:**
- `metric` (optional): Specific metric name
- `start` (optional): Start time (ISO 8601)
- `end` (optional): End time (ISO 8601)
- `interval` (optional): Data interval (1m, 5m, 1h)

## Error Responses

All error responses follow this format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "details": {
      "field": "instanceType",
      "reason": "Unsupported instance type"
    }
  }
}
```

### Error Codes

- `VALIDATION_ERROR`: Invalid request parameters
- `AUTHENTICATION_ERROR`: Invalid or missing API key
- `AUTHORIZATION_ERROR`: Insufficient permissions
- `RESOURCE_NOT_FOUND`: Requested resource doesn't exist
- `PROVIDER_ERROR`: Cloud provider API error
- `INTERNAL_ERROR`: Unexpected server error

## Rate Limiting

- 1000 requests per hour per API key
- Rate limit headers included in responses:
  - `X-RateLimit-Limit`
  - `X-RateLimit-Remaining`
  - `X-RateLimit-Reset`

## Webhooks

The orchestrator can send webhooks for important events:

### Configuration

```http
POST /webhooks
```

**Request Body:**
```json
{
  "url": "https://your-app.com/webhooks/orchestrator",
  "events": ["deployment.created", "scaling.triggered", "cost.threshold"]
}
```

### Event Types

- `deployment.created`
- `deployment.updated`
- `deployment.deleted`
- `scaling.triggered`
- `health.degraded`
- `cost.threshold`

### Webhook Payload

```json
{
  "event": "scaling.triggered",
  "timestamp": "2024-01-01T00:00:00Z",
  "data": {
    "deploymentId": "dep-123",
    "previousInstances": 3,
    "newInstances": 5,
    "reason": "CPU threshold exceeded"
  }
}
```