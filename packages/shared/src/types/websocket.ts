/**
 * WebSocket Types for API Gateway WebSocket
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Defines types for WebSocket messages used with API Gateway.
 */

/**
 * WebSocket actions that clients can send
 */
export enum WebSocketAction {
  JoinRoom = 'joinRoom',
  LeaveRoom = 'leaveRoom',
}

/**
 * Message structure for client-to-server WebSocket messages
 */
export interface WebSocketClientMessage {
  action: WebSocketAction | string;
  roomId?: string;
}

/**
 * Message structure for server-to-client WebSocket messages
 */
export interface WebSocketServerMessage {
  event: string;
  data: unknown;
}

/**
 * WebSocket connection info stored in DynamoDB
 */
export interface WebSocketConnection {
  connectionId: string;
  userId: string;
  roomId?: string;
  connectedAt: number;
  ttl: number;
}

/**
 * Room naming convention
 * Format: workflow:{workflowId}
 */
export type WorkflowRoom = `workflow:${string}`;

/**
 * Helper to create a workflow room name
 */
export function createWorkflowRoomId(workflowId: string): WorkflowRoom {
  return `workflow:${workflowId}`;
}

/**
 * Helper to extract workflowId from room name
 */
export function parseWorkflowRoomId(roomId: string): string | null {
  if (roomId.startsWith('workflow:')) {
    return roomId.slice('workflow:'.length);
  }
  return null;
}
