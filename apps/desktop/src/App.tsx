import { useCallback, useEffect, useState } from 'react';
import { LoginPage } from './features/auth/LoginPage';
import { authService } from './features/auth/authService';
import { ChangePasswordModal } from './features/auth/ChangePasswordModal';
import { User } from './features/auth/types';
import { setForbiddenHandler, setUnauthorizedHandler } from './services/apiClient';
import { LoadingState } from './components/ui/LoadingState';
import { MainLayout } from './layouts/MainLayout';
import { KasirLayout, type KasirTab } from './layouts/KasirLayout';
import { CategoryPage } from './features/master-data/categories/CategoryPage';
import { ItemPage } from './features/master-data/items/ItemPage';
import { StockTransactionPage } from './features/inventory/StockTransactionPage';
import { StockMovementPage } from './features/inventory/StockMovementPage';
import { StockOpnamePage } from './features/inventory/StockOpnamePage';
import { ReportPage } from './features/reports/ReportPage';
import { DashboardOverview } from './features/dashboard/DashboardOverview';
import { KasirPosPage } from './features/kasir/KasirPosPage';
import { KasirSalesHistoryPage } from './features/kasir/KasirSalesHistoryPage';
import './design-tokens.css';
import './components/ui-components.css';
import './App.css';
import { ToastProvider } from './components/ui/toast/ToastContext';
import { ToastContainer } from './components/ui/toast/ToastContainer';

type GudangTab =
  | 'dashboard'
  | 'categories'
  | 'items'
  | 'transactions'
  | 'movements'
  | 'opnames'
  | 'reports';

function isKasirRole(role: string | undefined): boolean {
  return role === 'admin_kasir';
}

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() =>
    authService.getStoredUser()
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(authService.getStoredUser() && authService.getStoredToken())
  );
  const [isRestoring, setIsRestoring] = useState(() =>
    Boolean(authService.getStoredToken())
  );
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [gudangTab, setGudangTab] = useState<GudangTab>('dashboard');
  const [kasirTab, setKasirTab] = useState<KasirTab>('pos');

  const clearSessionState = useCallback(() => {
    setCurrentUser(null);
    setIsAuthenticated(false);
    setGudangTab('dashboard');
    setKasirTab('pos');
    setIsPasswordModalOpen(false);
  }, []);

  const handleEnterApp = useCallback((user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    setIsRestoring(false);
    setLoginNotice(null);
    setGudangTab('dashboard');
    setKasirTab('pos');
  }, []);

  const handleLogout = useCallback(async () => {
    await authService.logout();
    clearSessionState();
    setLoginNotice(null);
  }, [clearSessionState]);

  const handleLogoutClick = useCallback(() => {
    void handleLogout();
  }, [handleLogout]);

  const handleSessionExpired = useCallback(() => {
    authService.clearLocalSession();
    clearSessionState();
    setLoginNotice(null);
  }, [clearSessionState]);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  useEffect(() => {
    setForbiddenHandler((message) => setGlobalError(message));
    return () => setForbiddenHandler(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!authService.getStoredToken()) {
      setIsRestoring(false);
      return;
    }

    void (async () => {
      const user = await authService.getCurrentUser();
      if (cancelled) return;

      if (user) {
        setCurrentUser(user);
        setIsAuthenticated(true);
      } else {
        clearSessionState();
      }
      setIsRestoring(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSessionState]);

  const handlePasswordChanged = useCallback(
    (message: string) => {
      // Server mencabut semua token setelah password diubah.
      authService.clearLocalSession();
      clearSessionState();
      setLoginNotice(message);
    },
    [clearSessionState]
  );

  if (isRestoring) {
    return (
      <div className="app-restoring">
        <LoadingState message="Memverifikasi sesi..." />
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <LoginPage onEnterApp={handleEnterApp} notice={loginNotice} />;
  }

  if (isKasirRole(currentUser.role)) {
    return (
      <>
        <KasirLayout
          currentTab={kasirTab}
          onTabChange={setKasirTab}
          onLogout={handleLogoutClick}
          onChangePassword={() => setIsPasswordModalOpen(true)}
          user={currentUser}
        >
          {globalError && (
            <div className="alert-banner" style={{ margin: '0 0 1rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
              <span>{globalError}</span>
              <button type="button" className="alert-close" onClick={() => setGlobalError(null)}>&times;</button>
            </div>
          )}
          {kasirTab === 'pos' && <KasirPosPage onSaleCreated={() => { /* history refreshes on open */ }} />}
          {kasirTab === 'sales' && <KasirSalesHistoryPage />}
        </KasirLayout>

        {isPasswordModalOpen && (
          <ChangePasswordModal
            user={currentUser}
            onClose={() => setIsPasswordModalOpen(false)}
            onSuccess={handlePasswordChanged}
          />
        )}
      </>
    );
  }

  return (
    <ToastProvider>
      <MainLayout
        currentTab={gudangTab}
        onTabChange={setGudangTab}
        onLogout={handleLogoutClick}
        onChangePassword={() => setIsPasswordModalOpen(true)}
        user={currentUser}
      >
        {globalError && (
          <div className="alert-banner" style={{ margin: '0 0 1rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
            <span>{globalError}</span>
            <button type="button" className="alert-close" onClick={() => setGlobalError(null)}>&times;</button>
          </div>
        )}
        {gudangTab === 'dashboard' && (
          <DashboardOverview
            user={currentUser}
            onNavigateToCategories={() => setGudangTab('categories')}
            onNavigateToItems={() => setGudangTab('items')}
            onNavigateToTransactions={() => setGudangTab('transactions')}
          />
        )}
        {gudangTab === 'categories' && <CategoryPage />}
        {gudangTab === 'items' && <ItemPage />}
        {gudangTab === 'transactions' && <StockTransactionPage />}
        {gudangTab === 'movements' && <StockMovementPage />}
        {gudangTab === 'opnames' && <StockOpnamePage />}
        {gudangTab === 'reports' && <ReportPage />}
      </MainLayout>

      {isPasswordModalOpen && (
        <ChangePasswordModal
          user={currentUser}
          onClose={() => setIsPasswordModalOpen(false)}
          onSuccess={handlePasswordChanged}
        />
      )}

      <ToastContainer />
    </ToastProvider>
  );
}

export default App;
