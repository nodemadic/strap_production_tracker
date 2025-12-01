import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Button,
  Divider,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ViewKanbanIcon from '@mui/icons-material/ViewKanban';
import CategoryIcon from '@mui/icons-material/Category';
import InventoryIcon from '@mui/icons-material/Inventory';
import FlashOnIcon from '@mui/icons-material/FlashOn';
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import SearchIcon from '@mui/icons-material/Search';
import FactoryIcon from '@mui/icons-material/Factory';
import LogoutIcon from '@mui/icons-material/Logout';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import { useAuthStore } from '@/stores/authStore';
import { authService } from '@/services/api/authService';
import { DevBadge } from '@/components/common/DevBadge';
import type { UserRole } from '@shared/types';

const DRAWER_WIDTH = 240;

interface MenuItem {
  label: string;
  path?: string;
  icon: React.ReactNode;
  allowedRoles: UserRole[];
  children?: MenuItem[];
}

const menuItems: MenuItem[] = [
  {
    label: 'Completed Straps',
    path: '/',
    icon: <DashboardIcon />,
    allowedRoles: ['Engineer', 'OrderManagement', 'Technician', 'Admin'],
    children: [
      {
        label: 'Search Straps',
        path: '/search',
        icon: <SearchIcon />,
        allowedRoles: ['Technician', 'Engineer', 'OrderManagement', 'Admin'],
      },
      {
        label: 'Signed-Out Straps',
        path: '/signed-out-straps',
        icon: <ExitToAppIcon />,
        allowedRoles: ['Technician', 'Engineer', 'OrderManagement', 'Admin'],
      },
    ],
  },
  {
    label: 'Production',
    path: '/production',
    icon: <ViewKanbanIcon />,
    allowedRoles: ['Technician', 'Engineer', 'OrderManagement', 'Admin'],
    children: [
      {
        label: 'Product Lines',
        path: '/product-lines',
        icon: <FactoryIcon />,
        allowedRoles: ['Technician', 'Engineer', 'OrderManagement', 'Admin'],
      },
      {
        label: 'Workflow Library',
        path: '/workflows/library',
        icon: <LibraryBooksIcon />,
        allowedRoles: ['Engineer', 'Admin'],
      },
      {
        label: 'Components',
        path: '/components',
        icon: <CategoryIcon />,
        allowedRoles: ['Engineer', 'Admin'],
      },
      {
        label: 'PCB Flashing',
        path: '/inventory/pcb-flashing',
        icon: <FlashOnIcon />,
        allowedRoles: ['Engineer', 'Admin'],
      },
    ],
  },
  {
    label: 'Orders',
    path: '/orders',
    icon: <ShoppingCartIcon />,
    allowedRoles: ['OrderManagement', 'Admin'],
  },
];

export const MainLayout = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleNavigation = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    authService.logout();
  };

  // Filter menu items based on user role
  const filterByRole = (items: MenuItem[]): MenuItem[] => {
    return items
      .filter((item) => (user ? item.allowedRoles.includes(user.role) : false))
      .map((item) => ({
        ...item,
        children: item.children ? filterByRole(item.children) : undefined,
      }))
      .filter((item) => !item.children || item.children.length > 0 || item.path);
  };

  const visibleMenuItems = filterByRole(menuItems);

  const renderMenuItem = (item: MenuItem, nested = false) => (
    <ListItem key={item.path || item.label} disablePadding>
      <ListItemButton
        onClick={() => item.path && handleNavigation(item.path)}
        sx={{ pl: nested ? 4 : 2 }}
      >
        <ListItemIcon sx={{ minWidth: nested ? 36 : 40 }}>{item.icon}</ListItemIcon>
        <ListItemText
          primary={item.label}
          primaryTypographyProps={{
            fontSize: nested ? '0.875rem' : '1rem',
          }}
        />
      </ListItemButton>
    </ListItem>
  );

  const drawer = (
    <Box>
      <Toolbar>
        <Typography variant="h6" noWrap component="div">
          Strap Tracker
        </Typography>
      </Toolbar>
      <Divider />
      <List>
        {visibleMenuItems.map((item) => (
          <Box key={item.path || item.label}>
            {renderMenuItem(item)}
            {item.children?.map((child) => renderMenuItem(child, true))}
          </Box>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { sm: `${DRAWER_WIDTH}px` },
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            {user?.name || 'User'} ({user?.role})
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <DevBadge />
            <Button color="inherit" startIcon={<LogoutIcon />} onClick={handleLogout}>
              Logout
            </Button>
          </Box>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{ width: { sm: DRAWER_WIDTH }, flexShrink: { sm: 0 } }}
        aria-label="navigation menu"
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better mobile performance
          }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 0,
          width: { sm: `calc(100% - ${DRAWER_WIDTH}px)` },
        }}
      >
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
};
