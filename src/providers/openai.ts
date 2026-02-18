/**
 * OpenAI Provider implementation
 */

import { BaseProvider } from './base.js';
import type { LLMRequest, LLMResponse, RateLimitInfo, ProviderConfig } from '../types.js';
import { logger } from '../utils/logger.js';

export class OpenAIProvider extends BaseProvider {
  constructor(config: ProviderConfig) {
    super('openai', {
      ...config,
      baseUrl: config.baseUrl || 'https://api.openai.com/v1',
      models: config.models.length ? config.models : [
        'gpt-3.5-turbo',
        'gpt-4',
        'gpt-4-turbo',
        'gpt-4o',
        'text-embedding-ada-002',
        'text-embedding-3-small',
        'text-embedding-3-large'
      ],
    });
  }

  async validateKey(key: string): Promise<boolean> {
    try {
      const response = await this.makeHttpRequest(
        `${this.config.baseUrl}/models`,
        {
          method: 'GET',
          headers: this.getHeaders({
            'Authorization': `Bearer ${key}`,
          }),
        }
      );

      return response.ok;
    } catch (error) {
      logger.debug('OpenAI key validation failed', { error: error });
      return false;
    }
  }

  async makeRequest(key: string, request: LLMRequest): Promise<LLMResponse> {
    const transformedRequest = this.transformRequest(request);
    
    // Determine endpoint based on request type
    let endpoint = '/chat/completions';
    if (request.prompt && !request.messages) {
      endpoint = '/completions';
    } else if (request.model?.includes('embedding')) {
      endpoint = '/embeddings';
    }

    const response = await this.makeHttpRequest(
      `${this.config.baseUrl}${endpoint}`,
      {
        method: 'POST',
        headers: this.getHeaders({
          'Authorization': `Bearer ${key}`,
        }),
        body: JSON.stringify(transformedRequest),
      }
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`OpenAI API error ${response.status}: ${errorBody}`);
    }

    const responseData = await response.json();
    return this.transformResponse(responseData);
  }

  transformRequest(request: LLMRequest): any {
    // OpenAI requests are already in the correct format
    // Just ensure we have the required fields
    const transformed: any = {
      model: request.model,
      max_tokens: request.max_tokens,
      temperature: request.temperature,
      stream: request.stream || false,
    };

    // Chat completions format
    if (request.messages) {
      transformed.messages = request.messages;
    }

    // Completions format
    if (request.prompt) {
      transformed.prompt = request.prompt;
    }

    // Embeddings format
    if (request.input) {
      transformed.input = request.input;
    }

    return transformed;
  }

  transformResponse(response: any): LLMResponse {
    // OpenAI responses are already in the standard format
    return {
      id: response.id || this.generateRequestId(),
      object: response.object || 'chat.completion',
      created: response.created || Math.floor(Date.now() / 1000),
      model: response.model,
      choices: response.choices || [],
      usage: response.usage || undefined,
    };
  }

  parseRateLimit(headers: Headers): RateLimitInfo | null {
    try {
      const remaining = headers.get('x-ratelimit-remaining-requests');
      const resetTime = headers.get('x-ratelimit-reset-requests');
      const limit = headers.get('x-ratelimit-limit-requests');

      if (!remaining || !resetTime || !limit) {
        return null;
      }

      return {
        remaining: parseInt(remaining),
        reset: new Date(parseInt(resetTime) * 1000),
        limit: parseInt(limit),
      };
    } catch (error) {
      logger.debug('Failed to parse OpenAI rate limit headers', { error });
      return null;
    }
  }

  /**
   * Check if a model name belongs to OpenAI
   */
  static isOpenAIModel(model: string): boolean {
    const openaiPrefixes = ['gpt-', 'text-embedding-', 'davinci-', 'curie-', 'babbage-', 'ada-'];
    return openaiPrefixes.some(prefix => model.toLowerCase().startsWith(prefix));
  }

  /**
   * Map common model aliases to actual OpenAI model names
   */
  static normalizeModelName(model: string): string {
    const modelMap: Record<string, string> = {
      'gpt-3.5': 'gpt-3.5-turbo',
      'gpt-4': 'gpt-4-turbo',
      'embedding': 'text-embedding-3-small',
      'ada': 'text-embedding-ada-002',
    };

    return modelMap[model.toLowerCase()] || model;
  }
}