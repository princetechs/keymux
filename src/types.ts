/**
 * Core type definitions for KeyMux
 */

export interface Key {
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

export interface RequestContext {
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

export interface LLMRequest {
  model: string;
  messages?: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  prompt?: string;
  max_tokens?: number;
  temperature?: number;
  stream?: boolean;
  [key: string]: any;
}

export interface LLMResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message?: {
      role: string;
      content: string;
    };
    text?: string;
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface RateLimitInfo {
  remaining: number;
  reset: Date;
  limit: number;
}

export interface ProviderConfig {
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

export interface KeyMuxConfig {
  port: number;
  host: string;
  strategy: string;
  providers: Record<string, ProviderConfig>;
  dashboard: {
    enabled: boolean;
    auth?: {
      enabled: boolean;
      username: string;
      password: string;
    };
  };
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error';
    format: 'json' | 'text';
  };
  metrics: {
    enabled: boolean;
    path: string;
    prometheus: boolean;
  };
}

export type RotationStrategy = 'round-robin' | 'least-used' | 'failover' | 'weighted' | 'cost-optimized';

export interface Metrics {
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