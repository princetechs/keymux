/**
 * Base rotation strategy interface and implementations
 */

import type { Key, RequestContext } from '../types.js';
import { logger } from '../utils/logger.js';

export interface RotationStrategy {
  readonly name: string;
  
  /**
   * Select the next key to use for a request
   */
  selectKey(keys: Key[], context: RequestContext): Key;

  /**
   * Handle successful request completion
   */
  onSuccess(key: Key, context: RequestContext): void;

  /**
   * Handle request error
   */
  onError(key: Key, error: Error, context: RequestContext): void;

  /**
   * Reset strategy state if needed
   */
  reset?(): void;
}

export abstract class BaseRotationStrategy implements RotationStrategy {
  public readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  abstract selectKey(keys: Key[], context: RequestContext): Key;

  onSuccess(key: Key, context: RequestContext): void {
    // Update key usage stats
    key.usage.requests++;
    key.usage.lastUsed = new Date();
    
    if (context.duration) {
      // Update average latency
      const currentAvg = key.health.avgLatencyMs;
      key.health.avgLatencyMs = currentAvg === 0 
        ? context.duration 
        : (currentAvg + context.duration) / 2;
    }

    // Reset consecutive errors on success
    key.health.consecutiveErrors = 0;
    
    if (key.health.status !== 'healthy') {
      key.health.status = 'healthy';
      key.isHealthy = true;
      logger.info('🟢 Key recovered', { keyId: key.id, provider: key.provider });
    }
  }

  onError(key: Key, error: Error, _context: RequestContext): void {
    key.usage.errors++;
    key.health.consecutiveErrors++;
    
    // Calculate error rate
    const totalRequests = key.usage.requests + key.usage.errors;
    key.health.errorRate = totalRequests > 0 ? key.usage.errors / totalRequests : 0;

    // Mark as unhealthy if too many consecutive errors
    if (key.health.consecutiveErrors >= 3) {
      key.health.status = 'unhealthy';
      key.isHealthy = false;
      logger.warn('🔴 Key marked unhealthy', { 
        keyId: key.id, 
        provider: key.provider,
        consecutiveErrors: key.health.consecutiveErrors,
        error: error.message 
      });
    }
  }

  /**
   * Filter keys to only healthy, enabled ones
   */
  protected getHealthyKeys(keys: Key[]): Key[] {
    return keys.filter(key => key.isEnabled && key.isHealthy);
  }

  /**
   * Get the least recently used key
   */
  protected getLeastRecentlyUsedKey(keys: Key[]): Key {
    return keys.reduce((oldest, key) => {
      if (!oldest.usage.lastUsed && key.usage.lastUsed) return oldest;
      if (oldest.usage.lastUsed && !key.usage.lastUsed) return key;
      if (!oldest.usage.lastUsed && !key.usage.lastUsed) return oldest;
      
      return (key.usage.lastUsed! < oldest.usage.lastUsed!) ? key : oldest;
    });
  }

  /**
   * Get the key with the lowest usage count
   */
  protected getLeastUsedKey(keys: Key[]): Key {
    return keys.reduce((min, key) => 
      key.usage.requests < min.usage.requests ? key : min
    );
  }

  /**
   * Get the key with the most rate limit remaining
   */
  protected getKeyWithMostRateLimit(keys: Key[]): Key {
    return keys.reduce((best, key) => 
      key.rateLimit.remaining > best.rateLimit.remaining ? key : best
    );
  }
}