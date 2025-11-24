# Tasks / Subtasks

- [ ] Task 1: Create Fulfillment Preparation Backend Service (AC: 1, 3)
  - [ ] Add `prepareFulfillment()` method to Order Service to validate order completeness
  - [ ] Implement fulfillment checklist validation (all allocated straps exist, status checks)
  - [ ] Create `generatePackingList()` function to produce packing list with strap serials
  - [ ] Add GET `/orders/{id}/packing-list` endpoint in order controller
  - [ ] Write unit tests for fulfillment preparation service methods

- [ ] Task 2: Implement Shipping Information Capture Backend (AC: 2, 4, 5)
  - [ ] Add `processShipping()` method to Order Service with transaction support
  - [ ] Implement shipping information validation (carrier, tracking number, cost)
  - [ ] Update order status from 'ReadyToShip' to 'Shipped' atomically
  - [ ] Trigger inventory removal from available stock upon shipping confirmation
  - [ ] Create POST `/orders/{id}/ship` endpoint in order controller
  - [ ] Write unit tests for shipping processing with transaction rollback scenarios

- [ ] Task 3: Build Fulfillment UI Components (AC: 1, 2, 3)
  - [ ] Create `FulfillmentChecklist.tsx` component in `apps/web/src/components/orders/`
  - [ ] Build `ShippingInfoForm.tsx` with React Hook Form and Zod validation
  - [ ] Implement `PackingListViewer.tsx` component with print/download capabilities
  - [ ] Add fulfillment action button to order detail page
  - [ ] Write unit tests for fulfillment UI components

- [ ] Task 4: Implement Inventory Removal Logic (AC: 5)
  - [ ] Create `removeShippedInventory()` helper in Inventory Service
  - [ ] Update strap status from 'Complete' to 'Shipped' within transaction
  - [ ] Log inventory adjustment records for audit trail
  - [ ] Broadcast WebSocket event for inventory updates
  - [ ] Write unit tests for inventory removal with transaction safety

- [ ] Task 5: Create Customer Notification Infrastructure (AC: 6)
  - [ ] Design email template for shipping confirmation (HTML + text versions)
  - [ ] Create `prepareShippingNotification()` method in Order Service
  - [ ] Add notification payload to shipping response (email ready for future integration)
  - [ ] Store notification preparation timestamp in order record
  - [ ] Write unit tests for notification payload generation

- [ ] Task 6: Build Fulfillment Metrics Dashboard (AC: 7)
  - [ ] Create `getFulfillmentMetrics()` service method for performance tracking
  - [ ] Implement metrics calculation (avg time to ship, orders fulfilled per day, etc.)
  - [ ] Add GET `/orders/metrics/fulfillment` endpoint
  - [ ] Build `FulfillmentMetrics.tsx` dashboard component with Recharts
  - [ ] Write unit tests for metrics calculation logic

- [ ] Task 7: Integration Testing for Fulfillment Workflow
  - [ ] Write integration test for complete fulfillment flow (preparation → shipping → inventory removal)
  - [ ] Test error scenarios (partial allocation, invalid tracking, concurrent updates)
  - [ ] Validate WebSocket events are broadcast correctly
  - [ ] Test transaction rollback on fulfillment failures
