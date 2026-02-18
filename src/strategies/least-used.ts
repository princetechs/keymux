/**
 * Least Used rotation strategy
 */

import { BaseRotationStrategy } from './base.js';
import type { Key, RequestContext } from '../types.js';

export class LeastUsedStrategy extends BaseRotationStrategy {
  constructor() {
    super('least-used');
  }

  selectKey(keys: Key[], _context: RequestContext): Key {
    const healthyKeys = this.getHealthyKeys(keys);
    
    if (healthyKeys.length === 0) {
      throw new Error('No healthy keys available for least-used selection');
    }

    // Find the key with the lowest usage count
    // If there are ties, prefer the one with the most rate limit remaining
    let leastUsedKey = healthyKeys[0];
    
    for (const key of healthyKeys.slice(1)) {
      if (key.usage.requests < leastUsedKey.usage.requests) {
        leastUsedKey = key;
      } else if (key.usage.requests === leastUsedKey.usage.requests) {
        // Tie-breaker: prefer key with more rate limit remaining
        if (key.rateLimit.remaining > leastUsedKey.rateLimit.remaining) {
          leastUsedKey = key;
        }
      }
    }
    
    return leastUsedKey;
  }
}