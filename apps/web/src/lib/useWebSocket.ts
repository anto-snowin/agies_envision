import { useEffect, useRef, useState, useCallback } from "react";
import { wsUrl } from "./api";
import type { WsMessage } from "./types";

type Handler = (msg: WsMessage) => void;

/**
 * Resilient WebSocket hook with automatic reconnection and backoff.
 * REST still works if this never connects — this only adds live updates.
 */
export function useWebSocket(onMessage: Handler, scope?: string) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const handlerRef = useRef(onMessage);
  const retryRef = useRef(0);
  const closedRef = useRef(false);

  handlerRef.current = onMessage;

  const connect = useCallback(() => {
    if (closedRef.current) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl(scope));
    } catch {
      scheduleReconnect();
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      retryRef.current = 0;
      setConnected(true);
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as WsMessage;
        if (msg.event === "heartbeat" || msg.event === "pong") return;
        handlerRef.current(msg);
      } catch {
        /* ignore malformed */
      }
    };
    ws.onclose = () => {
      setConnected(false);
      scheduleReconnect();
    };
    ws.onerror = () => {
      ws.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  function scheduleReconnect() {
    if (closedRef.current) return;
    retryRef.current = Math.min(retryRef.current + 1, 6);
    const delay = Math.min(1000 * 2 ** retryRef.current, 15000);
    setTimeout(() => connect(), delay);
  }

  useEffect(() => {
    closedRef.current = false;
    connect();
    const ping = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send("ping");
      }
    }, 20000);
    return () => {
      closedRef.current = true;
      clearInterval(ping);
      wsRef.current?.close();
    };
  }, [connect]);

  return { connected };
}
