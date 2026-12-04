import { useCallback, useEffect, useState } from 'react';
import { LoginPage } from './features/auth/LoginPage';
import { authService } from './features/auth/authService';
import { ChangePasswordModal } from './features/auth/ChangePasswordModal';
import { User } from './features/auth/types';
import { setUnauthorizedHandler } from './services/apiClient';
import { LoadingState } from './components/ui/LoadingState';
import { MainLayout } from './layouts/MainLayout';
import { CategoryPage } from './features/master-data/categories/CategoryPage';
import { ItemPage } from './features/master-data/items/ItemPage';
import { StockTransactionPage } from './features/inventory/StockTransactionPage';
import { StockMovementPage } from './features/inventory/StockMovementPage';
import { StockOpnamePage } from './features/inventory/StockOpnamePage';
import { ReportPage } from './features/reports/ReportPage';
import { DashboardOverview } from './features/dashboard/DashboardOverview';
import './design-tokens.css';
import './components/ui-components.css';
import './App.css';
import { ToastProvider } from './components/ui/toast/ToastContext';
import { ToastContainer } from './components/ui/toast/ToastContainer';

type AppTab =
  | 'dashboard'
  | 'categories'
  | 'items'
  | 'transactions'
  | 'movements'
  | 'opnames'
  | 'reports';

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
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentTab, setCurrentTab] = useState<AppTab>('dashboard');

  const clearSessionState = useCallback(() => {
    setCurrentUser(null);
    setIsAuthenticated(false);
    setCurrentTab('dashboard');
    setIsPasswordModalOpen(false);
  }, []);

  const handleEnterApp = useCallback((user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    setIsRestoring(false);
    setLoginNotice(null);
    setCurrentTab('dashboard');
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

  return (
    <ToastProvider>
      <MainLayout
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        onLogout={handleLogoutClick}
        onChangePassword={() => setIsPasswordModalOpen(true)}
        user={currentUser}
      >
        {currentTab === 'dashboard' && (
          <DashboardOverview
            user={currentUser}
            onNavigateToCategories={() => setCurrentTab('categories')}
            onNavigateToItems={() => setCurrentTab('items')}
            onNavigateToTransactions={() => setCurrentTab('transactions')}
          />
        )}
        {currentTab === 'categories' && <CategoryPage />}
        {currentTab === 'items' && <ItemPage />}
        {currentTab === 'transactions' && <StockTransactionPage />}
        {currentTab === 'movements' && <StockMovementPage />}
        {currentTab === 'opnames' && <StockOpnamePage />}
        {currentTab === 'reports' && <ReportPage />}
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
