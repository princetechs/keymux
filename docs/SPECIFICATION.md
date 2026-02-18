# KeyMux Technical Specification

## Overview

KeyMux is a lightweight, OpenAI-compatible API proxy that intelligently rotates multiple API keys across LLM providers to avoid rate limits and optimize costs.

## Core Features

### 1. Multi-Provider Support
- **OpenAI**: GPT-3.5, GPT-4, GPT-4o, embeddings
- **Anthropic**: Claude 3 (Haiku, Sonnet, Opus), Claude 3.5
- **Google**: Gemini 1.0, Gemini 1.5 (Pro, Flash)
- **Extensible**: Plugin architecture for new providers

### 2. Key Rotation Strategies
- **Round Robin**: Cycle through keys sequentially
- **Least Used**: Prefer keys with lowest usage count
- **Failover**: Primary key with backup fallbacks
- **Weighted**: Distribute load based on key quotas
- **Cost Optimized**: Route to cheapest available key first

### 3. Rate Limit Management
- **Auto-detection**: Parse rate limit headers
- **Predictive switching**: Switch before hitting limits
- **Backoff strategies**: Exponential backoff for failed keys
- **Health tracking**: Monitor key status and performance

### 4. Usage Analytics
- **Per-key metrics**: Requests, tokens, errors, latency
- **Cost tracking**: Estimated spend per key/provider
- **Real-time dashboard**: Live key status and metrics
- **Export options**: JSON, CSV, Prometheus metrics

## API Design

### OpenAI-Compatible Endpoints

```
POST /v1/chat/completions
POST /v1/completions  
POST /v1/embeddings
GET  /v1/models
```

### KeyMux Management Endpoints

```
GET  /health                    # Service health check
GET  /keys                      # Key status and metrics  
GET  /metrics                   # Prometheus metrics
GET  /dashboard                 # Web dashboard
POST /keys/:id/disable          # Disable specific key
POST /keys/:id/enable           # Enable specific key
POST /keys/test                 # Test all keys
```

### Request/Response Format

**Input**: Standard OpenAI format
```json
{
  "model": "gpt-4",
  "messages": [
    {"role": "user", "content": "Hello!"}
  ],
  "max_tokens": 100
}
```

**Output**: Standard OpenAI format + KeyMux headers
```json
{
  "choices": [
    {"message": {"role": "assistant", "content": "Hi there!"}}
  ],
  "usage": {"prompt_tokens": 2, "completion_tokens": 3}
}
```

**Additional Headers**:
```
X-KeyMux-Provider: openai
X-KeyMux-Key-ID: key-1  
X-KeyMux-Strategy: round-robin
X-KeyMux-Request-ID: req-12345
```

## Configuration

### Environment Variables (Zero-Config)
```bash
# Simple setup
KEYS=sk-1,sk-2,sk-3

# Advanced setup  
OPENAI_KEYS=sk-1,sk-2
ANTHROPIC_KEYS=sk-ant-1,sk-ant-2
GOOGLE_KEYS=google-key-1

PORT=3000
STRATEGY=round-robin
LOG_LEVEL=info
```

### JSON Configuration File
```json
{
  "providers": {
    "openai": {
      "keys": ["sk-1", "sk-2"],
      "baseUrl": "https://api.openai.com/v1",
      "models": ["gpt-4", "gpt-3.5-turbo"]
    },
    "anthropic": {
      "keys": ["sk-ant-1"],
      "baseUrl": "https://api.anthropic.com",
      "models": ["claude-3-sonnet-20240229"]
    }
  },
  "routing": {
    "strategy": "least-used",
    "healthCheck": {
      "enabled": true,
      "intervalMs": 60000
    },
    "rateLimit": {
      "enabled": true,
      "bufferPercent": 10
    }
  },
  "dashboard": {
    "enabled": true,
    "auth": {
      "enabled": false,
      "username": "admin",
      "password": "secure"
    }
  }
}
```

### CLI Arguments
```bash
npx keymux \
  --keys sk-1,sk-2,sk-3 \
  --strategy round-robin \
  --port 3000 \
  --config ./config.json
```

## Key Rotation Logic

### Strategy Implementation

**Round Robin**:
```typescript
class RoundRobinStrategy {
  private currentIndex = 0;
  
  selectKey(keys: Key[]): Key {
    const healthyKeys = keys.filter(k => k.isHealthy);
    if (healthyKeys.length === 0) throw new Error('No healthy keys');
    
    const key = healthyKeys[this.currentIndex % healthyKeys.length];
    this.currentIndex++;
    return key;
  }
}
```

**Least Used**:
```typescript
class LeastUsedStrategy {
  selectKey(keys: Key[]): Key {
    const healthyKeys = keys.filter(k => k.isHealthy);
    return healthyKeys.reduce((min, key) => 
      key.usageCount < min.usageCount ? key : min
    );
  }
}
```

### Health Monitoring

```typescript
interface KeyHealth {
  id: string;
  isHealthy: boolean;
  rateLimitRemaining: number;
  rateLimitReset: Date;
  errorRate: number;
  avgLatencyMs: number;
  lastError?: {
    timestamp: Date;
    error: string;
    httpStatus: number;
  };
}
```

## Provider Adapters

### Base Provider Interface
```typescript
interface Provider {
  name: string;
  baseUrl: string;
  
  validateKey(key: string): Promise<boolean>;
  makeRequest(key: string, request: any): Promise<Response>;
  parseRateLimit(headers: Headers): RateLimitInfo;
  transformRequest(request: any): any;
  transformResponse(response: any): any;
}
```

### OpenAI Provider
```typescript
class OpenAIProvider implements Provider {
  name = 'openai';
  baseUrl = 'https://api.openai.com/v1';
  
  async makeRequest(key: string, request: any) {
    return fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });
  }
  
  parseRateLimit(headers: Headers): RateLimitInfo {
    return {
      remaining: parseInt(headers.get('x-ratelimit-remaining-requests') || '0'),
      reset: new Date(parseInt(headers.get('x-ratelimit-reset-requests') || '0') * 1000)
    };
  }
}
```

## Error Handling

### Rate Limit Responses
```json
{
  "error": {
    "type": "rate_limit_exceeded",
    "message": "All keys exhausted. Try again in 60 seconds.",
    "retry_after": 60,
    "details": {
      "total_keys": 3,
      "healthy_keys": 0,
      "next_reset": "2024-01-01T12:00:00Z"
    }
  }
}
```

### Key Failure Responses  
```json
{
  "error": {
    "type": "key_error", 
    "message": "Primary key failed, retrying with backup",
    "retries": 2,
    "fallback_key": "key-2"
  }
}
```

## Performance Requirements

### Response Times
- **Proxy overhead**: <10ms added latency
- **Key selection**: <1ms for strategy execution
- **Health checks**: <100ms per key
- **Dashboard load**: <500ms initial load

### Resource Usage
- **Memory**: <100MB base + <10MB per 1000 keys
- **CPU**: <5% idle, <20% under load
- **Disk**: <10MB storage for logs and state
- **Network**: Minimal overhead (headers only)

### Scalability
- **Keys**: Support 1000+ keys per instance  
- **Requests**: Handle 10,000+ req/min per core
- **Providers**: Support 10+ providers simultaneously
- **Concurrent**: 500+ simultaneous connections

## Security Considerations

### Key Storage
- Environment variables (recommended)
- Encrypted configuration files
- External secret managers (AWS Secrets, HashiCorp Vault)
- Never log keys in plain text

### Access Control
- Optional basic auth for dashboard
- API key authentication for management endpoints
- IP allowlist support
- Request ID tracking for audit trails

### Data Privacy
- No request/response content logging by default
- Configurable content filtering
- Secure key rotation without service interruption
- Zero-trust key validation

## Deployment Options

### NPM Package
```bash
npm install -g keymux
KEYS=sk-1,sk-2 keymux
```

### Docker Container
```bash
docker run -e KEYS=sk-1,sk-2 -p 3000:3000 keymux/keymux
```

### Docker Compose
```yaml
services:
  keymux:
    image: keymux/keymux
    ports:
      - "3000:3000"
    environment:
      - KEYS=sk-1,sk-2,sk-3
      - STRATEGY=least-used
    volumes:
      - ./config.json:/app/config.json
```

### Kubernetes Deployment
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: keymux
spec:
  replicas: 3
  selector:
    matchLabels:
      app: keymux
  template:
    spec:
      containers:
      - name: keymux
        image: keymux/keymux
        env:
        - name: KEYS
          valueFrom:
            secretKeyRef:
              name: llm-keys
              key: keys
```

---

**Version**: 0.1.0  
**Last Updated**: February 2026  
**Next Review**: March 2026