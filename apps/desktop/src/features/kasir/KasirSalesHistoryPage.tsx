import React, { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../services/apiClient';
import { LoadingState } from '../../components/ui/LoadingState';
import { saleService } from './saleService';
import type { Sale } from './types';
import '../inventory/transactions.css';
import './kasir.css';

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'object' && value !== null) {
    const r = value as Record<string, unknown>;
    if (Array.isArray(r.data)) return r.data as T[];
  }
  return [];
}

function money(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return '-';
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

function fmtNum(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(n);
}

export const KasirSalesHistoryPage: React.FC = () => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selected, setSelected] = useState<Sale | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchSales = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await saleService.getSales({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        is_cancelled: statusFilter === 'all' ? undefined : statusFilter === 'cancelled',
        per_page: 50,
      });
      setSales(asArray<Sale>(res.data));
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memuat riwayat penjualan.'));
      setSales([]);
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo, statusFilter]);

  useEffect(() => {
    void fetchSales();
  }, [fetchSales]);

  const openDetail = async (id: number) => {
    setIsDetailLoading(true);
    setErrorMessage(null);
    try {
      const res = await saleService.getSale(id);
      setSelected(res.sale);
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memuat detail penjualan.'));
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!selected) return;
    if (!window.confirm(`Batalkan penjualan ${selected.sale_number}? Stok akan dipulihkan.`)) return;
    setIsCancelling(true);
    setErrorMessage(null);
    try {
      const res = await saleService.cancelSale(selected.id);
      setSuccessMessage(res.message || 'Penjualan berhasil dibatalkan.');
      setSelected(res.sale);
      await fetchSales();
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal membatalkan penjualan.'));
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="transactions-page">
      <div className="trx-header">
        <div>
          <h1 className="page-title">Riwayat Penjualan</h1>
          <p className="page-subtitle">Daftar transaksi kasir milik akun ini</p>
        </div>
        <button type="button" className="btn-icon-action" onClick={() => void fetchSales()}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" /></svg>
          <span>Refresh</span>
        </button>
      </div>

      {errorMessage && <div className="alert-banner" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}><span>{errorMessage}</span><button type="button" className="alert-close" onClick={() => setErrorMessage(null)}>&times;</button></div>}
      {successMessage && <div className="alert-banner" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}><span>{successMessage}</span><button type="button" className="alert-close" onClick={() => setSuccessMessage(null)}>&times;</button></div>}

      <div className="trx-filter-bar">
        <div className="trx-filter-group">
          <select className="items-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'cancelled')}>
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#475569' }}>Dari:</span>
            <input type="date" className="date-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: '#475569' }}>Sampai:</span>
            <input type="date" className="date-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="table-card">
        {isLoading ? (
          <LoadingState message="Memuat riwayat penjualan..." />
        ) : sales.length === 0 ? (
          <div className="empty-state"><p style={{ margin: 0 }}>Belum ada penjualan.</p></div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>No. Penjualan</th>
                <th>Waktu</th>
                <th>Total</th>
                <th>Dibayar</th>
                <th>Status</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{s.sale_number}</td>
                  <td>{fmtDate(s.created_at)}</td>
                  <td style={{ fontWeight: 600 }}>{money(s.total_amount)}</td>
                  <td>{money(s.amount_paid)}</td>
                  <td>
                    <span className={`badge-status ${s.is_cancelled ? 'badge-cancelled' : 'badge-confirmed'}`}>
                      {s.is_cancelled ? 'Dibatalkan' : 'Selesai'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button type="button" className="btn-icon-action" onClick={() => void openDetail(s.id)}>Detail</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {(selected || isDetailLoading) && (
        <div className="modal-backdrop" onClick={() => { if (!isCancelling) { setSelected(null); } }}>
          <div className="modal-content" style={{ maxWidth: '760px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Detail Penjualan {selected?.sale_number ? `- ${selected.sale_number}` : ''}</h3>
              <button type="button" className="modal-close-btn" onClick={() => !isCancelling && setSelected(null)}>&times;</button>
            </div>
            {isDetailLoading && !selected ? (
              <LoadingState message="Memuat detail penjualan..." compact />
            ) : selected ? (
              <div className="modal-detail-body">
                <div className="detail-grid">
                  <div><span className="detail-label">Waktu: </span><span className="detail-val">{fmtDate(selected.created_at)}</span></div>
                  <div><span className="detail-label">Kasir: </span><span className="detail-val">{selected.cashier?.name || '-'}</span></div>
                  <div><span className="detail-label">Status: </span><span className={`badge-status ${selected.is_cancelled ? 'badge-cancelled' : 'badge-confirmed'}`}>{selected.is_cancelled ? 'Dibatalkan' : 'Selesai'}</span></div>
                  <div><span className="detail-label">Catatan: </span><span className="detail-val" style={{ fontWeight: 400 }}>{selected.note || '-'}</span></div>
                </div>

                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Barang</th>
                      <th>Qty</th>
                      <th>Harga</th>
                      <th>Subtotal</th>
                      <th>Stok Sebelum / Sesudah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selected.items || []).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.product?.name || '-'}</div>
                          <div style={{ fontSize: '0.75rem', color: '#475569' }}>{item.product?.code || '-'}</div>
                        </td>
                        <td>
                          {fmtNum(item.quantity)} {item.unit_name_snapshot || item.product?.unit || ''}
                          {item.quantity_base !== null && item.quantity_base !== undefined && item.unit_name_snapshot && (
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>= {fmtNum(item.quantity_base)} {item.product?.unit}</div>
                          )}
                        </td>
                        <td>{money(item.unit_price)}</td>
                        <td style={{ fontWeight: 600 }}>{money(item.subtotal)}</td>
                        <td>{fmtNum(item.stock_before)} ? {fmtNum(item.stock_after)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="total-summary-card" style={{ flexDirection: 'column', alignItems: 'flex-end', gap: '0.3rem' }}>
                  <div>Total: <strong>{money(selected.total_amount)}</strong></div>
                  <div>Dibayar: <strong>{money(selected.amount_paid)}</strong></div>
                  <div>Kembalian: <strong>{money(selected.change_amount)}</strong></div>
                </div>

                <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                  <div>
                    {!selected.is_cancelled && (
                      <button type="button" className="btn-danger-outline" onClick={() => void handleCancel()} disabled={isCancelling}>
                        {isCancelling ? 'Membatalkan...' : 'Batalkan Penjualan'}
                      </button>
                    )}
                  </div>
                  <button type="button" className="btn-cancel" onClick={() => setSelected(null)} disabled={isCancelling}>Tutup</button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
