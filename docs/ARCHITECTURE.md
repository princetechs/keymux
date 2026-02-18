# KeyMux Architecture

## System Overview

KeyMux is built as a lightweight HTTP proxy with intelligent key routing capabilities. The architecture prioritizes simplicity, performance, and extensibility.

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client App    │───▶│     KeyMux      │───▶│  LLM Provider   │
│  (OpenAI SDK)   │    │     Proxy       │    │ (OpenAI/etc.)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   Dashboard     │
                       │   & Metrics     │
                       └─────────────────┘
```

## Core Components

### 1. HTTP Server Layer
- **Framework**: Hono (lightweight, fast, TypeScript-native)
- **Responsibilities**: Request parsing, response formatting, middleware chain
- **Features**: Streaming responses, compression, CORS support

### 2. Router & Strategy Engine
- **Purpose**: Intelligent key selection and request routing
- **Strategies**: Pluggable rotation algorithms
- **State Management**: In-memory with optional persistence

### 3. Provider Adapters
- **Role**: Abstract different LLM provider APIs
- **Interface**: Unified request/response transformation
- **Extensibility**: Plugin architecture for new providers

### 4. Health Monitor
- **Function**: Track key status and performance
- **Metrics**: Rate limits, errors, latency, availability
- **Actions**: Automatic key disabling/re-enabling

### 5. Dashboard & Metrics
- **UI**: Simple HTML/CSS/JS (no frameworks)
- **API**: RESTful management endpoints
- **Export**: Prometheus metrics, JSON statistics

## Request Flow Architecture

```
Client Request
      │
      ▼
┌─────────────┐
│  Middleware │
│   Chain     │
├─────────────┤
│ • Logging   │
│ • Auth      │
│ • CORS      │
│ • Rate Limit│
└─────────────┘
      │
      ▼
┌─────────────┐
│   Router    │
│  Strategy   │
├─────────────┤
│ 1. Parse    │
│    Model    │
│ 2. Select   │
│    Provider │
│ 3. Choose   │
│    Key      │
│ 4. Route    │
│    Request  │
└─────────────┘
      │
      ▼
┌─────────────┐
│  Provider   │
│  Adapter    │
├─────────────┤
│ • Transform │
│   Request   │
│ • Add Auth  │
│ • Make Call │
│ • Parse     │
│   Response  │
└─────────────┘
      │
      ▼
┌─────────────┐
│  Health     │
│  Monitor    │
├─────────────┤
│ • Update    │
│   Metrics   │
│ • Check     │
│   Limits    │
│ • Handle    │
│   Errors    │
└─────────────┘
      │
      ▼
   Response
```

## Data Models

### Key Management
```typescript
interface Key {
  id: string;
  value: string;
  provider: string;
  isEnabled: boolean;
  isHealthy: boolean;
  metadata: {
    name?: string;
    cost?: number;
    priority?: number;
  };
  usage: {
    requests: number;
    tokens: number;
    errors: number;
    lastUsed?: Date;
  };
  rateLimit: {
    remaining: number;
    reset: Date;
    limit: number;
  };
  health: {
    status: 'healthy' | 'unhealthy' | 'unknown';
    lastCheck: Date;
    errorRate: number;
    avgLatencyMs: number;
    consecutiveErrors: number;
  };
}
```

### Request Context
```typescript
interface RequestContext {
  id: string;
  clientIp: string;
  userAgent: string;
  timestamp: Date;
  model: string;
  provider: string;
  selectedKey: Key;
  strategy: string;
  retryCount: number;
  duration?: number;
  error?: Error;
}
```

### Provider Configuration
```typescript
interface ProviderConfig {
  name: string;
  baseUrl: string;
  keys: Key[];
  models: string[];
  rateLimit: {
    rpm?: number;
    tpm?: number;
    detectHeaders: boolean;
  };
  retry: {
    maxAttempts: number;
    backoffMs: number;
    backoffMultiplier: number;
  };
  health: {
    checkIntervalMs: number;
    timeoutMs: number;
    endpoint?: string;
  };
}
```

## Component Architecture

### Server Module (server.ts)
```typescript
class KeyMuxServer {
  private app: Hono;
  private router: RequestRouter;
  private monitor: HealthMonitor;
  private dashboard: Dashboard;
  
  async start(port: number): Promise<void>;
  async stop(): Promise<void>;
  
  private setupMiddleware(): void;
  private setupRoutes(): void;
  private gracefulShutdown(): void;
}
```

### Router Module (router.ts)
```typescript
class RequestRouter {
  private strategies: Map<string, RotationStrategy>;
  private providers: Map<string, Provider>;
  
  async route(request: LLMRequest): Promise<LLMResponse>;
  
  private selectProvider(model: string): Provider;
  private selectKey(provider: Provider): Key;
  private handleFailover(error: Error, context: RequestContext): Promise<Key>;
}
```

### Strategy Interface
```typescript
interface RotationStrategy {
  name: string;
  
  selectKey(keys: Key[], context: RequestContext): Key;
  onSuccess(key: Key, context: RequestContext): void;
  onError(key: Key, error: Error, context: RequestContext): void;
}

// Implementation examples
class RoundRobinStrategy implements RotationStrategy {
  private currentIndex = 0;
  // ...
}

class LeastUsedStrategy implements RotationStrategy {
  // ...
}

class FailoverStrategy implements RotationStrategy {
  // ...
}
```

### Provider Interface
```typescript
interface Provider {
  name: string;
  config: ProviderConfig;
  
  validateKey(key: string): Promise<boolean>;
  makeRequest(key: string, request: LLMRequest): Promise<LLMResponse>;
  transformRequest(request: LLMRequest): any;
  transformResponse(response: any): LLMResponse;
  parseRateLimit(headers: Headers): RateLimitInfo;
  getModels(): string[];
}
```

## State Management

### In-Memory State
```typescript
class StateManager {
  private keys: Map<string, Key>;
  private metrics: Map<string, MetricValue[]>;
  private requestHistory: RequestContext[];
  
  // Periodic persistence to disk
  async persist(): Promise<void>;
  async restore(): Promise<void>;
}
```

### State Persistence (Optional)
- **File-based**: JSON files in data directory
- **Redis**: For multi-instance deployments
- **Database**: SQLite for persistent analytics

### Configuration Management
```typescript
class ConfigManager {
  private config: KeyMuxConfig;
  
  static fromEnv(): ConfigManager;
  static fromFile(path: string): ConfigManager;
  static fromCLI(args: string[]): ConfigManager;
  
  merge(other: Partial<KeyMuxConfig>): ConfigManager;
  validate(): ValidationResult;
}
```

## Error Handling Strategy

### Error Classification
```typescript
enum ErrorType {
  RATE_LIMIT = 'rate_limit',
  AUTH_ERROR = 'auth_error',
  NETWORK_ERROR = 'network_error',
  PROVIDER_ERROR = 'provider_error',
  CONFIG_ERROR = 'config_error',
  INTERNAL_ERROR = 'internal_error'
}

class KeyMuxError extends Error {
  type: ErrorType;
  keyId?: string;
  provider?: string;
  retryable: boolean;
  retryAfter?: number;
}
```

### Retry Logic
```typescript
class RetryManager {
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: RequestContext
  ): Promise<T> {
    // Exponential backoff with jitter
    // Circuit breaker pattern
    // Fallback key selection
  }
}
```

## Performance Optimizations

### Connection Pooling
```typescript
class ConnectionPool {
  private pools: Map<string, Agent>;
  
  getAgent(baseUrl: string): Agent {
    // HTTP/2 support
    // Keep-alive connections
    // Connection limits per host
  }
}
```

### Response Streaming
```typescript
async function streamResponse(
  providerStream: ReadableStream,
  clientResponse: Response
): Promise<void> {
  // Minimal buffering
  // Real-time token streaming
  // Error boundary handling
}
```

### Caching Layer (Optional)
```typescript
interface CacheStrategy {
  shouldCache(request: LLMRequest): boolean;
  getCacheKey(request: LLMRequest): string;
  getTTL(request: LLMRequest): number;
}

class ResponseCache {
  private cache: Map<string, CachedResponse>;
  private strategy: CacheStrategy;
  
  async get(key: string): Promise<LLMResponse | null>;
  async set(key: string, response: LLMResponse, ttl: number): Promise<void>;
}
```

## Monitoring & Observability

### Metrics Collection
```typescript
interface Metrics {
  requests: {
    total: number;
    success: number;
    errors: number;
    byProvider: Record<string, number>;
    byModel: Record<string, number>;
  };
  latency: {
    p50: number;
    p95: number;
    p99: number;
    avg: number;
  };
  keys: {
    total: number;
    healthy: number;
    rateLimited: number;
    disabled: number;
  };
  costs: {
    totalTokens: number;
    estimatedCost: number;
    byProvider: Record<string, number>;
  };
}
```

### Health Checks
```typescript
class HealthMonitor {
  private checkInterval: NodeJS.Timer;
  
  async checkAllKeys(): Promise<void>;
  async checkKey(key: Key): Promise<HealthStatus>;
  
  private updateKeyHealth(key: Key, status: HealthStatus): void;
  private disableUnhealthyKeys(): void;
  private enableRecoveredKeys(): void;
}
```

## Security Architecture

### Request Validation
```typescript
class SecurityMiddleware {
  validateRequest(req: Request): ValidationResult;
  sanitizeInput(input: any): any;
  checkRateLimit(clientIp: string): boolean;
  logSecurityEvent(event: SecurityEvent): void;
}
```

### Key Protection
```typescript
class KeyManager {
  private keys: Map<string, EncryptedKey>;
  
  async addKey(key: string, metadata?: KeyMetadata): Promise<string>;
  async removeKey(keyId: string): Promise<void>;
  async rotateKey(keyId: string, newKey: string): Promise<void>;
  
  // Keys never logged in plain text
  maskKey(key: string): string;
}
```

## Deployment Architecture

### Single Instance
```
┌─────────────────────────────────┐
│         KeyMux Instance         │
├─────────────────────────────────┤
│ • HTTP Server                   │
│ • All Components                │
│ • In-Memory State              │
│ • File Persistence             │
└─────────────────────────────────┘
```

### Load Balanced (Multiple Instances)
```
┌─────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Load        │───▶│ KeyMux Instance │    │ KeyMux Instance │
│ Balancer    │    │      #1         │    │      #2         │
└─────────────┘    └─────────────────┘    └─────────────────┘
                            │                       │
                            └───────────────────────┘
                                       │
                            ┌─────────────────┐
                            │  Shared State   │
                            │   (Redis)       │
                            └─────────────────┘
```

### Container Architecture
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

## Future Architecture Considerations

### Horizontal Scaling
- Stateless design for easy clustering
- External state store (Redis) support
- Load balancer compatibility

### Plugin System
```typescript
interface KeyMuxPlugin {
  name: string;
  version: string;
  
  onInit?(context: PluginContext): Promise<void>;
  onRequest?(context: RequestContext): Promise<void>;
  onResponse?(context: ResponseContext): Promise<void>;
  onError?(error: Error, context: ErrorContext): Promise<void>;
}
```

### Event System
```typescript
class EventBus {
  emit(event: string, data: any): void;
  on(event: string, handler: Function): void;
  
  // Events: request.start, request.end, key.disabled, 
  // provider.error, health.check, etc.
}
```

---

**Architecture Version**: 1.0  
**Last Updated**: February 2026  
**Review Cycle**: Monthly