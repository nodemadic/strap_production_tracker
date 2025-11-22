# Tasks / Subtasks

- [x] **Task 1: Setup Frontend Project Structure** (AC: 1)
  - [x] Create directory structure: `apps/web/src/{components,pages,hooks,services,stores,styles,utils}`
  - [x] Create `components/common/` directory for shared components
  - [x] Create `pages/{Dashboard,Login}/` directories for main page components
  - [x] Verify TypeScript configuration supports path aliases (@/) for imports
  - [x] Install core dependencies: react-router-dom, @mui/material, zustand, axios

- [x] **Task 2: Implement Authentication Store** (AC: 2, 6)
  - [x] Create `stores/authStore.ts` using Zustand
  - [x] Implement state: user, token, isAuthenticated
  - [x] Implement actions: login(email, password), logout(), refreshToken()
  - [x] Store access token in memory only (not localStorage per security requirements)
  - [x] Add JWT token to Axios interceptors in API client
  - [x] Handle 401 responses by attempting token refresh or logout

- [x] **Task 3: Create API Client and Auth Service** (AC: 2)
  - [x] Create `services/api/client.ts` with Axios instance
  - [x] Configure base URL from environment variable (VITE_API_URL)
  - [x] Add request interceptor for JWT Bearer token
  - [x] Add response interceptor for error handling and token refresh
  - [x] Create `services/api/authService.ts` with login/logout methods
  - [x] Implement login POST to `/auth/login` endpoint
  - [x] Implement logout logic clearing auth store and redirecting to login

- [x] **Task 4: Build Login Page Component** (AC: 2)
  - [x] Create `pages/Login/LoginPage.tsx` using Material-UI components
  - [x] Add form fields: email (TextField), password (TextField type="password")
  - [x] Add form validation using React Hook Form or basic validation
  - [x] Call authService.login() on form submission
  - [x] Display loading state during authentication
  - [x] Display error message on authentication failure
  - [x] Redirect to dashboard on successful login
  - [x] Apply basic styling with Tailwind CSS or MUI styling

- [x] **Task 5: Implement Routing with Protected Routes** (AC: 2, 3, 6)
  - [x] Create `routes/guards/AuthGuard.tsx` component
  - [x] Implement logic: redirect to /login if not authenticated
  - [x] Support optional `requiredRole` prop for role-based access
  - [x] Create `routes/index.tsx` with React Router configuration
  - [x] Define routes: `/login` (public), `/` (protected, dashboard), `/kanban` (protected), `/components` (protected), `/workflows` (protected), `/orders` (protected)
  - [x] Wrap protected routes with AuthGuard component
  - [x] Create placeholder page components for each protected route

- [x] **Task 6: Create Main Layout with Navigation** (AC: 3, 4, 7)
  - [x] Create `routes/layouts/MainLayout.tsx` with MUI AppBar and Drawer
  - [x] Add navigation drawer with menu items: Dashboard, Kanban, Components, Workflows, Orders
  - [x] Implement role-based menu filtering based on user.role from authStore
  - [x] Add logout button in AppBar that calls authStore.logout()
  - [x] Display current user name/role in AppBar
  - [x] Make layout responsive for desktop (min-width: 1280px)
  - [x] Use Material-UI breakpoints and responsive design patterns

- [x] **Task 7: Build Health Status Dashboard** (AC: 5)
  - [x] Create `pages/Dashboard/DashboardPage.tsx`
  - [x] Create `services/api/healthService.ts` to call `/health` endpoint
  - [x] Display system status from health check API response
  - [x] Display API version information
  - [x] Display current timestamp showing live connection
  - [x] Add loading state while fetching health data
  - [x] Add error state if health check fails
  - [x] Style dashboard with Material-UI Cards and Grid components

- [x] **Task 8: Implement Role-Based Access Control** (AC: 4)
  - [x] Define UserRole type in `packages/shared/src/types/user.ts`
  - [x] Create utility function `hasAccess(userRole, requiredRoles)` in shared utils
  - [x] Update navigation menu to conditionally render items based on user role:
    - Dashboard: All roles
    - Kanban: Technician, Engineer, Admin
    - Components: Engineer, Admin
    - Workflows: Engineer, Admin
    - Orders: OrderManagement, Admin
  - [x] Apply role filtering in MainLayout navigation rendering

- [x] **Task 9: Write Frontend Tests** (AC: All)
  - [x] Setup Vitest configuration at `apps/web/tests/setup.ts`
  - [x] Write unit test for authStore: login action, logout action, token storage
  - [x] Write unit test for AuthGuard: redirects when not authenticated, allows when authenticated
  - [x] Write unit test for role-based menu filtering logic
  - [x] Write integration test for Login page: form submission, error display
  - [x] Write integration test for routing: protected route access, redirection
  - [x] Ensure all tests pass with `npm run test` in apps/web
