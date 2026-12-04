import React, { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../services/apiClient';
import { LoadingState } from '../../components/ui/LoadingState';
import { Spinner } from '../../components/ui/Spinner';
import { itemService } from '../master-data/items/itemService';
import type { Item } from '../master-data/items/types';
import { stockOpnameService } from './stockOpnameService';
import type { StockOpname, StockOpnameItem, StockOpnameStatus } from './types';
import './transactions.css';
import './movements.css';
import './opname.css';

type StatusFilter = 'all' | StockOpnameStatus;

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.data)) return record.data as T[];
  }
  return [];
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
}

function formatNumber(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(n);
}

function statusBadge(status: StockOpnameStatus) {
  const label = status === 'confirmed' ? 'Dikonfirmasi' : status === 'cancelled' ? 'Dibatalkan' : 'Draft';
  return <span className={`badge-status badge-${status}`}>{label}</span>;
}

export const StockOpnamePage: React.FC = () => {
  const [opnames, setOpnames] = useState<StockOpname[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState<{ current_page: number; last_page: number; from: number | null; to: number | null; total: number }>();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const [products, setProducts] = useState<Item[]>([]);
  const [createDate, setCreateDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [createNote, setCreateNote] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [detail, setDetail] = useState<StockOpname | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [itemEdits, setItemEdits] = useState<Record<number, { physical_stock: string; difference_reason: string }>>({});
  const [isSavingItems, setIsSavingItems] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchOpnames = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await stockOpnameService.getOpnames({
        status: statusFilter === 'all' ? undefined : statusFilter,
        per_page: 15,
        page,
      });
      setOpnames(asArray<StockOpname>(res.data));
      setMeta(res.meta);
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memuat daftar stock opname.'));
      setOpnames([]);
      setMeta(undefined);
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void fetchOpnames();
  }, [fetchOpnames]);

  const openCreate = async () => {
    setIsCreateOpen(true);
    setCreateError(null);
    setCreateDate(new Date().toISOString().split('T')[0]);
    setCreateNote('');
    setSelectedProductIds([]);
    setIsLoadingProducts(true);
    try {
      const res = await itemService.getItems({ per_page: 200, is_active: true });
      setProducts(asArray<Item>(res.data));
    } catch (err: unknown) {
      setCreateError(getErrorMessage(err, 'Gagal memuat daftar barang.'));
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const toggleProduct = (id: number) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (selectedProductIds.length === 0) {
      setCreateError('Pilih minimal 1 barang untuk di-opname.');
      return;
    }
    setIsCreating(true);
    try {
      const res = await stockOpnameService.createOpname({
        opname_date: createDate,
        note: createNote.trim() || undefined,
        items: selectedProductIds.map((product_id) => ({ product_id })),
      });
      setSuccessMessage(res.message || 'Stock opname draft berhasil dibuat.');
      setIsCreateOpen(false);
      setPage(1);
      await fetchOpnames();
    } catch (err: unknown) {
      setCreateError(getErrorMessage(err, 'Gagal membuat stock opname.'));
    } finally {
      setIsCreating(false);
    }
  };

  const loadDetail = useCallback(async (id: number) => {
    setIsDetailLoading(true);
    setDetailError(null);
    try {
      const res = await stockOpnameService.getOpname(id);
      const data = res.data;
      setDetail(data);
      const edits: Record<number, { physical_stock: string; difference_reason: string }> = {};
      for (const item of data.items || []) {
        edits[item.id] = {
          physical_stock:
            item.physical_stock === null || item.physical_stock === undefined
              ? ''
              : String(item.physical_stock),
          difference_reason: item.difference_reason || '',
        };
      }
      setItemEdits(edits);
    } catch (err: unknown) {
      setDetailError(getErrorMessage(err, 'Gagal memuat detail stock opname.'));
      setDetail(null);
    } finally {
      setIsDetailLoading(false);
    }
  }, []);

  const openDetail = (id: number) => {
    setIsDetailOpen(true);
    void loadDetail(id);
  };

  const closeDetail = () => {
    setIsDetailOpen(false);
    setDetail(null);
    setDetailError(null);
  };

  const updateEdit = (itemId: number, patch: Partial<{ physical_stock: string; difference_reason: string }>) => {
    setItemEdits((prev) => ({ ...prev, [itemId]: { ...prev[itemId], ...patch } }));
  };

  const buildItemsPayload = () => {
    const items = (detail?.items || []).map((item) => {
      const edit = itemEdits[item.id];
      const raw = edit?.physical_stock ?? '';
      const trimmed = raw.trim();
      const physical_stock = trimmed === '' ? null : Number(trimmed);
      return {
        id: item.id,
        physical_stock,
        difference_reason: edit?.difference_reason?.trim() || null,
      };
    });
    return { items };
  };

  const handleSaveItems = async () => {
    if (!detail) return;
    setDetailError(null);
    const payload = buildItemsPayload();
    for (const item of payload.items) {
      if (item.physical_stock !== null && (!Number.isFinite(item.physical_stock) || item.physical_stock < 0)) {
        setDetailError('Stok fisik harus berupa angka >= 0, atau kosongkan jika belum dihitung.');
        return;
      }
    }
    setIsSavingItems(true);
    try {
      const res = await stockOpnameService.updateOpnameItems(detail.id, payload);
      setSuccessMessage(res.message || 'Item stock opname berhasil disimpan.');
      await loadDetail(detail.id);
      await fetchOpnames();
    } catch (err: unknown) {
      setDetailError(getErrorMessage(err, 'Gagal menyimpan item stock opname.'));
    } finally {
      setIsSavingItems(false);
    }
  };

  const handleConfirm = async () => {
    if (!detail) return;
    setDetailError(null);
    const payload = buildItemsPayload();
    const missing = payload.items.filter((i) => i.physical_stock === null);
    if (missing.length > 0) {
      setDetailError('Semua item harus memiliki stok fisik sebelum dikonfirmasi.');
      return;
    }
    for (const item of payload.items) {
      if (item.physical_stock !== null && item.physical_stock < 0) {
        setDetailError('Stok fisik tidak boleh negatif.');
        return;
      }
    }
    if (!window.confirm('Konfirmasi stock opname ini? Stok barang akan disesuaikan berdasarkan selisih.')) return;

    setIsConfirming(true);
    try {
      await stockOpnameService.updateOpnameItems(detail.id, payload);
      const res = await stockOpnameService.confirmOpname(detail.id);
      setSuccessMessage(res.message || 'Stock opname berhasil dikonfirmasi.');
      await loadDetail(detail.id);
      await fetchOpnames();
    } catch (err: unknown) {
      setDetailError(getErrorMessage(err, 'Gagal mengonfirmasi stock opname.'));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    if (!window.confirm('Batalkan stock opname draft ini?')) return;
    setIsCancelling(true);
    setDetailError(null);
    try {
      const res = await stockOpnameService.cancelOpname(detail.id);
      setSuccessMessage(res.message || 'Stock opname berhasil dibatalkan.');
      await loadDetail(detail.id);
      await fetchOpnames();
    } catch (err: unknown) {
      setDetailError(getErrorMessage(err, 'Gagal membatalkan stock opname.'));
    } finally {
      setIsCancelling(false);
    }
  };

  const draftEditable = detail?.status === 'draft';
  const detailBusy = isSavingItems || isConfirming || isCancelling;

  return (
    <div className="transactions-page">
      <div className="trx-header">
        <div>
          <h1 className="page-title">Stock Opname</h1>
          <p className="page-subtitle">Hitung fisik, simpan draft, lalu konfirmasi untuk menyesuaikan stok</p>
        </div>
        <div className="trx-header-actions">
          <button type="button" className="btn-icon-action" onClick={() => void fetchOpnames()} title="Muat ulang">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
            </svg>
            <span>Refresh</span>
          </button>
          <button type="button" className="btn-stock-in" style={{ background: '#2563eb' }} onClick={() => void openCreate()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Buat Opname</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="alert-banner" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
          <span>{errorMessage}</span>
          <button type="button" className="alert-close" onClick={() => setErrorMessage(null)}>&times;</button>
        </div>
      )}
      {successMessage && (
        <div className="alert-banner" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}>
          <span>{successMessage}</span>
          <button type="button" className="alert-close" onClick={() => setSuccessMessage(null)}>&times;</button>
        </div>
      )}

      <div className="trx-filter-bar">
        <div className="trx-filter-group">
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>Status:</span>
          <select
            className="items-select"
            value={statusFilter}
            onChange={(e) => { setPage(1); setStatusFilter(e.target.value as StatusFilter); }}
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="confirmed">Dikonfirmasi</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        </div>
      </div>

      <div className="table-card">
        {isLoading ? (
          <LoadingState message="Memuat stock opname..." />
        ) : opnames.length === 0 ? (
          <div className="empty-state"><p style={{ margin: 0 }}>Belum ada stock opname.</p></div>
        ) : (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>No. Opname</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th>Item</th>
                  <th>Dibuat Oleh</th>
                  <th style={{ textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {opnames.map((op) => (
                  <tr key={op.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{op.opname_number}</td>
                    <td>{formatDate(op.opname_date)}</td>
                    <td>{statusBadge(op.status)}</td>
                    <td><span className="product-count-badge">{op.items_count ?? op.items?.length ?? 0} Item</span></td>
                    <td>{op.created_by?.name || '-'}</td>
                    <td>
                      <div className="action-buttons" style={{ justifyContent: 'center' }}>
                        <button type="button" className="btn-icon-action" onClick={() => openDetail(op.id)}>
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {meta && meta.last_page > 1 && (
              <div className="movement-pagination">
                <span>Menampilkan {meta.from ?? 0}-{meta.to ?? 0} dari {meta.total} data</span>
                <div className="movement-pagination__actions">
                  <button type="button" className="btn-icon-action" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Sebelumnya</button>
                  <span>Halaman {meta.current_page} / {meta.last_page}</span>
                  <button type="button" className="btn-icon-action" disabled={page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>Berikutnya</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {isCreateOpen && (
        <div className="modal-backdrop" onClick={() => !isCreating && setIsCreateOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '760px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Buat Stock Opname (Draft)</h3>
              <button type="button" className="modal-close-btn" onClick={() => !isCreating && setIsCreateOpen(false)}>&times;</button>
            </div>
            {createError && <div className="modal-error-alert" role="alert"><span>{createError}</span></div>}
            {isLoadingProducts ? (
              <LoadingState message="Memuat daftar barang..." compact />
            ) : (
              <form onSubmit={handleCreate}>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="opname-date">Tanggal Opname <span className="required">*</span></label>
                    <input id="opname-date" type="date" className="form-input" value={createDate} onChange={(e) => setCreateDate(e.target.value)} disabled={isCreating} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="opname-note">Catatan</label>
                    <input id="opname-note" type="text" className="form-input" value={createNote} onChange={(e) => setCreateNote(e.target.value)} disabled={isCreating} placeholder="Opsional" />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Pilih Barang yang Di-opname <span className="required">*</span></label>
                  <div className="opname-product-picker">
                    {products.map((p) => (
                      <label key={p.id} className="opname-product-picker__item">
                        <input type="checkbox" checked={selectedProductIds.includes(p.id)} onChange={() => toggleProduct(p.id)} disabled={isCreating} />
                        <span><strong>{p.code}</strong> - {p.name} <span style={{ color: '#64748b' }}>({p.current_stock} {p.unit})</span></span>
                      </label>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.4rem' }}>{selectedProductIds.length} barang dipilih</div>
                </div>
                <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                  <button type="button" className="btn-cancel" onClick={() => setIsCreateOpen(false)} disabled={isCreating}>Batal</button>
                  <button type="submit" className="btn-primary" style={{ background: '#2563eb' }} disabled={isCreating}>
                    {isCreating ? <><Spinner /><span>Membuat...</span></> : 'Buat Draft Opname'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {isDetailOpen && (
        <div className="modal-backdrop" onClick={closeDetail}>
          <div className="modal-content" style={{ maxWidth: '980px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                Detail Stock Opname {detail?.opname_number ? `- ${detail.opname_number}` : ''}
              </h3>
              <button type="button" className="modal-close-btn" onClick={closeDetail}>&times;</button>
            </div>

            {detailError && <div className="modal-error-alert" role="alert"><span>{detailError}</span></div>}

            {isDetailLoading ? (
              <LoadingState message="Memuat detail stock opname..." compact />
            ) : detail ? (
              <div className="modal-detail-body">
                <div className="detail-grid">
                  <div><span className="detail-label">Tanggal: </span><span className="detail-val">{formatDate(detail.opname_date)}</span></div>
                  <div><span className="detail-label">Status: </span>{statusBadge(detail.status)}</div>
                  <div><span className="detail-label">Dibuat oleh: </span><span className="detail-val">{detail.created_by?.name || '-'}</span></div>
                  <div><span className="detail-label">Dikonfirmasi oleh: </span><span className="detail-val">{detail.confirmed_by?.name || '-'}</span></div>
                  <div style={{ gridColumn: '1 / -1' }}><span className="detail-label">Catatan: </span><span className="detail-val" style={{ fontWeight: 400 }}>{detail.note || '-'}</span></div>
                </div>

                <table className="items-entry-table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Stok Sistem</th>
                      <th>Stok Fisik</th>
                      <th>Selisih</th>
                      <th>Alasan Selisih</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detail.items || []).map((item: StockOpnameItem) => {
                      const edit = itemEdits[item.id];
                      const physicalRaw = edit?.physical_stock ?? '';
                      const physicalNum = physicalRaw.trim() === '' ? null : Number(physicalRaw);
                      const systemNum = Number(item.system_stock);
                      const diff =
                        physicalNum !== null && Number.isFinite(physicalNum) && Number.isFinite(systemNum)
                          ? physicalNum - systemNum
                          : item.difference;
                      return (
                        <tr key={item.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{item.product?.name || '-'}</div>
                            <div style={{ fontSize: '0.75rem', color: '#475569' }}>{item.product?.code || '-'}</div>
                          </td>
                          <td>{formatNumber(item.system_stock)} {item.product?.unit || ''}</td>
                          <td>
                            {draftEditable ? (
                              <input
                                type="text"
                                inputMode="decimal"
                                className="form-input"
                                style={{ padding: '0.35rem 0.5rem', fontSize: '0.85rem', maxWidth: 120 }}
                                value={physicalRaw}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === '' || /^\d*\.?\d*$/.test(val))
                                    updateEdit(item.id, { physical_stock: val });
                                }}
                                disabled={detailBusy}
                                placeholder="Belum dihitung"
                              />
                            ) : (
                              <span>{item.physical_stock === null ? '-' : formatNumber(item.physical_stock)}</span>
                            )}
                          </td>
                          <td style={{ fontWeight: 700, color: Number(diff) === 0 ? '#475569' : Number(diff) > 0 ? '#16a34a' : '#dc2626' }}>
                            {diff === null || diff === undefined ? '-' : `${Number(diff) > 0 ? '+' : ''}${formatNumber(diff)}`}
                          </td>
                          <td>
                            {draftEditable ? (
                              <input
                                type="text"
                                className="form-input"
                                style={{ padding: '0.35rem 0.5rem', fontSize: '0.85rem' }}
                                value={edit?.difference_reason || ''}
                                onChange={(e) => updateEdit(item.id, { difference_reason: e.target.value })}
                                disabled={detailBusy}
                                placeholder="Opsional"
                              />
                            ) : (
                              <span>{item.difference_reason || '-'}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {draftEditable && (
                      <button type="button" className="btn-danger-outline" onClick={() => void handleCancel()} disabled={detailBusy}>
                        {isCancelling ? 'Membatalkan...' : 'Batalkan Opname'}
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button type="button" className="btn-cancel" onClick={closeDetail} disabled={detailBusy}>Tutup</button>
                    {draftEditable && (
                      <>
                        <button type="button" className="btn-secondary" onClick={() => void handleSaveItems()} disabled={detailBusy}>
                          {isSavingItems ? <><Spinner /><span>Menyimpan...</span></> : 'Simpan Draft'}
                        </button>
                        <button type="button" className="btn-primary" style={{ background: '#16a34a' }} onClick={() => void handleConfirm()} disabled={detailBusy}>
                          {isConfirming ? <><Spinner /><span>Mengonfirmasi...</span></> : 'Konfirmasi Opname'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="modal-detail-body"><p>Data tidak ditemukan.</p></div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
