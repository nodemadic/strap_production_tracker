# Dev Notes

## Previous Story Insights
From Story 1.4 (Core API Framework):
- API server running at `http://localhost:3000/api/v1`
- Health check endpoint available at `/api/v1/health`
- OpenAPI docs accessible at `/api-docs`
- Standardized error response format with `error.code`, `error.message`, `error.details`, `error.timestamp`, `error.requestId`
- Authentication system implemented in Story 1.3 with JWT tokens
- CORS configured to allow `http://localhost:5173` (Vite dev server)
- Rate limiting: 100 req/min for API, 5 req/15min for auth endpoints

## Tech Stack & Dependencies
[Source: architecture/tech-stack.md#technology-stack-table]
- **Frontend Framework**: React 18.2+
- **Frontend Language**: TypeScript 5.3+
- **Build Tool**: Vite 5.0+ (lightning fast HMR, ESM-based)
- **UI Component Library**: Material-UI (MUI) 5.15+ (industrial aesthetic, comprehensive components)
- **State Management**: Zustand 4.4+ (simpler than Redux, TypeScript-first)
- **Routing**: React Router DOM (not specified in table, but standard for React)
- **HTTP Client**: Axios (via apiClient)
- **Form Handling**: React Hook Form 7.48+ (performant, minimal re-renders)
- **CSS Framework**: Tailwind CSS 3.4+ (utility-first CSS, rapid development)
- **Frontend Testing**: Vitest 1.2+ (fast, ESM-native, Jest-compatible)
- **Validation**: Zod 3.22+ (TypeScript-first, works frontend and backend)

## Project Structure
[Source: architecture/unified-project-structure.md]
```plaintext
apps/web/
├── src/
│   ├── components/        # React components
│   │   └── common/        # Shared components (to be created)
│   ├── pages/             # Page components (to be created)
│   │   ├── Dashboard/
│   │   └── Login/
│   ├── hooks/             # Custom React hooks (to be created)
│   ├── services/          # API service layer (to be created)
│   │   └── api/
│   │       ├── client.ts
│   │       ├── authService.ts
│   │       └── healthService.ts
│   ├── stores/            # Zustand stores (to be created)
│   │   └── authStore.ts
│   ├── routes/            # Route configuration (to be created)
│   │   ├── index.tsx
│   │   ├── guards/
│   │   │   └── AuthGuard.tsx
│   │   └── layouts/
│   │       └── MainLayout.tsx
│   ├── styles/            # Global styles (to be created)
│   ├── utils/             # Utility functions (to be created)
│   ├── App.tsx            # Main app component (exists, needs updating)
│   ├── main.tsx           # Entry point (exists)
│   └── vite-env.d.ts      # Vite types (exists)
├── tests/                 # Test files (to be created)
│   ├── unit/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── stores/
│   ├── integration/
│   └── setup.ts
├── public/                # Static assets
├── index.html             # HTML entry point
├── package.json           # Dependencies
├── tsconfig.json          # TypeScript config
└── vite.config.ts         # Vite configuration
```

## Frontend Architecture Patterns
[Source: architecture/frontend-architecture.md#state-management-architecture]

**State Management with Zustand**:
```typescript
// Example authStore pattern
import { create } from 'zustand';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;

  // Actions
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,

  login: async (email, password) => {
    // Implementation
  },
  logout: () => {
    set({ user: null, token: null, isAuthenticated: false });
  },
  setUser: (user) => set({ user, isAuthenticated: true })
}));
```

**API Client Setup Pattern**:
[Source: architecture/frontend-architecture.md#api-client-setup]
```typescript
// services/api/client.ts
import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired, logout
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);
```

**Protected Route Pattern**:
[Source: architecture/frontend-architecture.md#protected-route-pattern]
```typescript
// routes/guards/AuthGuard.tsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

interface AuthGuardProps {
  requiredRole?: UserRole[];
  fallbackPath?: string;
}

export const AuthGuard: FC<AuthGuardProps> = ({
  requiredRole,
  fallbackPath = '/login'
}) => {
  const { user, isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to={fallbackPath} replace />;
  }

  if (requiredRole && !requiredRole.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};
```

## Data Models
[Source: architecture/data-models.md#user]

**User Model**:
```typescript
interface User {
  id: string;
  email: string;
  name: string;
  role: 'Engineer' | 'OrderManagement' | 'Technician' | 'Admin';
  createdAt: Date;
  lastLoginAt: Date | null;
}
```

## API Specifications
[Source: architecture/api-specification.md#rest-api-specification]

**Authentication Endpoint**:
```yaml
POST /auth/login
Request Body:
  {
    "email": "string (email format)",
    "password": "string"
  }
Response 200:
  {
    "user": User,
    "token": "string (JWT)",
    "refreshToken": "string"
  }
```

**Health Check Endpoint**:
```yaml
GET /api/v1/health
Response 200:
  {
    "status": "string",
    "timestamp": "string (ISO 8601)",
    "version": "string"
  }
```

## Security Requirements
[Source: architecture/security-and-performance.md#security-requirements]

**Frontend Security**:
- **Token Storage**: Access token in memory ONLY (never localStorage or sessionStorage)
- **Refresh Token**: Should be stored in httpOnly cookie (backend sets this)
- **XSS Prevention**: React's automatic escaping, DOMPurify for user-generated content
- **Input Validation**: Use Zod schemas for form validation
- **CSP Headers**: Backend should set appropriate Content Security Policy headers

**Authentication Security**:
- Access token expiry: 15 minutes
- Refresh token expiry: 7 days (httpOnly cookie)
- Session management via Redis on backend (already implemented in Story 1.3)

## Performance Requirements
[Source: architecture/security-and-performance.md#performance-optimization]

**Frontend Performance**:
- **Bundle Size Target**: < 250KB initial JS, < 100KB initial CSS
- **Loading Strategy**: Code splitting by route, lazy loading for modals/heavy components
- **Responsive Design**: Desktop browsers min-width 1280px (as per AC 7)

## Coding Standards
[Source: architecture/coding-standards.md#critical-fullstack-rules]

**CRITICAL RULES**:
- **Type Sharing**: Always define shared types (User, etc.) in `packages/shared/src/types/` and import from there
- **API Calls**: Never make direct HTTP calls - use the service layer (`services/api/`)
- **Environment Variables**: Access only through `import.meta.env.VITE_*`, never hardcode URLs
- **Component Imports**: Use path aliases (`@/`) instead of relative imports (`../../`)
- **State Updates**: Never mutate state directly - use proper Zustand patterns
- **Validation**: Use Zod schemas for all user input (forms)
- **Async Operations**: Always handle loading and error states in UI

**Naming Conventions**:
[Source: architecture/coding-standards.md#naming-conventions]
- Components: PascalCase (`LoginPage.tsx`, `AuthGuard.tsx`)
- Hooks: camelCase with 'use' prefix (`useAuth.ts`)
- Services: camelCase (`authService.ts`)
- Stores: camelCase with 'Store' suffix (`authStore.ts`)

## File Locations
[Source: architecture/unified-project-structure.md]
- **Pages**: `apps/web/src/pages/{PageName}/{PageName}.tsx`
- **Components**: `apps/web/src/components/common/{ComponentName}.tsx`
- **Stores**: `apps/web/src/stores/{storeName}.ts`
- **Services**: `apps/web/src/services/api/{serviceName}.ts`
- **Routes**: `apps/web/src/routes/index.tsx`, `apps/web/src/routes/guards/AuthGuard.tsx`
- **Layouts**: `apps/web/src/routes/layouts/MainLayout.tsx`
- **Shared Types**: `packages/shared/src/types/user.ts` (create if doesn't exist)

## Environment Configuration
[Source: architecture/development-workflow.md#environment-configuration]
Required environment variables for frontend:
- `VITE_API_URL`: API base URL (default: `http://localhost:3000/api/v1`)
- Create `.env.example` in `apps/web/` if it doesn't exist

## Role-Based Navigation Rules
[Source: architecture/data-models.md#user + Epic AC 4]
Navigation menu visibility by role:
- **Dashboard**: All roles (Engineer, OrderManagement, Technician, Admin)
- **Kanban**: Technician, Engineer, Admin
- **Components**: Engineer, Admin
- **Workflows**: Engineer, Admin
- **Orders**: OrderManagement, Admin

## Material-UI Theme Guidance
[Source: architecture/tech-stack.md - "industrial aesthetic matches requirements"]
- Use Material-UI default theme or customize for industrial look
- Recommended color scheme: grays, blues for production environment feel
- Use MUI components: AppBar, Drawer, Card, TextField, Button, Grid, Typography

## Component Organization Best Practices
[Source: architecture/frontend-architecture.md#component-organization]
- Place reusable components in `components/common/`
- Place page-specific components in `pages/{PageName}/components/`
- Use named exports for components
- Add `data-testid` attributes for testing
