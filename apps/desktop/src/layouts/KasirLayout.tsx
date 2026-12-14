import React from 'react';
import { User } from '../features/auth/types';
import './layout.css';
import './kasir-layout.css';

export type KasirTab = 'pos' | 'sales';

interface KasirLayoutProps {
  currentTab: KasirTab;
  onTabChange: (tab: KasirTab) => void;
  onLogout: () => void;
  onChangePassword: () => void;
  user: User;
  children: React.ReactNode;
}

export const KasirLayout: React.FC<KasirLayoutProps> = ({
  currentTab,
  onTabChange,
  onLogout,
  onChangePassword,
  user,
  children,
}) => {
  const getInitials = (name?: string) => {
    if (!name) return 'K';
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const getBreadcrumbTitle = () =>
    currentTab === 'pos' ? 'Transaksi Baru (POS)' : 'Riwayat Penjualan';

  return (
    <div className="app-layout kasir-layout">
      <aside className="app-sidebar kasir-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo kasir-logo">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
          <div>
            <h2 className="sidebar-app-name">Aplikasi Kasir</h2>
            <p className="sidebar-app-sub">Penjualan & POS</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <span className="nav-section-title">Menu Kasir</span>

          <button
            type="button"
            className={`nav-item ${currentTab === 'pos' ? 'active' : ''}`}
            onClick={() => onTabChange('pos')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" />
            </svg>
            <span>Transaksi Baru</span>
          </button>

          <button
            type="button"
            className={`nav-item ${currentTab === 'sales' ? 'active' : ''}`}
            onClick={() => onTabChange('sales')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <span>Riwayat Penjualan</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">{getInitials(user.name || user.username)}</div>
            <div className="user-details">
              <p className="user-name">{user.name || user.username || 'User'}</p>
              <span className="user-role-badge kasir-role-badge">{user.role || 'admin_kasir'}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-change-password"
            onClick={onChangePassword}
            title="Ganti password akun"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="18" height="11" x="3" y="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Ganti Password</span>
          </button>

          <button type="button" className="btn-logout" onClick={onLogout} title="Keluar dari akun">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Keluar (Logout)</span>
          </button>
        </div>
      </aside>

      <main className="app-main">
        <header className="app-topbar">
          <div className="topbar-breadcrumb">
            <span>Aplikasi Kasir</span>
            <span>/</span>
            <strong>{getBreadcrumbTitle()}</strong>
          </div>
          <div className="topbar-right-meta">
            {new Date().toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        </header>

        <div className="app-content">{children}</div>
      </main>
    </div>
  );
};
