import { useCallback, useEffect, useRef, useState } from 'react';

import { WS_BASE_URL } from '../config';

const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_DELAY_MS = 2000;

export function useWebSocket(token, handlers = {}) {
  const wsRef = useRef(null);
  const connectRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const stoppedRef = useRef(false);
  const handlersRef = useRef(handlers);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionState, setConnectionState] = useState('idle');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (!isConnected) return undefined;
    const intervalId = window.setInterval(() => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ event: 'ping', data: Date.now() }));
    }, 25000);
    return () => clearInterval(intervalId);
  }, [isConnected]);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (stoppedRef.current || !token) return;
    if (reconnectAttemptRef.current >= MAX_RECONNECT_ATTEMPTS) {
      setConnectionState('failed');
      return;
    }

    reconnectAttemptRef.current += 1;
    setReconnectAttempt(reconnectAttemptRef.current);
    setConnectionState('reconnecting');

    clearReconnectTimer();
    reconnectTimerRef.current = window.setTimeout(() => {
      connectRef.current?.();
    }, RECONNECT_DELAY_MS);
  }, [clearReconnectTimer, token]);

  const connect = useCallback(() => {
    if (!token) return;
    if (stoppedRef.current) return;

    setConnectionState('connecting');
    const url = `${WS_BASE_URL}/ws?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      setConnectionState('connected');
      reconnectAttemptRef.current = 0;
      setReconnectAttempt(0);
      clearReconnectTimer();
    };

    ws.onclose = () => {
      setIsConnected(false);
      wsRef.current = null;
      scheduleReconnect();
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onmessage = (event) => {
      try {
        const { event: eventName, data } = JSON.parse(event.data);
        const handler = handlersRef.current[eventName];
        if (typeof handler === 'function') {
          handler(data);
        }
      } catch {
        // ignore malformed frames
      }
    };
  }, [clearReconnectTimer, scheduleReconnect, token]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    stoppedRef.current = false;
    reconnectAttemptRef.current = 0;
    setReconnectAttempt(0);
    connect();

    return () => {
      stoppedRef.current = true;
      clearReconnectTimer();
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect, clearReconnectTimer]);

  const sendEvent = useCallback((event, data) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;

    ws.send(JSON.stringify({ event, data }));
    return true;
  }, []);

  const sendMessage = useCallback(
    ({ senderId, receiverId, content }) =>
      sendEvent('send_message', { senderId, receiverId, content }),
    [sendEvent],
  );

  return { isConnected, connectionState, reconnectAttempt, sendMessage, sendEvent };
}
