# Testing

## Test File Locations

### Backend Tests

**Unit Tests:**
- `apps/api/tests/unit/services/standing-inventory.service.test.ts` - Standing inventory business logic tests
- Extend `apps/api/tests/unit/services/strap.service.test.ts` - Add tests for auto-increment on completion

**Integration Tests:**
- `apps/api/tests/integration/api/standing-inventory.test.ts` - API endpoint integration tests

### Frontend Tests

**Component Tests:**
- `apps/web/tests/unit/components/production/StandingInventoryCard.test.tsx` - Inventory card component tests
- `apps/web/tests/unit/components/production/InventoryAdjustmentModal.test.tsx` - Edit modal component tests
- `apps/web/tests/unit/components/production/StandingInventorySection.test.tsx` - Section container tests

**E2E Tests:**
- `apps/web/tests/e2e/production-consolidation.spec.ts` - End-to-end workflow for production page changes

## Testing Standards

### Backend Testing (Jest)

**Test Structure:**
```typescript
describe('StandingInventoryService', () => {
  describe('getAll', () => {
    it('should return all active standing inventory items', async () => {
      // Arrange
      const mockInventory = [/* mock data */];
      prisma.standingInventory.findMany.mockResolvedValue(mockInventory);

      // Act
      const result = await service.getAll();

      // Assert
      expect(result).toEqual(mockInventory);
      expect(prisma.standingInventory.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: { workflow: true }
      });
    });
  });

  describe('autoIncrementOnCompletion', () => {
    it('should increment TOTAL mode inventory when strap completed', async () => {
      // Test auto-increment logic
    });

    it('should increment PER_SIZE mode inventory matching strap size', async () => {
      // Test size-specific increment
    });

    it('should skip increment if no matching inventory found', async () => {
      // Test graceful handling of missing inventory target
    });

    it('should skip increment if workflow status is not Published', async () => {
      // Test Published filter
    });
  });
});
```

[Source: docs/architecture/tech-stack.md - Jest 29.7+ for backend testing]

### Frontend Testing (Vitest + Testing Library)

**Test Structure:**
```typescript
describe('StandingInventoryCard', () => {
  it('should display count in format "8/12"', () => {
    render(<StandingInventoryCard inventory={{ currentCount: 8, targetCount: 12 }} />);
    expect(screen.getByText('8 / 12')).toBeInTheDocument();
  });

  it('should show dark red color for 0% fill', () => {
    const { container } = render(<StandingInventoryCard inventory={{ currentCount: 0, targetCount: 12 }} />);
    const progressBar = container.querySelector('.MuiLinearProgress-bar');
    expect(progressBar).toHaveStyle({ backgroundColor: '#8B0000' });
  });

  it('should show bold green color for 100% fill', () => {
    const { container } = render(<StandingInventoryCard inventory={{ currentCount: 12, targetCount: 12 }} />);
    const progressBar = container.querySelector('.MuiLinearProgress-bar');
    expect(progressBar).toHaveStyle({ backgroundColor: '#00AA00' });
  });

  it('should show Edit button only for Engineer role', () => {
    const { rerender } = render(
      <AuthContext.Provider value={{ user: { role: 'Engineer' } }}>
        <StandingInventoryCard inventory={mockInventory} />
      </AuthContext.Provider>
    );
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();

    rerender(
      <AuthContext.Provider value={{ user: { role: 'Technician' } }}>
        <StandingInventoryCard inventory={mockInventory} />
      </AuthContext.Provider>
    );
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
  });
});
```

[Source: docs/architecture/tech-stack.md - Vitest 1.2+ and Testing Library for frontend]

### E2E Testing (Playwright)

**Test Structure:**
```typescript
test.describe('Production Page Consolidation', () => {
  test('should return 404 when visiting /workflows', async ({ page }) => {
    await page.goto('/workflows');
    // Expect redirect to / or 404 page
    await expect(page).toHaveURL('/');
  });

  test('should show only Published workflows on Production page', async ({ page }) => {
    await page.goto('/production');
    await expect(page.getByText('Production')).toBeVisible();

    // Verify only Published workflows appear
    const workflowCards = page.locator('[data-testid^="workflow-card-"]');
    for (const card of await workflowCards.all()) {
      await expect(card.locator('[data-status="Published"]')).toBeVisible();
    }
  });

  test('should allow Engineer to edit standing inventory', async ({ page }) => {
    // Login as Engineer
    await loginAs(page, 'engineer@example.com');
    await page.goto('/production');

    // Find standing inventory card
    const inventoryCard = page.locator('[data-testid="standing-inventory-card"]').first();
    await inventoryCard.locator('button:has-text("Edit")').click();

    // Fill modal
    await page.fill('input[name="currentCount"]', '10');
    await page.fill('input[name="targetCount"]', '15');
    await page.click('button:has-text("Save")');

    // Verify update
    await expect(page.getByText('10 / 15')).toBeVisible();
  });

  test('should NOT show Edit button for Technician role', async ({ page }) => {
    await loginAs(page, 'technician@example.com');
    await page.goto('/production');

    const inventoryCard = page.locator('[data-testid="standing-inventory-card"]').first();
    await expect(inventoryCard.locator('button:has-text("Edit")')).not.toBeVisible();
  });
});
```

[Source: docs/architecture/tech-stack.md - Playwright 1.41+ for E2E testing]

---

## Test Coverage Requirements

- Backend unit tests: >80% coverage for standing-inventory.service.ts
- Frontend component tests: 100% coverage for all new components
- E2E tests: Cover all 10 acceptance criteria with at least one test each

---
