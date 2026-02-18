import { describe, it, expect, beforeEach } from 'vitest';
import { RoundRobinStrategy } from '../../src/strategies/round-robin.js';
import { LeastUsedStrategy } from '../../src/strategies/least-used.js';
import { FailoverStrategy } from '../../src/strategies/failover.js';
function createMockKey(id, overrides = {}) {
    return {
        id,
        value: `sk-${id}`,
        provider: 'openai',
        isEnabled: true,
        isHealthy: true,
        metadata: {},
        usage: {
            requests: 0,
            tokens: 0,
            errors: 0,
        },
        rateLimit: {
            remaining: 1000,
            reset: new Date(Date.now() + 60000),
            limit: 1000,
        },
        health: {
            status: 'healthy',
            lastCheck: new Date(),
            errorRate: 0,
            avgLatencyMs: 0,
            consecutiveErrors: 0,
        },
        ...overrides,
    };
}
function createMockRequestContext() {
    return {
        id: 'req-test',
        clientIp: '127.0.0.1',
        userAgent: 'test-agent',
        timestamp: new Date(),
        model: 'gpt-3.5-turbo',
        provider: 'openai',
        selectedKey: createMockKey('test'),
        strategy: 'test',
        retryCount: 0,
    };
}
describe('RoundRobinStrategy', () => {
    let strategy;
    let keys;
    let context;
    beforeEach(() => {
        strategy = new RoundRobinStrategy();
        keys = [
            createMockKey('1'),
            createMockKey('2'),
            createMockKey('3'),
        ];
        context = createMockRequestContext();
    });
    it('should rotate through keys in order', () => {
        const selected1 = strategy.selectKey(keys, context);
        const selected2 = strategy.selectKey(keys, context);
        const selected3 = strategy.selectKey(keys, context);
        const selected4 = strategy.selectKey(keys, context);
        expect(selected1.id).toBe('1');
        expect(selected2.id).toBe('2');
        expect(selected3.id).toBe('3');
        expect(selected4.id).toBe('1');
    });
    it('should skip unhealthy keys', () => {
        keys[1].isHealthy = false;
        const selected1 = strategy.selectKey(keys, context);
        const selected2 = strategy.selectKey(keys, context);
        const selected3 = strategy.selectKey(keys, context);
        expect(selected1.id).toBe('1');
        expect(selected2.id).toBe('3');
        expect(selected3.id).toBe('1');
    });
    it('should throw error when no healthy keys available', () => {
        keys.forEach(key => key.isHealthy = false);
        expect(() => strategy.selectKey(keys, context)).toThrow('No healthy keys available');
    });
    it('should reset index correctly', () => {
        strategy.selectKey(keys, context);
        strategy.selectKey(keys, context);
        strategy.reset();
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('1');
    });
});
describe('LeastUsedStrategy', () => {
    let strategy;
    let keys;
    let context;
    beforeEach(() => {
        strategy = new LeastUsedStrategy();
        keys = [
            createMockKey('1', { usage: { requests: 10, tokens: 0, errors: 0 } }),
            createMockKey('2', { usage: { requests: 5, tokens: 0, errors: 0 } }),
            createMockKey('3', { usage: { requests: 8, tokens: 0, errors: 0 } }),
        ];
        context = createMockRequestContext();
    });
    it('should select key with lowest usage count', () => {
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('2');
    });
    it('should break ties using rate limit remaining', () => {
        keys[0].usage.requests = 5;
        keys[0].rateLimit.remaining = 800;
        keys[1].rateLimit.remaining = 900;
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('2');
    });
    it('should skip unhealthy keys', () => {
        keys[1].isHealthy = false;
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('3');
    });
});
describe('FailoverStrategy', () => {
    let strategy;
    let keys;
    let context;
    beforeEach(() => {
        strategy = new FailoverStrategy();
        keys = [
            createMockKey('primary', { metadata: { priority: 10 } }),
            createMockKey('secondary', { metadata: { priority: 5 } }),
            createMockKey('tertiary', { metadata: { priority: 1 } }),
        ];
        context = createMockRequestContext();
    });
    it('should select highest priority healthy key', () => {
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('primary');
    });
    it('should failover to next priority when primary unhealthy', () => {
        keys[0].isHealthy = false;
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('secondary');
    });
    it('should use unhealthy key as last resort', () => {
        keys.forEach(key => key.isHealthy = false);
        const selected = strategy.selectKey(keys, context);
        expect(selected.id).toBe('primary');
    });
    it('should mark key unhealthy after 2 consecutive errors', () => {
        const key = keys[0];
        const error = new Error('Test error');
        strategy.onError(key, error, context);
        expect(key.isHealthy).toBe(true);
        expect(key.health.consecutiveErrors).toBe(1);
        strategy.onError(key, error, context);
        expect(key.isHealthy).toBe(false);
        expect(key.health.consecutiveErrors).toBe(2);
    });
});
describe('Base Strategy Behavior', () => {
    let strategy;
    let key;
    let context;
    beforeEach(() => {
        strategy = new RoundRobinStrategy();
        key = createMockKey('test');
        context = createMockRequestContext();
        context.duration = 100;
    });
    it('should update usage stats on success', () => {
        const initialRequests = key.usage.requests;
        strategy.onSuccess(key, context);
        expect(key.usage.requests).toBe(initialRequests + 1);
        expect(key.usage.lastUsed).toBeInstanceOf(Date);
        expect(key.health.avgLatencyMs).toBe(100);
        expect(key.health.consecutiveErrors).toBe(0);
        expect(key.isHealthy).toBe(true);
    });
    it('should update error stats on error', () => {
        const error = new Error('Test error');
        const initialErrors = key.usage.errors;
        strategy.onError(key, error, context);
        expect(key.usage.errors).toBe(initialErrors + 1);
        expect(key.health.consecutiveErrors).toBe(1);
        expect(key.health.errorRate).toBeGreaterThan(0);
    });
    it('should mark key unhealthy after 3 consecutive errors', () => {
        const error = new Error('Test error');
        strategy.onError(key, error, context);
        strategy.onError(key, error, context);
        expect(key.isHealthy).toBe(true);
        strategy.onError(key, error, context);
        expect(key.isHealthy).toBe(false);
        expect(key.health.status).toBe('unhealthy');
    });
    it('should recover key health on successful request', () => {
        key.isHealthy = false;
        key.health.status = 'unhealthy';
        key.health.consecutiveErrors = 5;
        strategy.onSuccess(key, context);
        expect(key.isHealthy).toBe(true);
        expect(key.health.status).toBe('healthy');
        expect(key.health.consecutiveErrors).toBe(0);
    });
});
//# sourceMappingURL=strategies.test.js.map