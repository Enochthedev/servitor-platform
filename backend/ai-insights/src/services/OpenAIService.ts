import OpenAI from 'openai';
import { AIServiceConfig, AIServiceResponse } from '../types/analysis';
import { logger } from '../utils/logger';

export class OpenAIService {
    private client: OpenAI;
    private config: AIServiceConfig;

    constructor(config: AIServiceConfig) {
        this.config = config;
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
            timeout: config.timeout || 30000,
        });
    }

    async generateCompletion(
        prompt: string,
        systemMessage?: string,
        options?: {
            temperature?: number;
            maxTokens?: number;
            model?: string;
        }
    ): Promise<AIServiceResponse> {
        const startTime = Date.now();
        let retryCount = 0;
        const maxRetries = this.config.retryAttempts || 3;

        while (retryCount <= maxRetries) {
            try {
                const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];

                if (systemMessage) {
                    messages.push({
                        role: 'system',
                        content: systemMessage
                    });
                }

                messages.push({
                    role: 'user',
                    content: prompt
                });

                const response = await this.client.chat.completions.create({
                    model: options?.model || this.config.model,
                    messages,
                    temperature: options?.temperature ?? this.config.temperature,
                    max_tokens: options?.maxTokens || this.config.maxTokens,
                    response_format: { type: 'json_object' }
                });

                const processingTime = Date.now() - startTime;
                const tokensUsed = response.usage?.total_tokens || 0;

                logger.info('OpenAI completion generated', {
                    model: response.model,
                    tokensUsed,
                    processingTime,
                    retryCount
                });

                return {
                    success: true,
                    data: {
                        content: response.choices[0]?.message?.content,
                        finishReason: response.choices[0]?.finish_reason,
                        usage: response.usage
                    },
                    metadata: {
                        tokensUsed,
                        processingTimeMs: processingTime,
                        modelUsed: response.model,
                        retryCount
                    }
                };

            } catch (error: any) {
                retryCount++;
                const processingTime = Date.now() - startTime;

                logger.error('OpenAI API error', {
                    error: error.message,
                    retryCount,
                    maxRetries,
                    processingTime
                });

                // Check if we should retry
                if (retryCount <= maxRetries && this.shouldRetry(error)) {
                    const delay = Math.pow(2, retryCount) * 1000; // Exponential backoff
                    await this.sleep(delay);
                    continue;
                }

                // If we've exhausted retries or shouldn't retry, return error
                return {
                    success: false,
                    error: {
                        code: error.code || 'OPENAI_ERROR',
                        message: error.message || 'Unknown OpenAI error',
                        details: {
                            type: error.type,
                            status: error.status,
                            retryCount
                        }
                    },
                    metadata: {
                        tokensUsed: 0,
                        processingTimeMs: processingTime,
                        modelUsed: this.config.model,
                        retryCount
                    }
                };
            }
        }

        // This should never be reached, but TypeScript requires it
        return {
            success: false,
            error: {
                code: 'MAX_RETRIES_EXCEEDED',
                message: 'Maximum retry attempts exceeded'
            },
            metadata: {
                tokensUsed: 0,
                processingTimeMs: Date.now() - startTime,
                modelUsed: this.config.model,
                retryCount
            }
        };
    }

    async generateStructuredAnalysis<T>(
        prompt: string,
        systemMessage: string,
        schema: any,
        options?: {
            temperature?: number;
            maxTokens?: number;
        }
    ): Promise<AIServiceResponse & { data?: T }> {
        const enhancedSystemMessage = `${systemMessage}

You must respond with valid JSON that matches this schema:
${JSON.stringify(schema, null, 2)}

Ensure your response is properly formatted JSON and includes all required fields.`;

        const response = await this.generateCompletion(
            prompt,
            enhancedSystemMessage,
            options
        );

        if (!response.success || !response.data?.content) {
            return response;
        }

        try {
            const parsedData = JSON.parse(response.data.content);

            // Basic validation against schema (you could use a library like Joi here)
            if (!this.validateAgainstSchema(parsedData, schema)) {
                return {
                    success: false,
                    error: {
                        code: 'INVALID_RESPONSE_FORMAT',
                        message: 'AI response does not match expected schema',
                        details: { receivedData: parsedData, expectedSchema: schema }
                    },
                    metadata: response.metadata
                };
            }

            return {
                ...response,
                data: parsedData as T
            };

        } catch (parseError: any) {
            logger.error('Failed to parse OpenAI JSON response', {
                error: parseError.message,
                rawContent: response.data.content
            });

            return {
                success: false,
                error: {
                    code: 'JSON_PARSE_ERROR',
                    message: 'Failed to parse AI response as JSON',
                    details: { parseError: parseError.message, rawContent: response.data.content }
                },
                metadata: response.metadata
            };
        }
    }

    async testConnection(): Promise<boolean> {
        try {
            const response = await this.client.chat.completions.create({
                model: 'gpt-3.5-turbo',
                messages: [{ role: 'user', content: 'Hello' }],
                max_tokens: 5
            });

            return response.choices.length > 0;
        } catch (error) {
            logger.error('OpenAI connection test failed', { error });
            return false;
        }
    }

    private shouldRetry(error: any): boolean {
        // Retry on rate limits, temporary server errors, and network issues
        const retryableErrors = [
            'rate_limit_exceeded',
            'server_error',
            'timeout',
            'network_error',
            'insufficient_quota'
        ];

        const retryableStatusCodes = [429, 500, 502, 503, 504];

        return (
            retryableErrors.includes(error.type) ||
            retryableStatusCodes.includes(error.status) ||
            error.code === 'ECONNRESET' ||
            error.code === 'ETIMEDOUT'
        );
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private validateAgainstSchema(data: any, schema: any): boolean {
        // Basic schema validation - in production, use a proper validation library
        if (typeof schema === 'object' && schema.required) {
            for (const field of schema.required) {
                if (!(field in data)) {
                    return false;
                }
            }
        }
        return true;
    }

    getUsageStats(): {
        totalRequests: number;
        totalTokens: number;
        averageResponseTime: number;
    } {
        // This would be implemented with proper metrics tracking
        return {
            totalRequests: 0,
            totalTokens: 0,
            averageResponseTime: 0
        };
    }
}