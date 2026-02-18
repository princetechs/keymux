/**
 * Failover rotation strategy - uses primary key until it fails, then falls back
 */

import { BaseRotationStrategy } from './base.js';
import type { Key, RequestContext } from '../types.js';
import { logger } from '../utils/logger.js';

export class FailoverStrategy extends BaseRotationStrategy {
  constructor() {
    super('failover');
  }

  selectKey(keys: Key[], _context: RequestContext): Key {
    const enabledKeys = keys.filter(key => key.isEnabled);
    
    if (enabledKeys.length === 0) {
      throw new Error('No enabled keys available for failover selection');
    }

    // Sort keys by priority (if set) and health status
    const sortedKeys = enabledKeys.sort((a, b) => {
      // Primary sort: by priority (higher priority first)
      const priorityA = a.metadata.priority || 0;
      const priorityB = b.metadata.priority || 0;
      if (priorityA !== priorityB) {
        return priorityB - priorityA;
      }

      // Secondary sort: healthy keys first
      if (a.isHealthy && !b.isHealthy) return -1;
      if (!a.isHealthy && b.isHealthy) return 1;

      // Tertiary sort: by error rate (lower is better)
      return a.health.errorRate - b.health.errorRate;
    });

    // Try to use the first healthy key
    for (const key of sortedKeys) {
      if (key.isHealthy) {
        return key;
      }
    }

    // If no healthy keys, use the first available key
    const fallbackKey = sortedKeys[0];
    logger.warn('🔄 Using unhealthy key as fallback', { 
      keyId: fallbackKey.id, 
      provider: fallbackKey.provider 
    });
    
    return fallbackKey;
  }

  onError(key: Key, error: Error, context: RequestContext): void {
    super.onError(key, error, context);

    // In failover strategy, we're more aggressive about marking keys as unhealthy
    if (key.health.consecutiveErrors >= 2) {
      key.health.status = 'unhealthy';
      key.isHealthy = false;
      logger.warn('🔴 Primary key failed, falling back', { 
        keyId: key.id, 
        provider: key.provider,
        error: error.message 
      });
    }
  }
}