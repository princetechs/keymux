import { describe, it, expect, beforeEach } from 'vitest';
import { ConfigManager } from '../../src/config.js';
describe('ConfigManager', () => {
    beforeEach(() => {
        delete process.env.KEYS;
        delete process.env.OPENAI_KEYS;
        delete process.env.PORT;
        delete process.env.STRATEGY;
    });
    describe('fromEnv', () => {
        it('should create config from KEYS environment variable', () => {
            process.env.KEYS = 'sk-test1,sk-test2,sk-test3';
            process.env.PORT = '3001';
            process.env.STRATEGY = 'least-used';
            const configManager = ConfigManager.fromEnv();
            const config = configManager.get();
            expect(config.port).toBe(3001);
            expect(config.strategy).toBe('least-used');
            expect(config.providers.openai).toBeDefined();
            expect(config.providers.openai.keys).toHaveLength(3);
            expect(config.providers.openai.keys[0].value).toBe('sk-test1');
            expect(config.providers.openai.keys[0].provider).toBe('openai');
            expect(config.providers.openai.keys[0].isEnabled).toBe(true);
            expect(config.providers.openai.keys[0].isHealthy).toBe(true);
        });
        it('should create config from provider-specific keys', () => {
            process.env.OPENAI_KEYS = 'sk-openai1,sk-openai2';
            process.env.ANTHROPIC_KEYS = 'sk-ant1';
            const configManager = ConfigManager.fromEnv();
            const config = configManager.get();
            expect(config.providers.openai).toBeDefined();
            expect(config.providers.openai.keys).toHaveLength(2);
            expect(config.providers.anthropic).toBeDefined();
            expect(config.providers.anthropic.keys).toHaveLength(1);
        });
        it('should use default values when no environment variables set', () => {
            const configManager = ConfigManager.fromEnv();
            const config = configManager.get();
            expect(config.port).toBe(3000);
            expect(config.strategy).toBe('round-robin');
            expect(config.host).toBe('0.0.0.0');
            expect(config.dashboard.enabled).toBe(true);
        });
    });
    describe('getAllKeys', () => {
        it('should return all keys from all providers', () => {
            process.env.OPENAI_KEYS = 'sk-1,sk-2';
            process.env.ANTHROPIC_KEYS = 'sk-3';
            const configManager = ConfigManager.fromEnv();
            const allKeys = configManager.getAllKeys();
            expect(allKeys).toHaveLength(3);
            expect(allKeys.map(k => k.provider)).toEqual(['openai', 'openai', 'anthropic']);
        });
    });
    describe('validate', () => {
        it('should validate correct configuration', () => {
            process.env.KEYS = 'sk-test';
            const configManager = ConfigManager.fromEnv();
            const result = configManager.validate();
            expect(result.valid).toBe(true);
            expect(result.errors).toBeUndefined();
        });
    });
    describe('fromCLI', () => {
        it('should create config from CLI arguments', () => {
            const args = {
                keys: 'sk-cli1,sk-cli2',
                port: '4000',
                strategy: 'failover',
            };
            const configManager = ConfigManager.fromCLI(args);
            const config = configManager.get();
            expect(config.port).toBe(4000);
            expect(config.strategy).toBe('failover');
            expect(config.providers.openai.keys).toHaveLength(2);
        });
    });
});
//# sourceMappingURL=config.test.js.map