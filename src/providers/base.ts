/**
 * Base provider interface and abstract class for LLM providers
 */

import type { 
  LLMRequest, 
  LLMResponse, 
  RateLimitInfo, 
  ProviderConfig 
} from '../types.js';

export interface Provider {
  name: string;
  config: ProviderConfig;

  /**
   * Validate if an API key is valid
   */
  validateKey(key: string): Promise<boolean>;

  /**
   * Make a request to the provider using the specified key
   */
  makeRequest(key: string, request: LLMRequest): Promise<LLMResponse>;

  /**
   * Transform incoming request to provider-specific format
   */
  transformRequest(request: LLMRequest): any;

  /**
   * Transform provider response to standard format
   */
  transformResponse(response: any): LLMResponse;

  /**
   * Parse rate limit information from response headers
   */
  parseRateLimit(headers: Headers): RateLimitInfo | null;

  /**
   * Get list of supported models
   */
  getModels(): string[];

  /**
   * Check if this provider supports a specific model
   */
  supportsModel(model: string): boolean;
}

export abstract class BaseProvider implements Provider {
  public readonly name: string;
  public readonly config: ProviderConfig;

  constructor(name: string, config: ProviderConfig) {
    this.name = name;
    this.config = config;
  }

  abstract validateKey(key: string): Promise<boolean>;
  abstract makeRequest(key: string, request: LLMRequest): Promise<LLMResponse>;
  abstract transformRequest(request: LLMRequest): any;
  abstract transformResponse(response: any): LLMResponse;
  abstract parseRateLimit(headers: Headers): RateLimitInfo | null;

  getModels(): string[] {
    return this.config.models;
  }

  supportsModel(model: string): boolean {
    return this.config.models.includes(model);
  }

  /**
   * Common request helper with retry logic and error handling
   */
  protected async makeHttpRequest(
    url: string,
    options: RequestInit
  ): Promise<Response> {
    const { maxAttempts, backoffMs, backoffMultiplier } = this.config.retry;
    
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await fetch(url, {
          ...options,
          signal: AbortSignal.timeout(this.config.health.timeoutMs),
        });

        // Don't retry on client errors (4xx) except rate limits
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          return response;
        }

        // Return successful responses and server errors on last attempt
        if (response.ok || attempt === maxAttempts) {
          return response;
        }

        lastError = new Error(`HTTP ${response.status}: ${response.statusText}`);
        
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        
        if (attempt === maxAttempts) {
          break;
        }
      }

      // Wait before retrying
      const delay = backoffMs * Math.pow(backoffMultiplier, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }

    throw lastError!;
  }

  /**
   * Generate standard headers for requests
   */
  protected getHeaders(additionalHeaders: Record<string, string> = {}): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'User-Agent': 'KeyMux/0.1.0',
      ...additionalHeaders,
    };
  }

  /**
   * Parse standard error response
   */
  protected parseError(response: any): Error {
    if (response.error) {
      return new Error(response.error.message || 'Provider error');
    }
    return new Error('Unknown provider error');
  }

  /**
   * Generate request ID for tracking
   */
  protected generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}