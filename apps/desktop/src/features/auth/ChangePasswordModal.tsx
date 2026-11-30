import React, { useState } from 'react';
import { authService } from './authService';
import { getErrorMessage } from '../../services/apiClient';
import { Spinner } from '../../components/ui/Spinner';
import type { User } from './types';
import './password-modal.css';

interface ChangePasswordModalProps {
  user: User;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  user,
  onClose,
  onSuccess,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClose = () => {
    if (!isLoading) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentPassword.trim() || !newPassword || !confirmation) {
      setErrorMessage('Semua field wajib diisi.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmation) {
      setErrorMessage('Konfirmasi password tidak cocok.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await authService.changePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmation,
      });
      onSuccess(response.message || 'Password berhasil diubah. Silakan login kembali.');
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal mengubah password.'));
    } finally {
      setIsLoading(false);
    }
  };

  const passwordType = showPassword ? 'text' : 'password';

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-content password-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title" id="password-modal-title">
            Ganti Password
          </h3>
          <button
            type="button"
            className="modal-close-btn"
            onClick={handleClose}
            disabled={isLoading}
            aria-label="Tutup"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="password-modal__body">
            <p className="password-modal__hint">
              Akun <strong>{user.username}</strong> &middot; Mengubah password akan
              mencabut semua sesi aktif, termasuk sesi ini.
            </p>

            {errorMessage && (
              <div className="password-modal__error" role="alert">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="current-password">
                Password saat ini
              </label>
              <input
                id="current-password"
                className="form-control"
                type={passwordType}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                disabled={isLoading}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="new-password">
                Password baru
              </label>
              <input
                id="new-password"
                className="form-control"
                type={passwordType}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                disabled={isLoading}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-password">
                Konfirmasi password baru
              </label>
              <input
                id="confirm-password"
                className="form-control"
                type={passwordType}
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                disabled={isLoading}
              />
            </div>

            <label className="password-modal__show">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                disabled={isLoading}
              />
              Tampilkan password
            </label>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn-cancel"
              onClick={handleClose}
              disabled={isLoading}
            >
              Batal
            </button>
            <button type="submit" className="btn-primary" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Spinner />
                  Menyimpan...
                </>
              ) : (
                'Simpan Password'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
