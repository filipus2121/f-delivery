import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, CartProvider, NotifProvider, SocketProvider, ToastProvider, useAuth } from './context';
import { BottomNav } from './components/nav';
import { Spinner } from './components/ui';
import type { Role } from './types';

import Login from './pages/Login';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import WalletPage from './pages/Wallet';

import Home from './pages/customer/Home';
import StorePage from './pages/customer/StorePage';
import CartPage from './pages/customer/CartPage';
import Checkout from './pages/customer/Checkout';
import Orders from './pages/customer/Orders';
import OrderDetail from './pages/customer/OrderDetail';

import CourierFeed from './pages/courier/Feed';
import CourierOrders from './pages/courier/Orders';
import CourierStats from './pages/courier/Stats';

import CompanyOrders from './pages/company/Orders';
import CompanyStores from './pages/company/Stores';
import CompanyStoreEdit from './pages/company/StoreEdit';
import CompanyStats from './pages/company/Stats';

import AdminUsers from './pages/admin/Users';
import AdminRequests from './pages/admin/Requests';
import AdminOrders from './pages/admin/Orders';
import AdminWallets from './pages/admin/Wallets';
import AdminOrderDetail from './pages/admin/OrderDetail';

const HOME_BY_ROLE: Record<Role, string> = {
  customer: '/',
  courier: '/courier',
  company: '/company/orders',
  admin: '/admin',
};

function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Spinner label="Загружаем..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
  return <>{children}</>;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Shell({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  return (
    <div className="mx-auto min-h-dvh max-w-2xl pb-20">
      {children}
      {ready && user && <BottomNav />}
    </div>
  );
}

function Root() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="grid min-h-dvh place-items-center"><Spinner label="F.Доставка загружается..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <SocketProvider>
          <NotifProvider>
            <CartProvider>
              <HashRouter>
                <ScrollTop />
                <Shell>
                  <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/" element={<RequireRole roles={['customer']}><Home /></RequireRole>} />
                    <Route path="/store/:id" element={<RequireRole roles={['customer']}><StorePage /></RequireRole>} />
                    <Route path="/cart" element={<RequireRole roles={['customer']}><CartPage /></RequireRole>} />
                    <Route path="/checkout" element={<RequireRole roles={['customer']}><Checkout /></RequireRole>} />
                    <Route path="/orders" element={<RequireRole roles={['customer']}><Orders /></RequireRole>} />
                    <Route path="/orders/:id" element={<RequireRole roles={['customer', 'admin']}><OrderDetail /></RequireRole>} />

                    <Route path="/courier" element={<RequireRole roles={['courier']}><CourierFeed /></RequireRole>} />
                    <Route path="/courier/orders" element={<RequireRole roles={['courier']}><CourierOrders /></RequireRole>} />
                    <Route path="/courier/stats" element={<RequireRole roles={['courier']}><CourierStats /></RequireRole>} />

                    <Route path="/company/orders" element={<RequireRole roles={['company']}><CompanyOrders /></RequireRole>} />
                    <Route path="/company/stores" element={<RequireRole roles={['company']}><CompanyStores /></RequireRole>} />
                    <Route path="/company/stores/:id" element={<RequireRole roles={['company']}><CompanyStoreEdit /></RequireRole>} />
                    <Route path="/company/stats" element={<RequireRole roles={['company']}><CompanyStats /></RequireRole>} />

                    <Route path="/admin" element={<RequireRole roles={['admin']}><AdminUsers /></RequireRole>} />
                    <Route path="/admin/requests" element={<RequireRole roles={['admin']}><AdminRequests /></RequireRole>} />
                    <Route path="/admin/orders" element={<RequireRole roles={['admin']}><AdminOrders /></RequireRole>} />
                    <Route path="/admin/orders/:id" element={<RequireRole roles={['admin']}><AdminOrderDetail /></RequireRole>} />
                    <Route path="/admin/wallets" element={<RequireRole roles={['admin']}><AdminWallets /></RequireRole>} />

                    <Route path="/wallet" element={<RequireRole roles={['customer', 'courier', 'company', 'admin']}><WalletPage /></RequireRole>} />
                    <Route path="/profile" element={<RequireRole roles={['customer', 'courier', 'company', 'admin']}><Profile /></RequireRole>} />
                    <Route path="/notifications" element={<RequireRole roles={['customer', 'courier', 'company', 'admin']}><Notifications /></RequireRole>} />
                    <Route path="*" element={<Root />} />
                  </Routes>
                </Shell>
              </HashRouter>
            </CartProvider>
          </NotifProvider>
        </SocketProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
