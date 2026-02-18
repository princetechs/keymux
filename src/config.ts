/**
 * Configuration management for KeyMux
 */

import { z } from 'zod';
import { readFileSync } from 'fs';
import { logger } from './utils/logger.js';
import type { KeyMuxConfig, RotationStrategy, Key } from './types.js';

// Validation schemas
const KeySchema = z.object({
  id: z.string(),
  value: z.string(),
  provider: z.string(),
  isEnabled: z.boolean().default(true),
  isHealthy: z.boolean().default(true),
  metadata: z.object({
    name: z.string().optional(),
    cost: z.number().optional(),
    priority: z.number().optional(),
  }).default({}),
  usage: z.object({
    requests: z.number().default(0),
    tokens: z.number().default(0),
    errors: z.number().default(0),
    lastUsed: z.date().optional(),
  }).default({
    requests: 0,
    tokens: 0,
    errors: 0,
  }),
  rateLimit: z.object({
    remaining: z.number().default(0),
    reset: z.date(),
    limit: z.number().default(0),
  }).default({
    remaining: 0,
    reset: new Date(),
    limit: 0,
  }),
  health: z.object({
    status: z.enum(['healthy', 'unhealthy', 'unknown']).default('unknown'),
    lastCheck: z.date(),
    errorRate: z.number().default(0),
    avgLatencyMs: z.number().default(0),
    consecutiveErrors: z.number().default(0),
  }).default({
    status: 'unknown',
    lastCheck: new Date(),
    errorRate: 0,
    avgLatencyMs: 0,
    consecutiveErrors: 0,
  }),
});

const ProviderConfigSchema = z.object({
  name: z.string(),
  baseUrl: z.string().url(),
  keys: z.array(KeySchema).default([]),
  models: z.array(z.string()).default([]),
  rateLimit: z.object({
    rpm: z.number().optional(),
    tpm: z.number().optional(),
    detectHeaders: z.boolean().default(true),
  }).default({}),
  retry: z.object({
    maxAttempts: z.number().default(3),
    backoffMs: z.number().default(1000),
    backoffMultiplier: z.number().default(2),
  }).default({}),
  health: z.object({
    checkIntervalMs: z.number().default(60000),
    timeoutMs: z.number().default(5000),
    endpoint: z.string().optional(),
  }).default({}),
});

const ConfigSchema = z.object({
  port: z.number().default(3000),
  host: z.string().default('0.0.0.0'),
  strategy: z.enum(['round-robin', 'least-used', 'failover', 'weighted', 'cost-optimized']).default('round-robin'),
  providers: z.record(z.string(), ProviderConfigSchema).default({}),
  dashboard: z.object({
    enabled: z.boolean().default(true),
    auth: z.object({
      enabled: z.boolean().default(false),
      username: z.string().default('admin'),
      password: z.string().default(''),
    }).optional(),
  }).default({}),
  logging: z.object({
    level: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    format: z.enum(['json', 'text']).default('text'),
  }).default({}),
  metrics: z.object({
    enabled: z.boolean().default(true),
    path: z.string().default('/metrics'),
    prometheus: z.boolean().default(true),
  }).default({}),
});

export class ConfigManager {
  private config: KeyMuxConfig;

  constructor(config: KeyMuxConfig) {
    this.config = config;
  }

  private static createKey(value: string, provider: string, index: number): Key {
    return {
      id: `${provider}-${index + 1}`,
      value,
      provider,
      isEnabled: true,
      isHealthy: true,
      metadata: {},
      usage: {
        requests: 0,
        tokens: 0,
        errors: 0,
      },
      rateLimit: {
        remaining: 0,
        reset: new Date(),
        limit: 0,
      },
      health: {
        status: 'unknown',
        lastCheck: new Date(),
        errorRate: 0,
        avgLatencyMs: 0,
        consecutiveErrors: 0,
      },
    };
  }

  static fromEnv(): ConfigManager {
    logger.debug('Loading configuration from environment variables');

    // Parse simple key lists from environment
    const keys = this.parseKeysFromEnv();
    const providers: Record<string, any> = {};

    // Create providers from key lists
    if (keys.openai?.length) {
      providers.openai = {
        name: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        keys: keys.openai.map((key, index) => ConfigManager.createKey(key, 'openai', index)),
        models: ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo'],
      };
    }

    if (keys.anthropic?.length) {
      providers.anthropic = {
        name: 'anthropic',
        baseUrl: 'https://api.anthropic.com',
        keys: keys.anthropic.map((key, index) => ConfigManager.createKey(key, 'anthropic', index)),
        models: ['claude-3-haiku-20240307', 'claude-3-sonnet-20240229', 'claude-3-opus-20240229'],
      };
    }

    if (keys.google?.length) {
      providers.google = {
        name: 'google',
        baseUrl: 'https://generativelanguage.googleapis.com/v1',
        keys: keys.google.map((key, index) => ConfigManager.createKey(key, 'google', index)),
        models: ['gemini-1.0-pro', 'gemini-1.5-pro', 'gemini-1.5-flash'],
      };
    }

    const rawConfig = {
      port: parseInt(process.env.PORT || '3000'),
      host: process.env.HOST || '0.0.0.0',
      strategy: process.env.STRATEGY || 'round-robin',
      providers,
      dashboard: {
        enabled: process.env.DASHBOARD_ENABLED !== 'false',
      },
      logging: {
        level: process.env.LOG_LEVEL || 'info',
        format: process.env.LOG_FORMAT || 'text',
      },
    };

    return new ConfigManager(ConfigSchema.parse(rawConfig) as KeyMuxConfig);
  }

  static fromFile(path: string): ConfigManager {
    logger.debug('Loading configuration from file', { path });

    try {
      const content = readFileSync(path, 'utf-8');
      const rawConfig = JSON.parse(content);
      return new ConfigManager(ConfigSchema.parse(rawConfig) as KeyMuxConfig);
    } catch (error) {
      logger.error('Failed to load configuration file', { path, error });
      throw new Error(`Configuration file error: ${error}`);
    }
  }

  static fromCLI(args: any): ConfigManager {
    logger.debug('Loading configuration from CLI arguments');

    const rawConfig = {
      port: args.port ? parseInt(args.port) : 3000,
      host: args.host || '0.0.0.0',
      strategy: args.strategy || 'round-robin',
      providers: {},
    };

    // Parse keys from CLI
    if (args.keys) {
      const keyList = args.keys.split(',').map((k: string) => k.trim());
      rawConfig.providers = {
        openai: {
          name: 'openai',
          baseUrl: 'https://api.openai.com/v1',
          keys: keyList.map((key: string, index: number) => ConfigManager.createKey(key, 'openai', index)),
          models: ['gpt-3.5-turbo', 'gpt-4'],
        },
      };
    }

    return new ConfigManager(ConfigSchema.parse(rawConfig) as KeyMuxConfig);
  }

  private static parseKeysFromEnv(): Record<string, string[]> {
    const keys: Record<string, string[]> = {};

    // Generic KEYS environment variable (assumes OpenAI)
    if (process.env.KEYS) {
      keys.openai = process.env.KEYS.split(',').map(k => k.trim());
    }

    // Provider-specific keys
    if (process.env.OPENAI_KEYS) {
      keys.openai = process.env.OPENAI_KEYS.split(',').map(k => k.trim());
    }

    if (process.env.ANTHROPIC_KEYS) {
      keys.anthropic = process.env.ANTHROPIC_KEYS.split(',').map(k => k.trim());
    }

    if (process.env.GOOGLE_KEYS) {
      keys.google = process.env.GOOGLE_KEYS.split(',').map(k => k.trim());
    }

    return keys;
  }

  merge(other: Partial<KeyMuxConfig>): ConfigManager {
    const merged = { ...this.config, ...other };
    return new ConfigManager(ConfigSchema.parse(merged) as KeyMuxConfig);
  }

  validate(): { valid: boolean; errors?: any[] } {
    try {
      ConfigSchema.parse(this.config);
      return { valid: true };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return { valid: false, errors: error.errors };
      }
      return { valid: false, errors: [error] };
    }
  }

  get(): KeyMuxConfig {
    return this.config;
  }

  getProvider(name: string) {
    return this.config.providers[name];
  }

  getAllKeys() {
    const allKeys = [];
    for (const provider of Object.values(this.config.providers)) {
      allKeys.push(...provider.keys);
    }
    return allKeys;
  }

  getStrategy(): RotationStrategy {
    return this.config.strategy as RotationStrategy;
  }
}