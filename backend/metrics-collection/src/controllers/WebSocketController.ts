import { FastifyInstance } from 'fastify';
import { SocketStream } from '@fastify/websocket';
import { WebSocketMessage } from '../types/metrics';
import { MetricsService } from '../services/MetricsService';
import { redis } from '../utils/redis';
import { logger } from '../utils/logger';

export class WebSocketController {
    private metricsService: MetricsService;
    private activeConnections: Map<string, {
        socket: SocketStream;
        subscriptions: Set<string>;
        userId?: string;
        lastActivity: Date;
    }>;

    constructor() {
        this.metricsService = new MetricsService();
        this.activeConnections = new Map();

        // Clean up inactive connections every 5 minutes
        setInterval(() => {
            this.cleanupInactiveConnections();
        }, 5 * 60 * 1000);
    }

    /**
     * Handle WebSocket connection
     */
    async handleConnection(connection: SocketStream, request: any) {
        const connectionId = this.generateConnectionId();
        const userId = request.user?.id;

        logger.info('WebSocket connection established', {
            connectionId,
            userId,
            ip: request.ip,
        });

        // Store connection
        this.activeConnections.set(connectionId, {
            socket: connection,
            subscriptions: new Set(),
            userId,
            lastActivity: new Date(),
        });

        // Send welcome message
        this.sendMessage(connection, {
            type: 'connected',
            data: {
                connectionId,
                timestamp: new Date().toISOString(),
            },
        });

        // Handle incoming messages
        connection.socket.on('message', async (rawMessage) => {
            try {
                const message = JSON.parse(rawMessage.toString()) as WebSocketMessage;
                await this.handleMessage(connectionId, message);
            } catch (error) {
                logger.error('Error parsing WebSocket message:', error);
                this.sendError(connection, 'Invalid message format');
            }
        });

        // Handle connection close
        connection.socket.on('close', () => {
            this.handleDisconnection(connectionId);
        });

        // Handle connection error
        connection.socket.on('error', (error) => {
            logger.error('WebSocket connection error:', error);
            this.handleDisconnection(connectionId);
        });

        // Update activity on ping/pong
        connection.socket.on('ping', () => {
            this.updateActivity(connectionId);
        });

        connection.socket.on('pong', () => {
            this.updateActivity(connectionId);
        });
    }

    /**
     * Handle incoming WebSocket messages
     */
    private async handleMessage(connectionId: string, message: WebSocketMessage) {
        const connection = this.activeConnections.get(connectionId);
        if (!connection) {
            return;
        }

        this.updateActivity(connectionId);

        try {
            switch (message.type) {
                case 'subscribe':
                    await this.handleSubscribe(connectionId, message);
                    break;

                case 'unsubscribe':
                    await this.handleUnsubscribe(connectionId, message);
                    break;

                default:
                    this.sendError(connection.socket, `Unknown message type: ${message.type}`);
            }
        } catch (error) {
            logger.error('Error handling WebSocket message:', error);
            this.sendError(connection.socket, 'Internal server error');
        }
    }

    /**
     * Handle subscription to metrics updates
     */
    private async handleSubscribe(connectionId: string, message: WebSocketMessage) {
        const connection = this.activeConnections.get(connectionId);
        if (!connection) {
            return;
        }

        const { projectId, environment } = message;
        if (!projectId) {
            this.sendError(connection.socket, 'Project ID is required for subscription');
            return;
        }

        // Validate project access
        const hasAccess = await this.metricsService.validateProjectAccess(projectId, connection.userId);
        if (!hasAccess) {
            this.sendError(connection.socket, 'Access denied to project');
            return;
        }

        const channel = environment ? `${projectId}:${environment}` : projectId;

        // Add to subscriptions
        connection.subscriptions.add(channel);

        // Subscribe to Redis channel
        await redis.subscribeToMetrics(projectId, environment || '*', (update) => {
            if (this.activeConnections.has(connectionId)) {
                this.sendMessage(connection.socket, {
                    type: 'metric_update',
                    projectId,
                    environment,
                    data: update.data,
                });
            }
        });

        // Send confirmation
        this.sendMessage(connection.socket, {
            type: 'subscribed',
            data: {
                projectId,
                environment,
                channel,
            },
        });

        // Send latest cached metrics
        try {
            const latestMetrics = await this.metricsService.getLatestMetrics(
                projectId,
                environment,
                10
            );

            if (latestMetrics.length > 0) {
                this.sendMessage(connection.socket, {
                    type: 'metric_update',
                    projectId,
                    environment,
                    data: {
                        type: 'initial_data',
                        metrics: latestMetrics,
                    },
                });
            }
        } catch (error) {
            logger.error('Error sending initial metrics data:', error);
        }

        logger.debug('WebSocket subscribed to metrics', {
            connectionId,
            projectId,
            environment,
            userId: connection.userId,
        });
    }

    /**
     * Handle unsubscription from metrics updates
     */
    private async handleUnsubscribe(connectionId: string, message: WebSocketMessage) {
        const connection = this.activeConnections.get(connectionId);
        if (!connection) {
            return;
        }

        const { projectId, environment } = message;
        if (!projectId) {
            this.sendError(connection.socket, 'Project ID is required for unsubscription');
            return;
        }

        const channel = environment ? `${projectId}:${environment}` : projectId;

        // Remove from subscriptions
        connection.subscriptions.delete(channel);

        // Unsubscribe from Redis channel
        await redis.unsubscribeFromMetrics(projectId, environment || '*');

        // Send confirmation
        this.sendMessage(connection.socket, {
            type: 'unsubscribed',
            data: {
                projectId,
                environment,
                channel,
            },
        });

        logger.debug('WebSocket unsubscribed from metrics', {
            connectionId,
            projectId,
            environment,
            userId: connection.userId,
        });
    }

    /**
     * Handle connection disconnection
     */
    private handleDisconnection(connectionId: string) {
        const connection = this.activeConnections.get(connectionId);
        if (!connection) {
            return;
        }

        logger.info('WebSocket connection closed', {
            connectionId,
            userId: connection.userId,
            subscriptions: Array.from(connection.subscriptions),
        });

        // Clean up subscriptions
        connection.subscriptions.forEach(async (channel) => {
            const [projectId, environment] = channel.split(':');
            await redis.unsubscribeFromMetrics(projectId, environment);
        });

        // Remove connection
        this.activeConnections.delete(connectionId);
    }

    /**
     * Send message to WebSocket client
     */
    private sendMessage(socket: SocketStream, message: WebSocketMessage) {
        try {
            socket.send(JSON.stringify(message));
        } catch (error) {
            logger.error('Error sending WebSocket message:', error);
        }
    }

    /**
     * Send error message to WebSocket client
     */
    private sendError(socket: SocketStream, error: string) {
        this.sendMessage(socket, {
            type: 'error',
            error,
        });
    }

    /**
     * Update connection activity timestamp
     */
    private updateActivity(connectionId: string) {
        const connection = this.activeConnections.get(connectionId);
        if (connection) {
            connection.lastActivity = new Date();
        }
    }

    /**
     * Clean up inactive connections
     */
    private cleanupInactiveConnections() {
        const now = new Date();
        const timeout = 30 * 60 * 1000; // 30 minutes

        for (const [connectionId, connection] of this.activeConnections.entries()) {
            if (now.getTime() - connection.lastActivity.getTime() > timeout) {
                logger.info('Cleaning up inactive WebSocket connection', {
                    connectionId,
                    lastActivity: connection.lastActivity,
                });

                try {
                    connection.socket.close();
                } catch (error) {
                    // Ignore errors when closing inactive connections
                }

                this.handleDisconnection(connectionId);
            }
        }
    }

    /**
     * Generate unique connection ID
     */
    private generateConnectionId(): string {
        return `ws_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Get connection statistics
     */
    getConnectionStats() {
        const connections = Array.from(this.activeConnections.values());

        return {
            totalConnections: connections.length,
            authenticatedConnections: connections.filter(c => c.userId).length,
            totalSubscriptions: connections.reduce((sum, c) => sum + c.subscriptions.size, 0),
            connectionsByUser: connections.reduce((acc, c) => {
                if (c.userId) {
                    acc[c.userId] = (acc[c.userId] || 0) + 1;
                }
                return acc;
            }, {} as Record<string, number>),
        };
    }
}