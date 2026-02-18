/**
 * KeyMux HTTP server implementation
 */

import { Hono } from 'hono';
import { logger } from './utils/logger.js';
import type { KeyMuxConfig } from './types.js';

export class KeyMuxServer {
  private app: Hono;
  private config: KeyMuxConfig;
  private server?: any; // Node.js server instance

  constructor(config: KeyMuxConfig) {
    this.app = new Hono();
    this.config = config;
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    // Request logging middleware
    this.app.use('*', async (c, next) => {
      const start = Date.now();
      await next();
      const duration = Date.now() - start;
      
      logger.info('📡 Request processed', {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        duration: `${duration}ms`,
        userAgent: c.req.header('User-Agent'),
        ip: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown',
      });
    });

    // CORS middleware
    this.app.use('*', async (c, next) => {
      c.res.headers.set('Access-Control-Allow-Origin', '*');
      c.res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      c.res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      
      if (c.req.method === 'OPTIONS') {
        return new Response('', { status: 204 });
      }
      
      return await next();
    });

    // Error handling middleware
    this.app.onError((err, c) => {
      logger.error('🚨 Request error', { 
        error: err.message,
        path: c.req.path,
        method: c.req.method 
      });
      
      return c.json({ 
        error: { 
          type: 'internal_error',
          message: 'Internal server error'
        } 
      }, 500);
    });
  }

  private setupRoutes(): void {
    // Health check endpoint
    this.app.get('/health', (c) => {
      return c.json({
        status: 'ok',
        version: '0.1.0',
        timestamp: new Date().toISOString(),
        providers: Object.keys(this.config.providers),
        totalKeys: Object.values(this.config.providers)
          .reduce((total, provider) => total + provider.keys.length, 0),
      });
    });

    // OpenAI-compatible endpoints
    this.app.post('/v1/chat/completions', async (c) => {
      try {
        const body = await c.req.json();
        logger.debug('Chat completion request', { model: body.model });
        
        // TODO: Implement actual routing logic
        return c.json({
          error: {
            type: 'not_implemented',
            message: 'Chat completions not yet implemented'
          }
        }, 501);
      } catch (error) {
        logger.error('Chat completion error', { error });
        return c.json({
          error: {
            type: 'invalid_request',
            message: 'Invalid JSON in request body'
          }
        }, 400);
      }
    });

    this.app.post('/v1/completions', async (c) => {
      try {
        const body = await c.req.json();
        logger.debug('Completion request', { model: body.model });
        
        // TODO: Implement actual routing logic
        return c.json({
          error: {
            type: 'not_implemented',
            message: 'Completions not yet implemented'
          }
        }, 501);
      } catch (error) {
        logger.error('Completion error', { error });
        return c.json({
          error: {
            type: 'invalid_request',
            message: 'Invalid JSON in request body'
          }
        }, 400);
      }
    });

    this.app.post('/v1/embeddings', async (c) => {
      try {
        const body = await c.req.json();
        logger.debug('Embeddings request', { model: body.model });
        
        // TODO: Implement actual routing logic
        return c.json({
          error: {
            type: 'not_implemented',
            message: 'Embeddings not yet implemented'
          }
        }, 501);
      } catch (error) {
        logger.error('Embeddings error', { error });
        return c.json({
          error: {
            type: 'invalid_request',
            message: 'Invalid JSON in request body'
          }
        }, 400);
      }
    });

    this.app.get('/v1/models', async (c) => {
      const allModels = Object.values(this.config.providers)
        .flatMap(provider => provider.models)
        .filter((model, index, arr) => arr.indexOf(model) === index); // Remove duplicates

      return c.json({
        object: 'list',
        data: allModels.map(model => ({
          id: model,
          object: 'model',
          created: Math.floor(Date.now() / 1000),
          owned_by: 'keymux',
        })),
      });
    });

    // KeyMux management endpoints
    this.app.get('/keys', async (c) => {
      const keys = Object.values(this.config.providers)
        .flatMap(provider => provider.keys)
        .map(key => ({
          id: key.id,
          provider: key.provider,
          isEnabled: key.isEnabled,
          isHealthy: key.isHealthy,
          usage: key.usage,
          health: key.health,
          // Don't expose the actual key value
        }));

      return c.json({ keys });
    });

    this.app.get('/metrics', async (c) => {
      // TODO: Implement Prometheus metrics
      return c.text('# KeyMux metrics not yet implemented\n');
    });

    // Dashboard
    if (this.config.dashboard.enabled) {
      this.app.get('/dashboard', async (c) => {
        // TODO: Implement simple HTML dashboard
        return c.html(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>KeyMux Dashboard</title>
            <meta charset="utf-8">
            <style>
              body { font-family: system-ui, sans-serif; margin: 40px; }
              .status { padding: 10px; margin: 10px 0; border-radius: 5px; }
              .healthy { background: #d4edda; color: #155724; }
              .unhealthy { background: #f8d7da; color: #721c24; }
            </style>
          </head>
          <body>
            <h1>🔑 KeyMux Dashboard</h1>
            <p>Strategy: ${this.config.strategy}</p>
            <p>Providers: ${Object.keys(this.config.providers).join(', ')}</p>
            <h2>Status</h2>
            <div class="status healthy">
              Dashboard under construction 🚧
            </div>
          </body>
          </html>
        `);
      });
    }

    // Catch-all for unsupported routes
    this.app.all('*', (c) => {
      return c.json({
        error: {
          type: 'not_found',
          message: `Route ${c.req.method} ${c.req.path} not found`
        }
      }, 404);
    });
  }

  async start(): Promise<void> {
    const { port, host } = this.config;
    
    try {
      // Import serve function for Node.js
      const { serve } = await import('@hono/node-server');
      
      // Start the server
      serve({
        fetch: this.app.fetch,
        port: Number(port),
        hostname: host === '0.0.0.0' ? undefined : host, // Let Node.js handle 0.0.0.0
      });

      logger.info('🚀 KeyMux server started', { 
        host, 
        port,
        dashboard: this.config.dashboard.enabled ? `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/dashboard` : 'disabled',
        health: `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/health`,
      });
    } catch (error) {
      logger.error('Failed to start server', { error });
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (this.server) {
      logger.info('🛑 Shutting down KeyMux server');
      // Hono server doesn't have a direct close method
      // In a real implementation, we'd handle this properly
    }
  }
}