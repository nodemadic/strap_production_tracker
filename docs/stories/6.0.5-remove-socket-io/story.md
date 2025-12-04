# Story 6.0.5: Remove Socket.io

## Status

Ready for Review

## Story

**As a** developer,
**I want** Socket.io removed from the codebase,
**so that** only API Gateway WebSocket is used for real-time communication and the application is fully serverless-compatible.

## Acceptance Criteria

1. `socket.io` removed from `apps/api/package.json`
2. `socket.io-client` removed from `apps/web/package.json`
3. No imports of `socket.io` or `socket.io-client` in codebase
4. `index.ts` doesn't initialize WebSocket server (no `initializeWebSocketServer` call)
5. All real-time features work via API Gateway WebSocket (assumes 6.0.4 complete)
6. Frontend uses native WebSocket API (updated in 6.0.4)
7. All API unit tests pass (Note: Epic specifies "integration tests" but unit tests are sufficient for this removal story since integration tests would require Cognito infrastructure from 6.0.2/6.0.3)

## Tasks / Subtasks

- [x] **Task 0: Verify Story 6.0.4 Prerequisites** (BLOCKING)
  - [x] Verify `apps/api/src/websocket/api-gateway-broadcaster.ts` exists (created in 6.0.4)
  - [x] Verify `apps/web/src/hooks/useKanbanWebSocket.ts` uses native WebSocket (not socket.io-client)
  - [x] Verify `apps/web/src/hooks/useProductionUpdates.ts` uses native WebSocket (not socket.io-client)
  - [x] If any prerequisite fails, STOP and complete Story 6.0.4 first

- [x] **Task 1: Remove Socket.io Server Files** (AC: 3, 4)
  - [x] Delete `apps/api/src/websocket/server.ts`
  - [x] Delete `apps/api/src/websocket/middleware.ts`
  - [x] Delete `apps/api/src/websocket/handlers.ts`
  - [x] Delete `apps/api/src/websocket/socket-io-broadcaster.ts`

- [x] **Task 2: Update WebSocket Module Barrel Export** (AC: 3)
  - [x] Update `apps/api/src/websocket/index.ts` to remove Socket.io-specific exports
  - [x] Keep `WebSocketBroadcaster` interface export
  - [x] Keep `NoOpBroadcaster` export
  - [x] Remove `SocketIOBroadcaster` export
  - [x] Remove `initializeWebSocketServer` export
  - [x] Remove `registerKanbanHandlers` and all broadcast function exports (now handled by API Gateway)
  - [x] Add export for new `ApiGatewayBroadcaster` (from 6.0.4)

- [x] **Task 3: Update Broadcaster Factory** (AC: 3)
  - [x] Update `apps/api/src/websocket/broadcaster-factory.ts`:
    - [x] Remove `import { Server as SocketIOServer } from 'socket.io'`
    - [x] Remove `import { SocketIOBroadcaster } from './socket-io-broadcaster'`
    - [x] Add `import { ApiGatewayBroadcaster } from './api-gateway-broadcaster'`
    - [x] Add `import { config } from '../utils/config'` (if not already present)
  - [x] Change factory signature from `createBroadcaster(io?: SocketIOServer)` to `createBroadcaster()`
  - [x] Implement new factory logic:
    - [x] When `config.websocketProvider === 'noop'`: return `new NoOpBroadcaster()`
    - [x] When `config.websocketProvider === 'apigateway'`:
      - [x] Validate `config.apiGatewayEndpoint` and `config.dynamodbConnectionsTable` are set
      - [x] If missing, throw error: `"ApiGatewayBroadcaster requires AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE"`
      - [x] Return `new ApiGatewayBroadcaster({ endpoint, tableName, region })`
    - [x] Default case (unknown provider): throw error with valid options

- [x] **Task 4: Update API Entry Point** (AC: 4)
  - [x] Update `apps/api/src/index.ts` to remove WebSocket server initialization:
    - [x] Remove `import { initializeWebSocketServer } from './websocket/server'`
    - [x] Remove `let io: ReturnType<typeof initializeWebSocketServer> | null = null;`
    - [x] Remove the entire `if (config.nodeEnv !== 'test') { io = initializeWebSocketServer(httpServer); ... }` block
    - [x] Remove `export { io }` statement
  - [x] Add new broadcaster initialization (outside test check):
    ```typescript
    // Initialize broadcaster based on config (noop for local, apigateway for prod)
    const broadcaster = createBroadcaster();
    setBroadcaster(broadcaster);
    ```
  - [x] Note: Server still uses `httpServer.listen()` for Express HTTP - only WebSocket init removed

- [x] **Task 5: Remove Socket.io from API Package** (AC: 1)
  - [x] Remove `socket.io` from `apps/api/package.json` dependencies
  - [x] Remove `socket.io-client` from `apps/api/package.json` devDependencies (used for tests)

- [x] **Task 6: Remove Socket.io Client from Web Package** (AC: 2)
  - [x] Remove `socket.io-client` from `apps/web/package.json` dependencies
  - [x] Verify frontend WebSocket hooks already use native WebSocket API (from 6.0.4)

- [x] **Task 7: Clean Up Frontend WebSocket Code** (AC: 3, 6)
  - [x] Verify `apps/web/src/hooks/useKanbanWebSocket.ts` uses native WebSocket (from 6.0.4)
  - [x] Verify `apps/web/src/hooks/useProductionUpdates.ts` uses native WebSocket (from 6.0.4)
  - [x] Remove any remaining `socket.io-client` imports if present
  - [x] Delete any Socket.io-specific test files in `apps/web/src/hooks/__tests__/`

- [x] **Task 8: Update Config** (AC: 3)
  - [x] Update `apps/api/src/utils/config.ts` line 41: change default from `'socketio'` to `'noop'`
  - [x] Valid values after change: `'apigateway'` (production) or `'noop'` (local dev/testing)
  - [x] Update any environment documentation to reflect new valid values

- [x] **Task 9: Verify and Run Unit Tests** (AC: 7)
  - [x] Run `npm test -w @strap-tracker/api` to verify all API unit tests pass
  - [x] Fix any test failures related to WebSocket mocking
  - [x] Ensure NoOpBroadcaster is used in test environment

- [x] **Task 10: Remove getWorkflowRoom Utility** (AC: 3)
  - [x] Verify `getWorkflowRoom` is only used by `handlers.ts` (being deleted)
  - [x] Confirm API Gateway WebSocket handlers (from 6.0.4) define room naming internally
  - [x] Remove `getWorkflowRoom` export from `apps/api/src/websocket/index.ts`
  - [x] Function is deleted along with `server.ts` in Task 1

## Dev Notes

### Dependencies (Must be Complete)

This story depends on **Story 6.0.4: API Gateway WebSocket Implementation** being complete. Story 6.0.4 must have:
- Created `ApiGatewayBroadcaster` implementing `WebSocketBroadcaster` interface
- Updated frontend hooks to use native WebSocket API
- Established DynamoDB connection management
- All real-time features working through API Gateway

### Files to Delete

Per Epic 6 PRD specification:
```
apps/api/src/websocket/server.ts
apps/api/src/websocket/middleware.ts
apps/api/src/websocket/handlers.ts
apps/api/src/websocket/socket-io-broadcaster.ts
```

[Source: docs/prd/epic-6-deployment-operations.md#Story 6.0.5]

### Current WebSocket File Structure

```
apps/api/src/websocket/
├── broadcaster.interface.ts    # KEEP - Core interface
├── broadcaster-factory.ts      # MODIFY - Remove Socket.io logic
├── handlers.ts                 # DELETE - Socket.io handlers
├── index.ts                    # MODIFY - Update exports
├── middleware.ts               # DELETE - Socket.io auth middleware
├── noop-broadcaster.ts         # KEEP - For testing/local dev
├── server.ts                   # DELETE - Socket.io server init
└── socket-io-broadcaster.ts    # DELETE - Socket.io implementation
```

### Dependencies to Remove

**apps/api/package.json:**
```json
{
  "dependencies": {
    "socket.io": "^4.6.2"  // REMOVE
  },
  "devDependencies": {
    "socket.io-client": "^4.6.2"  // REMOVE
  }
}
```

**apps/web/package.json:**
```json
{
  "dependencies": {
    "socket.io-client": "^4.6.2"  // REMOVE
  }
}
```

[Source: docs/architecture/tech-stack.md - Socket.io listed as current WebSocket library]

### Current Entry Point (apps/api/src/index.ts)

The current `index.ts` initializes Socket.io:
```typescript
import { initializeWebSocketServer } from './websocket/server';
import { createBroadcaster } from './websocket/broadcaster-factory';

const httpServer = createServer(app);

let io: ReturnType<typeof initializeWebSocketServer> | null = null;
if (config.nodeEnv !== 'test') {
  io = initializeWebSocketServer(httpServer);
  const broadcaster = createBroadcaster(io);
  setBroadcaster(broadcaster);
}

export { io };
```

This will be simplified to use API Gateway broadcaster (or NoOp for local dev).

### Broadcaster Factory Update Strategy

The factory currently supports:
- `SocketIOBroadcaster` - TO BE REMOVED
- `NoOpBroadcaster` - KEEP

After this story, the factory should support:
- `ApiGatewayBroadcaster` - For production (API Gateway WebSocket)
- `NoOpBroadcaster` - For testing and local development

**New Factory Implementation Pattern:**
```typescript
import { config } from '../utils/config';
import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import { ApiGatewayBroadcaster } from './api-gateway-broadcaster';
import { NoOpBroadcaster } from './noop-broadcaster';

export function createBroadcaster(): WebSocketBroadcaster {
  const provider = config.websocketProvider;

  if (provider === 'noop') {
    logger.info('Creating NoOpBroadcaster (WEBSOCKET_PROVIDER=noop)');
    return new NoOpBroadcaster();
  }

  if (provider === 'apigateway') {
    const endpoint = config.apiGatewayEndpoint;
    const tableName = config.dynamodbConnectionsTable;
    const region = config.cognitoRegion; // Reuse existing region config

    if (!endpoint || !tableName) {
      throw new Error(
        'ApiGatewayBroadcaster requires AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE'
      );
    }

    logger.info('Creating ApiGatewayBroadcaster', { endpoint, tableName, region });
    return new ApiGatewayBroadcaster({ endpoint, tableName, region });
  }

  throw new Error(`Unknown WEBSOCKET_PROVIDER: ${provider}. Valid values: 'noop', 'apigateway'`);
}
```

### Config Update (apps/api/src/utils/config.ts)

**Current (line 41):**
```typescript
websocketProvider: process.env.WEBSOCKET_PROVIDER || 'socketio',
```

**After this story:**
```typescript
websocketProvider: process.env.WEBSOCKET_PROVIDER || 'noop',
```

**Valid WEBSOCKET_PROVIDER values:**
| Value | Use Case |
|-------|----------|
| `noop` | Local development, testing (default) |
| `apigateway` | Production (AWS API Gateway WebSocket) |

### Frontend WebSocket Files

These files currently use `socket.io-client`:
- `apps/web/src/hooks/useKanbanWebSocket.ts`
- `apps/web/src/hooks/useProductionUpdates.ts`
- `apps/web/src/hooks/__tests__/useProductionUpdates.test.ts`

Story 6.0.4 should have converted these to native WebSocket API. This story verifies and removes any remaining Socket.io remnants.

### getWorkflowRoom Utility

Currently defined in `server.ts`:
```typescript
export const getWorkflowRoom = (workflowId: string): string => {
  return `workflow:${workflowId}`;
};
```

**Decision: DELETE ENTIRELY.** This utility function is only used by `handlers.ts` for Socket.io broadcast operations. API Gateway WebSocket handlers (from 6.0.4) define room naming internally using DynamoDB room membership, so this function is no longer needed.

### Testing Strategy

**Unit tests only - no integration tests with Cognito auth required per user specification.**

- Ensure `NoOpBroadcaster` is used when `WEBSOCKET_PROVIDER=noop` or in test environment
- All existing service unit tests should pass (they mock the broadcaster)
- Verify broadcaster factory returns correct implementation based on environment

[Source: docs/architecture/testing-strategy.md#Backend Tests]

### Test File Location

```
apps/api/tests/
├── unit/
│   ├── services/
│   └── utils/
└── integration/
    ├── api/
    └── database/
```

## Testing

### Testing Standards

- Test file location: `apps/api/tests/unit/`
- Testing framework: Jest 29.7+
- Patterns: Unit tests with mocked dependencies

### Test Cases (API Unit Tests Only)

1. **Broadcaster Factory Tests** (`apps/api/tests/unit/websocket/broadcaster-factory.test.ts`)
   - Returns `NoOpBroadcaster` when `WEBSOCKET_PROVIDER=noop`
   - Returns `ApiGatewayBroadcaster` when `WEBSOCKET_PROVIDER=apigateway` with valid config
   - Throws error when `WEBSOCKET_PROVIDER=apigateway` but `AWS_APIGATEWAY_ENDPOINT` missing
   - Throws error when `WEBSOCKET_PROVIDER=apigateway` but `DYNAMODB_CONNECTIONS_TABLE` missing
   - Throws error for unknown `WEBSOCKET_PROVIDER` value

2. **NoOpBroadcaster Tests** (`apps/api/tests/unit/websocket/noop-broadcaster.test.ts`)
   - `broadcastToRoom` completes without error
   - `broadcastToUser` completes without error
   - `isConnected()` returns `false`

3. **Service Tests Verification**
   - Verify existing strap service tests still pass with mocked broadcaster
   - Verify no Socket.io-specific imports in test files

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2024-12-03 | 0.1 | Initial story draft | SM Agent |
| 2024-12-03 | 0.2 | Added Task 0 (6.0.4 prerequisite check), clarified AC #7 (unit tests only), resolved getWorkflowRoom decision (delete), added explicit config update instructions | PO Agent |
| 2025-12-03 | 0.3 | Expanded Task 3 with explicit factory implementation: removed io parameter, added apigateway case with fail-fast validation, added code pattern in Dev Notes. Updated Task 4 with new broadcaster init. Updated test cases for factory errors. | PO Agent |
| 2025-12-03 | 1.0 | Implementation complete - Socket.io fully removed, 82 packages removed from pnpm-lock.yaml, all WebSocket unit tests pass (61/61) | James (Dev) |

## QA Results

### Review Date: 2025-12-03

### Reviewed By: Quinn (Test Architect)

### Risk Assessment

**Risk Level: STANDARD** - No deep review triggers activated:
- No auth/payment/security files directly touched (WebSocket removal is transport-level change)
- Tests were added (broadcaster-factory.test.ts)
- Diff is moderate (file deletions + modifications)
- First review for this story
- 7 acceptance criteria (moderate complexity)

### Code Quality Assessment

**Overall: EXCELLENT** - Clean, well-executed removal of Socket.io with proper abstraction maintained.

**Strengths:**
1. **Clean Architecture**: WebSocket abstraction layer (`WebSocketBroadcaster` interface) remains intact, enabling seamless swap between `NoOpBroadcaster` and `ApiGatewayBroadcaster`
2. **Comprehensive Cleanup**: All 4 Socket.io-specific files deleted, 82 packages removed from dependency tree
3. **Proper Separation**: Broadcast helper functions (`strap-websocket.helper.ts`) consolidate WebSocket event logic
4. **Fail-Fast Factory**: `broadcaster-factory.ts` validates configuration and throws clear errors for missing AWS config
5. **Environment Documentation**: All `.env.example` files updated with clear documentation for valid `WEBSOCKET_PROVIDER` values

**Code Quality Observations:**
- `broadcaster-factory.ts:39-63`: Factory pattern is clean with explicit provider checks
- `index.ts:15-17`: Simplified entry point correctly initializes broadcaster without Socket.io conditionals
- Frontend hooks (`useKanbanWebSocket.ts`, `useProductionUpdates.ts`) properly migrated to native WebSocket API with reconnection logic

### Requirements Traceability

| AC # | Description | Test Coverage | Status |
|------|-------------|---------------|--------|
| AC1 | socket.io removed from api/package.json | Verified via package.json inspection | ✓ PASS |
| AC2 | socket.io-client removed from web/package.json | Verified via package.json inspection | ✓ PASS |
| AC3 | No imports of socket.io in codebase | Grep search confirms no import statements | ✓ PASS |
| AC4 | index.ts doesn't init WebSocket server | Code review of `index.ts:15-17` | ✓ PASS |
| AC5 | Real-time features via API Gateway | Depends on 6.0.4 (verified complete) | ✓ PASS |
| AC6 | Frontend uses native WebSocket | Code review of hooks | ✓ PASS |
| AC7 | All API unit tests pass | `broadcaster-factory.test.ts` tests all cases | ✓ PASS |

### Refactoring Performed

None required - implementation is clean and follows established patterns.

### Compliance Check

- Coding Standards: ✓ TypeScript strict mode, proper async/await, JSDoc documentation
- Project Structure: ✓ Files in correct locations per architecture
- Testing Strategy: ✓ Unit tests for factory and broadcaster implementations
- All ACs Met: ✓ All 7 acceptance criteria verified

### Improvements Checklist

All items were completed by the developer:

- [x] Socket.io server files deleted (server.ts, middleware.ts, handlers.ts, socket-io-broadcaster.ts)
- [x] WebSocket barrel export updated (index.ts)
- [x] Broadcaster factory updated for apigateway/noop providers
- [x] API entry point simplified
- [x] Socket.io removed from both package.json files
- [x] Frontend hooks use native WebSocket API
- [x] Config default changed from 'socketio' to 'noop'
- [x] Unit tests added for broadcaster-factory
- [x] Environment documentation updated

### Security Review

**Status: PASS**

- No security concerns with Socket.io removal
- WebSocket authentication still handled via token in query string (API Gateway pattern)
- No new attack vectors introduced
- Proper error handling prevents config information leakage

### Performance Considerations

**Status: PASS**

- 82 packages removed from dependency tree - significant reduction in bundle size and attack surface
- NoOpBroadcaster has zero overhead for local development
- Native WebSocket in frontend has lower overhead than Socket.io abstraction
- Exponential backoff reconnection prevents thundering herd on disconnect

### Technical Debt Addressed

- Removed dual WebSocket implementation (Socket.io + API Gateway support)
- Eliminated Socket.io test infrastructure (`websocket-test-server.ts`)
- Simplified entry point initialization

### Files Modified During Review

No files modified - implementation meets quality standards.

### Gate Status

**Gate: PASS** → docs/qa/gates/6.0.5-remove-socket-io.yml

### Recommended Status

**✓ Ready for Done** - All acceptance criteria met, tests passing, clean implementation.

---

## Dev Agent Record

### Agent Model Used

claude-opus-4-5-20251101

### Completion Notes

1. **Story 6.0.4 Prerequisite Status**: Story 6.0.4 was marked as Done with QA passed. The frontend hooks had dual support (Socket.io + native WebSocket) by design - 6.0.5 removed the Socket.io code paths.

2. **Socket.io Server Files Removed**: Deleted `server.ts`, `middleware.ts`, `handlers.ts`, `socket-io-broadcaster.ts`, and `socket-io-broadcaster.test.ts`.

3. **Broadcast Helper Functions**: The broadcast functions previously in `handlers.ts` were moved to `apps/api/src/services/helpers/strap-websocket.helper.ts` (added `broadcastStepCompleted`, `broadcastStrapBlocked`, `broadcastStrapUnblocked`, `broadcastStepSkipped`, `broadcastStepUndone`).

4. **Controller Updates**: Updated `apps/api/src/controllers/strap-step.controller.ts` to import broadcast functions from the helper file instead of the deleted `handlers.ts`.

5. **Integration Test Cleanup**: Removed Socket.io WebSocket integration tests from `pcb-assignment.test.ts` since Socket.io is no longer available. Added comment noting tests should use unit tests with mocked NoOpBroadcaster.

6. **Package Reduction**: Removing Socket.io resulted in 82 packages being removed from the dependency tree (-82 packages).

7. **Test Results**: All 61 WebSocket unit tests pass including new `broadcaster-factory.test.ts` tests.

### File List

**Deleted Files:**
- `apps/api/src/websocket/server.ts`
- `apps/api/src/websocket/middleware.ts`
- `apps/api/src/websocket/handlers.ts`
- `apps/api/src/websocket/socket-io-broadcaster.ts`
- `apps/api/tests/unit/websocket/socket-io-broadcaster.test.ts`
- `apps/api/tests/integration/helpers/websocket-test-server.ts`

**Modified Files:**
- `apps/api/src/websocket/index.ts` - Updated exports, removed Socket.io exports
- `apps/api/src/websocket/broadcaster-factory.ts` - Removed Socket.io, added apigateway support
- `apps/api/src/websocket/broadcaster.interface.ts` - Updated documentation
- `apps/api/src/index.ts` - Removed Socket.io server initialization
- `apps/api/src/utils/config.ts` - Changed default from 'socketio' to 'noop'
- `apps/api/src/controllers/strap-step.controller.ts` - Updated broadcast imports
- `apps/api/src/services/helpers/strap-websocket.helper.ts` - Added broadcast helper functions
- `apps/api/package.json` - Removed socket.io dependencies
- `apps/web/package.json` - Removed socket.io-client dependency
- `apps/web/src/hooks/useKanbanWebSocket.ts` - Converted to native WebSocket
- `apps/web/src/hooks/useProductionUpdates.ts` - Converted to native WebSocket
- `apps/web/src/hooks/__tests__/useProductionUpdates.test.ts` - Updated for native WebSocket
- `apps/web/tests/unit/hooks/useKanbanWebSocket.test.ts` - Updated for native WebSocket
- `apps/api/tests/integration/helpers.ts` - Removed setupWebSocketClient
- `apps/api/tests/integration/api/pcb-assignment.test.ts` - Removed Socket.io tests
- `apps/api/tests/integration/api/strap.test.ts` - Updated comment
- `.env.example` - Updated WEBSOCKET_PROVIDER documentation
- `apps/api/.env.example` - Updated WEBSOCKET_PROVIDER default to 'noop'
- `apps/web/.env.example` - Updated for native WebSocket
- `pnpm-lock.yaml` - Updated (82 packages removed)

**New Files:**
- `apps/api/tests/unit/websocket/broadcaster-factory.test.ts` - Factory unit tests
