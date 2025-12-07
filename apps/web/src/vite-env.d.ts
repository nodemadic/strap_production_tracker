/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_WS_URL: string;
  readonly VITE_ENV: string;
  readonly VITE_ENABLE_DEBUG: string;
  /**
   * WebSocket provider for serverless deployment
   * - 'socketio': Socket.io (default, for local development)
   * - 'apigateway': API Gateway WebSocket (for serverless deployment)
   */
  readonly VITE_WS_PROVIDER?: 'socketio' | 'apigateway';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
