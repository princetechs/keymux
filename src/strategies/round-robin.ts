/**
 * Round Robin rotation strategy
 */

import { BaseRotationStrategy } from './base.js';
import type { Key, RequestContext } from '../types.js';

export class RoundRobinStrategy extends BaseRotationStrategy {
  private currentIndex = 0;

  constructor() {
    super('round-robin');
  }

  selectKey(keys: Key[], _context: RequestContext): Key {
    const healthyKeys = this.getHealthyKeys(keys);
    
    if (healthyKeys.length === 0) {
      throw new Error('No healthy keys available for round-robin selection');
    }

    // Get next key in rotation
    const key = healthyKeys[this.currentIndex % healthyKeys.length];
    
    // Advance index
    this.currentIndex = (this.currentIndex + 1) % healthyKeys.length;
    
    return key;
  }

  reset(): void {
    this.currentIndex = 0;
  }
}