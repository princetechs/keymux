#!/usr/bin/env node

/**
 * KeyMux - Lightweight multi-key API proxy for LLMs
 * Main entry point
 */

import { ConfigManager } from './config.js';
import { KeyMuxServer } from './server.js';
import { logger } from './utils/logger.js';

async function main(): Promise<void> {
  try {
    logger.info('🔧 KeyMux starting up...');

    // Load configuration
    const config = ConfigManager.fromEnv();
    const keyMuxConfig = config.get();

    logger.info('🔑 Configuration loaded', {
      providers: Object.keys(keyMuxConfig.providers),
      totalKeys: config.getAllKeys().length,
      strategy: keyMuxConfig.strategy,
      port: keyMuxConfig.port,
    });

    // Initialize and start server
    const server = new KeyMuxServer(keyMuxConfig);
    await server.start();

    logger.info('🚀 KeyMux ready!', { 
      port: keyMuxConfig.port,
      host: keyMuxConfig.host,
      dashboard: keyMuxConfig.dashboard.enabled ? `http://${keyMuxConfig.host}:${keyMuxConfig.port}/dashboard` : 'disabled'
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      logger.info('🛑 Received SIGTERM, shutting down gracefully');
      process.exit(0);
    });

    process.on('SIGINT', () => {
      logger.info('🛑 Received SIGINT, shutting down gracefully');
      process.exit(0);
    });

  } catch (error) {
    logger.error('💥 Failed to start KeyMux', { error: error });
    process.exit(1);
  }
}

// Only run if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    logger.error('💥 Unhandled error in main', { error });
    process.exit(1);
  });
}