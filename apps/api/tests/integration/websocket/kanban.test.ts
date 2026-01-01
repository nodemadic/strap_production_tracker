/**
 * WebSocket Integration Tests for Kanban Real-Time Sync
 * Story 4.1, Task 4: AC #4
 */

import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { createServer } from 'http';
import { prisma } from '../../../src/utils/prisma';
import { initializeWebSocketServer } from '../../../src/websocket/server';
import jwt from 'jsonwebtoken';
import { config } from '../../../src/utils/config';

describe('WebSocket Kanban Integration Tests', () => {
  let httpServer: HTTPServer;
  let io: SocketIOServer;
  let clientSocket: ClientSocket;
  let testToken: string;
  let testUsername: string;
  let testWorkflowId: string;
  let testStrapUid: string;

  beforeAll(async () => {
    // Clean up any existing test data
    await prisma.strap.deleteMany({ where: { uid: 'WS-TEST-001' } });
    await prisma.workflow.deleteMany({ where: { name: 'Test Workflow for WebSocket' } });
    await prisma.user.deleteMany({ where: { email: 'websocket-test@example.com' } });

    // Create test user with username as primary key (no passwordHash - auth is external)
    const user = await prisma.user.create({
      data: {
        username: 'websocket-test-user',
        email: 'websocket-test@example.com',
        name: 'WebSocket Test User',
        role: 'Technician',
      },
    });
    testUsername = user.username;

    // Generate JWT token
    testToken = jwt.sign(
      {
        userId: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    // Create test workflow
    const workflow = await prisma.workflow.create({
      data: {
        name: 'Test Workflow for WebSocket',
        version: 1,
        productLine: 'Respiration',
        description: 'Test workflow',
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Assembly',
            type: 'Action',
            requiredComponents: [],
            estimatedDuration: 30,
          },
          {
            id: 'step-2',
            order: 1,
            name: 'Testing',
            type: 'QualityGate',
            requiredComponents: [],
            estimatedDuration: 15,
          },
        ],
        isActive: true,
        isDefault: false,
        createdBy: testUsername,
      },
    });
    testWorkflowId = workflow.id;

    // Create test strap
    const strap = await prisma.strap.create({
      data: {
        uid: 'WS-TEST-001',
        workflowId: testWorkflowId,
        workflowVersion: 1,
        workflowSnapshot: workflow as any,
        currentStepIndex: 0,
        status: 'InProgress',
        priority: 'Normal',
        components: [],
        stepHistory: [
          {
            stepIndex: 0,
            startedAt: new Date(),
            completedAt: null,
            completedBy: null,
            notes: null,
          },
        ],
        startedAt: new Date(),
        createdBy: testUsername,
      },
    });
    testStrapUid = strap.uid;

    // Create HTTP server and WebSocket server
    httpServer = createServer();
    io = initializeWebSocketServer(httpServer);

    // Start server
    await new Promise<void>((resolve) => {
      httpServer.listen(0, resolve); // Use random available port
    });
  });

  afterAll(async () => {
    // Clean up
    await prisma.strap.deleteMany({ where: { workflowId: testWorkflowId } });
    await prisma.workflow.delete({ where: { id: testWorkflowId } });
    await prisma.user.delete({ where: { username: testUsername } });

    // Close servers
    if (clientSocket) {
      clientSocket.close();
    }
    io.close();
    httpServer.close();
  });

  describe('WebSocket Connection', () => {
    it('should authenticate with valid JWT token', (done) => {
      const port = (httpServer.address() as any).port;
      clientSocket = ioClient(`http://localhost:${port}`, {
        auth: { token: testToken },
      });

      clientSocket.on('connect', () => {
        expect(clientSocket.connected).toBe(true);
        done();
      });

      clientSocket.on('connect_error', (error) => {
        done(error);
      });
    });

    it('should reject connection with invalid token', (done) => {
      const port = (httpServer.address() as any).port;
      const invalidSocket = ioClient(`http://localhost:${port}`, {
        auth: { token: 'invalid-token' },
      });

      invalidSocket.on('connect', () => {
        invalidSocket.close();
        done(new Error('Should not connect with invalid token'));
      });

      invalidSocket.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication error');
        invalidSocket.close();
        done();
      });
    });

    it('should reject connection without token', (done) => {
      const port = (httpServer.address() as any).port;
      const noTokenSocket = ioClient(`http://localhost:${port}`);

      noTokenSocket.on('connect', () => {
        noTokenSocket.close();
        done(new Error('Should not connect without token'));
      });

      noTokenSocket.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication error');
        noTokenSocket.close();
        done();
      });
    });
  });

  describe('Workflow Room Management', () => {
    beforeEach((done) => {
      const port = (httpServer.address() as any).port;
      if (!clientSocket || !clientSocket.connected) {
        clientSocket = ioClient(`http://localhost:${port}`, {
          auth: { token: testToken },
        });
        clientSocket.on('connect', done);
      } else {
        done();
      }
    });

    it('should join workflow room', (done) => {
      clientSocket.emit('join-workflow', testWorkflowId);

      clientSocket.once('joined-workflow', (data) => {
        expect(data.workflowId).toBe(testWorkflowId);
        done();
      });
    });

    it('should leave workflow room', (done) => {
      clientSocket.emit('join-workflow', testWorkflowId);

      clientSocket.once('joined-workflow', () => {
        clientSocket.emit('leave-workflow', testWorkflowId);

        clientSocket.once('left-workflow', (data) => {
          expect(data.workflowId).toBe(testWorkflowId);
          done();
        });
      });
    });

    it('should reject invalid workflow ID', (done) => {
      clientSocket.emit('join-workflow', null);

      clientSocket.once('error', (data) => {
        expect(data.message).toContain('Invalid workflow ID');
        done();
      });
    });
  });

  describe('Strap Movement Events', () => {
    let secondSocket: ClientSocket;

    beforeEach((done) => {
      const port = (httpServer.address() as any).port;

      // Ensure primary socket is connected
      if (!clientSocket || !clientSocket.connected) {
        clientSocket = ioClient(`http://localhost:${port}`, {
          auth: { token: testToken },
        });
        clientSocket.on('connect', () => {
          clientSocket.emit('join-workflow', testWorkflowId);
          clientSocket.once('joined-workflow', () => done());
        });
      } else {
        clientSocket.emit('join-workflow', testWorkflowId);
        clientSocket.once('joined-workflow', () => done());
      }
    });

    afterEach(() => {
      if (secondSocket) {
        secondSocket.close();
        secondSocket = null as any;
      }
    });

    it('should broadcast strap.moved event to workflow room members', (done) => {
      const port = (httpServer.address() as any).port;

      // Create second client in same room
      secondSocket = ioClient(`http://localhost:${port}`, {
        auth: { token: testToken },
      });

      secondSocket.on('connect', () => {
        secondSocket.emit('join-workflow', testWorkflowId);

        secondSocket.once('joined-workflow', () => {
          // Listen for strap.moved event on second socket
          secondSocket.once('strap.moved', (event) => {
            expect(event.type).toBe('strap.moved');
            expect(event.strapUid).toBe(testStrapUid);
            expect(event.fromStep).toBe(0);
            expect(event.toStep).toBe(1);
            expect(event.movedBy).toBe(testUsername);
            expect(event.timestamp).toBeDefined();
            done();
          });

          // Emit move event from server
          io.to(`workflow:${testWorkflowId}`).emit('strap.moved', {
            type: 'strap.moved',
            strapUid: testStrapUid,
            fromStep: 0,
            toStep: 1,
            movedBy: testUsername,
            timestamp: new Date(),
          });
        });
      });
    });

    it('should not receive events from other workflows', (done) => {
      const port = (httpServer.address() as any).port;

      // Create a second workflow for this test
      prisma.workflow.create({
        data: {
          name: 'Other Test Workflow',
          version: 1,
          productLine: 'Respiration',
          description: 'Other workflow',
          steps: [
            {
              id: 'step-1',
              order: 0,
              name: 'Assembly',
              type: 'Action',
              requiredComponents: [],
              estimatedDuration: 30,
            },
          ],
          isActive: true,
          isDefault: false,
          createdBy: testUsername,
        },
      }).then((otherWorkflow) => {
        // Create second client in different room
        secondSocket = ioClient(`http://localhost:${port}`, {
          auth: { token: testToken },
        });

        secondSocket.on('connect', () => {
          // Join different workflow
          secondSocket.emit('join-workflow', otherWorkflow.id);

          secondSocket.once('joined-workflow', () => {
            let eventReceived = false;

            // Listen for strap.moved event (should not receive)
            secondSocket.once('strap.moved', () => {
              eventReceived = true;
            });

            // Emit move event to test workflow room (not the other workflow)
            io.to(`workflow:${testWorkflowId}`).emit('strap.moved', {
              type: 'strap.moved',
              strapUid: testStrapUid,
              fromStep: 0,
              toStep: 1,
              movedBy: testUsername,
              timestamp: new Date(),
            });

            // Wait and verify no event received
            setTimeout(() => {
              expect(eventReceived).toBe(false);

              // Clean up the other workflow
              prisma.workflow.delete({ where: { id: otherWorkflow.id } }).finally(() => {
                done();
              });
            }, 500);
          });
        });
      });
    });
  });

  describe('Rate Limiting', () => {
    beforeEach((done) => {
      const port = (httpServer.address() as any).port;
      if (!clientSocket || !clientSocket.connected) {
        clientSocket = ioClient(`http://localhost:${port}`, {
          auth: { token: testToken },
        });
        clientSocket.on('connect', done);
      } else {
        done();
      }
    });

    it('should rate limit excessive events', (done) => {
      let errorReceived = false;

      clientSocket.on('error', (data) => {
        if (data.message && data.message.includes('Rate limit exceeded')) {
          errorReceived = true;
        }
      });

      // Send 101 rapid events (exceeds limit of 100/min)
      for (let i = 0; i < 101; i++) {
        clientSocket.emit('join-workflow', `workflow-${i}`);
      }

      // Check if rate limit error was received
      setTimeout(() => {
        expect(errorReceived).toBe(true);
        done();
      }, 1000);
    }, 10000); // Increase timeout for this test
  });
});
