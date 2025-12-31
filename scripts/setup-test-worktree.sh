#!/bin/bash
# Story 6.7: Test Worktree Setup Script
# Creates an isolated git worktree for parallel test development

set -e

WORKTREE_PATH="../strap-test-worktree"
BRANCH_NAME="${1:-feature/6.7-unit-tests}"

echo "=========================================="
echo "  Test Worktree Setup Script"
echo "  Story 6.7: Unit Test Suite Enhancement"
echo "=========================================="

# Check if we're in a git repository
if ! git rev-parse --git-dir > /dev/null 2>&1; then
    echo "Error: Not in a git repository"
    exit 1
fi

# Check if worktree already exists
if [ -d "$WORKTREE_PATH" ]; then
    echo "Warning: Worktree already exists at $WORKTREE_PATH"
    read -p "Do you want to remove and recreate it? (y/N) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo "Removing existing worktree..."
        git worktree remove "$WORKTREE_PATH" --force 2>/dev/null || rm -rf "$WORKTREE_PATH"
    else
        echo "Aborting setup."
        exit 1
    fi
fi

# Create the branch if it doesn't exist
if ! git show-ref --verify --quiet "refs/heads/$BRANCH_NAME"; then
    echo "Creating branch: $BRANCH_NAME"
    git branch "$BRANCH_NAME"
fi

# Create the worktree
echo "Creating worktree at: $WORKTREE_PATH"
git worktree add "$WORKTREE_PATH" "$BRANCH_NAME"

# Copy .env files with test worktree overrides
echo "Setting up environment files..."
cd "$WORKTREE_PATH"

# Create test worktree .env for API if main .env exists
if [ -f "../strap_production_tracker/apps/api/.env" ]; then
    cp "../strap_production_tracker/apps/api/.env" "apps/api/.env"
    # Override test-specific values
    sed -i.bak 's|DATABASE_URL=.*|DATABASE_URL=file:/app/data/test-strap-db.sqlite|' apps/api/.env 2>/dev/null || true
    rm -f apps/api/.env.bak
fi

echo ""
echo "=========================================="
echo "  Setup Complete!"
echo "=========================================="
echo ""
echo "Test Worktree Location: $WORKTREE_PATH"
echo "Branch: $BRANCH_NAME"
echo ""
echo "Port Configuration:"
echo "  - API:       http://localhost:3100"
echo "  - WebSocket: ws://localhost:3101"
echo "  - Web:       http://localhost:5273"
echo ""
echo "Next Steps:"
echo "  1. cd $WORKTREE_PATH"
echo "  2. docker-compose -f docker/dev/docker-compose.test-worktree.yml up -d --build"
echo "  3. Run tests: docker exec strap-test-api npm run test:unit:api"
echo ""
echo "To remove worktree when done:"
echo "  git worktree remove $WORKTREE_PATH"
echo ""
