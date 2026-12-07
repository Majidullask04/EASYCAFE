import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './lib/auth';
import { AppShell } from './components/layout/AppShell';
import { LoginPage, RegisterPage } from './pages/auth';
import { OverviewPage } from './pages/OverviewPage';
import { KdsPage } from './pages/KdsPage';
import { PosPage } from './pages/PosPage';
import { MenuPage } from './pages/MenuPage';
import { TablesPage } from './pages/TablesPage';
import { InventoryPage } from './pages/InventoryPage';
import { CustomersPage } from './pages/CustomersPage';
import { SettingsPage } from './pages/SettingsPage';
import { CustomerMenuPage, CustomerOrderPage } from './pages/customer/CustomerApp';

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-md bg-espresso">
          <span className="size-2 animate-pulse rounded-full bg-amber" />
        </span>
        <p className="text-[13px] font-semibold text-muted">Opening the cafe…</p>
      </div>
    </div>
  );
}

function RequireAuth({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/overview" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Public customer QR app — no staff session required */}
      <Route path="/t/:cafeSlug/:tableToken" element={<CustomerMenuPage />} />
      <Route path="/t/:cafeSlug/:tableToken/order/:orderId" element={<CustomerOrderPage />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/overview" replace />} />
        <Route path="/overview" element={<OverviewPage />} />
        <Route path="/orders" element={<KdsPage />} />
        <Route
          path="/pos"
          element={
            <RequireAuth roles={['OWNER', 'MANAGER', 'CASHIER']}>
              <PosPage />
            </RequireAuth>
          }
        />
        <Route path="/menu" element={<MenuPage />} />
        <Route
          path="/tables"
          element={
            <RequireAuth roles={['OWNER', 'MANAGER', 'CASHIER']}>
              <TablesPage />
            </RequireAuth>
          }
        />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route
          path="/settings"
          element={
            <RequireAuth roles={['OWNER', 'MANAGER']}>
              <SettingsPage />
            </RequireAuth>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}
