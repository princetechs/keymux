#!/usr/bin/env node

/**
 * KeyMux CLI interface
 */

import { program } from 'commander';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ConfigManager } from './config.js';
import { logger } from './utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Read package.json for version
const packagePath = join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'));

program
  .name('keymux')
  .description('Lightweight multi-key API proxy for LLMs')
  .version(packageJson.version);

program
  .command('start')
  .description('Start the KeyMux proxy server')
  .option('-p, --port <port>', 'server port', '3000')
  .option('-h, --host <host>', 'server host', '0.0.0.0')
  .option('-c, --config <path>', 'configuration file path')
  .option('-k, --keys <keys>', 'comma-separated list of API keys')
  .option('-s, --strategy <strategy>', 'rotation strategy (round-robin, least-used, failover)', 'round-robin')
  .option('--log-level <level>', 'log level (debug, info, warn, error)', 'info')
  .option('--log-format <format>', 'log format (json, text)', 'text')
  .option('--no-dashboard', 'disable web dashboard')
  .action(async (options) => {
    try {
      // Set log level/format from CLI
      if (options.logLevel) {
        process.env.LOG_LEVEL = options.logLevel;
      }
      if (options.logFormat) {
        process.env.LOG_FORMAT = options.logFormat;
      }

      logger.info('🚀 Starting KeyMux proxy server');

      let config: ConfigManager;

      if (options.config) {
        logger.info('📁 Loading configuration from file', { path: options.config });
        config = ConfigManager.fromFile(options.config);
      } else {
        logger.info('🔧 Loading configuration from environment/CLI');
        config = ConfigManager.fromCLI(options);
      }

      const keyMuxConfig = config.get();
      
      logger.info('✅ Configuration loaded', {
        providers: Object.keys(keyMuxConfig.providers),
        keys: config.getAllKeys().length,
        strategy: keyMuxConfig.strategy,
        port: keyMuxConfig.port,
        dashboard: keyMuxConfig.dashboard.enabled,
      });

      // TODO: Start the actual server
      logger.info('🎯 Server would start here...');
      
    } catch (error) {
      logger.error('❌ Failed to start server', { error });
      process.exit(1);
    }
  });

program
  .command('test')
  .description('Test all configured API keys')
  .option('-c, --config <path>', 'configuration file path')
  .option('-k, --keys <keys>', 'comma-separated list of API keys to test')
  .action(async (options) => {
    try {
      logger.info('🧪 Testing API keys...');

      let config: ConfigManager;
      if (options.config) {
        config = ConfigManager.fromFile(options.config);
      } else {
        config = ConfigManager.fromCLI(options);
      }

      const allKeys = config.getAllKeys();
      
      if (allKeys.length === 0) {
        logger.warn('⚠️ No keys found to test');
        return;
      }

      logger.info('🔑 Found keys to test', { count: allKeys.length });

      // TODO: Implement key testing
      for (const key of allKeys) {
        logger.info(`Testing ${key.provider} key ${key.id}...`);
        // Placeholder - actual validation would happen here
      }

      logger.info('✅ Key testing complete');

    } catch (error) {
      logger.error('❌ Failed to test keys', { error });
      process.exit(1);
    }
  });

program
  .command('config')
  .description('Show current configuration')
  .option('-c, --config <path>', 'configuration file path')
  .option('--validate', 'validate configuration')
  .action(async (options) => {
    try {
      let config: ConfigManager;
      if (options.config) {
        config = ConfigManager.fromFile(options.config);
      } else {
        config = ConfigManager.fromEnv();
      }

      const keyMuxConfig = config.get();

      if (options.validate) {
        const result = config.validate();
        if (result.valid) {
          logger.info('✅ Configuration is valid');
        } else {
          logger.error('❌ Configuration is invalid', { errors: result.errors });
          process.exit(1);
        }
      }

      // Sanitize keys for display
      const sanitizedConfig = { ...keyMuxConfig };
      for (const [providerName, provider] of Object.entries(sanitizedConfig.providers)) {
        sanitizedConfig.providers[providerName] = {
          ...provider,
          keys: provider.keys.map(key => ({
            ...key,
            value: `${key.value.substring(0, 8)}...${key.value.substring(key.value.length - 4)}`,
          })),
        };
      }

      console.log(JSON.stringify(sanitizedConfig, null, 2));

    } catch (error) {
      logger.error('❌ Failed to load configuration', { error });
      process.exit(1);
    }
  });

if (import.meta.url === `file://${process.argv[1]}`) {
  program.parse();
}