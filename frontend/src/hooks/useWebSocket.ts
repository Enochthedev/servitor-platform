import { useCallback, useRef, useEffect } from 'react';

export interface WebSocketMessage {
    type: string;
    projectId?: string;
    environment?: string;
    data?: any;
    error?: string;
}

export interface UseWebSocketOptions {
    onConnect?: () => void;
    onDisconnect?: () => void;
    onError?: (error: Error) => void;
    onMessage?: (message: WebSocketMessage) => void;
    reconnectAttempts?: number;
    reconnectInterval?: number;
}

export interface UseWebSocketReturn {
    connect: () => void;
    disconnect: () => void;
    subscribe: (projectId: string, environment?: string) => void;
    unsubscribe: (projectId: string, environment?: string) => void;
    send: (message: any) => void;
    isConnected: boolean;
}

export const useWebSocket = (options: UseWebSocketOptions = {}): UseWebSocketReturn => {
    const {
        onConnect,
        onDisconnect,
        onError,
        onMessage,
        reconnectAttempts = 5,
        reconnectInterval = 3000,
    } = options;

    const wsRef = useRef<WebSocket | null>(null);
    const reconnectCountRef = useRef(0);
    const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const subscriptionsRef = useRef<Set<string>>(new Set());
    const isConnectedRef = useRef(false);

    const getWebSocketUrl = useCallback(() => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = process.env.NEXT_PUBLIC_METRICS_WS_HOST || 'localhost:4002';
        return `${protocol}//${host}/ws/metrics`;
    }, []);

    const handleMessage = useCallback((event: MessageEvent) => {
        try {
            const message: WebSocketMessage = JSON.parse(event.data);

            if (message.type === 'connected') {
                isConnectedRef.current = true;
                reconnectCountRef.current = 0;
                onConnect?.();

                // Re-subscribe to all previous subscriptions
                subscriptionsRef.current.forEach(subscription => {
                    const [projectId, environment] = subscription.split(':');
                    send({
                        type: 'subscribe',
                        projectId,
                        environment: environment === 'undefined' ? undefined : environment,
                    });
                });
            } else if (message.type === 'error') {
                onError?.(new Error(message.error || 'WebSocket error'));
            } else {
                onMessage?.(message);
            }
        } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
            onError?.(new Error('Failed to parse message'));
        }
    }, [onConnect, onError, onMessage]);

    const handleClose = useCallback(() => {
        isConnectedRef.current = false;
        onDisconnect?.();

        // Attempt to reconnect if we haven't exceeded the limit
        if (reconnectCountRef.current < reconnectAttempts) {
            reconnectCountRef.current++;

            reconnectTimeoutRef.current = setTimeout(() => {
                console.log(`Attempting to reconnect (${reconnectCountRef.current}/${reconnectAttempts})...`);
                connect();
            }, reconnectInterval);
        } else {
            console.error('Max reconnection attempts reached');
            onError?.(new Error('Connection lost and max reconnection attempts reached'));
        }
    }, [onDisconnect, onError, reconnectAttempts, reconnectInterval]);

    const handleError = useCallback((event: Event) => {
        console.error('WebSocket error:', event);
        onError?.(new Error('WebSocket connection error'));
    }, [onError]);

    const connect = useCallback(() => {
        // Clear any existing reconnection timeout
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }

        // Close existing connection if any
        if (wsRef.current) {
            wsRef.current.close();
        }

        try {
            const wsUrl = getWebSocketUrl();

            // Add authentication token if available
            const token = localStorage.getItem('auth_token');
            const urlWithAuth = token ? `${wsUrl}?token=${encodeURIComponent(token)}` : wsUrl;

            wsRef.current = new WebSocket(urlWithAuth);

            wsRef.current.onopen = () => {
                console.log('WebSocket connected');
            };

            wsRef.current.onmessage = handleMessage;
            wsRef.current.onclose = handleClose;
            wsRef.current.onerror = handleError;

        } catch (error) {
            console.error('Failed to create WebSocket connection:', error);
            onError?.(new Error('Failed to create WebSocket connection'));
        }
    }, [getWebSocketUrl, handleMessage, handleClose, handleError, onError]);

    const disconnect = useCallback(() => {
        // Clear reconnection timeout
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }

        // Reset reconnection counter
        reconnectCountRef.current = reconnectAttempts;

        // Close WebSocket connection
        if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
        }

        // Clear subscriptions
        subscriptionsRef.current.clear();
        isConnectedRef.current = false;
    }, [reconnectAttempts]);

    const send = useCallback((message: any) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(message));
        } else {
            console.warn('WebSocket is not connected, cannot send message:', message);
        }
    }, []);

    const subscribe = useCallback((projectId: string, environment?: string) => {
        const subscriptionKey = `${projectId}:${environment}`;
        subscriptionsRef.current.add(subscriptionKey);

        send({
            type: 'subscribe',
            projectId,
            environment,
        });
    }, [send]);

    const unsubscribe = useCallback((projectId: string, environment?: string) => {
        const subscriptionKey = `${projectId}:${environment}`;
        subscriptionsRef.current.delete(subscriptionKey);

        send({
            type: 'unsubscribe',
            projectId,
            environment,
        });
    }, [send]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            disconnect();
        };
    }, [disconnect]);

    return {
        connect,
        disconnect,
        subscribe,
        unsubscribe,
        send,
        isConnected: isConnectedRef.current,
    };
};