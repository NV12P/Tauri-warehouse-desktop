import React, { useEffect, useState } from 'react';
import { itemService } from '../master-data/items/itemService';
import type { Item } from '../master-data/items/types';
import { getErrorMessage } from '../../services/apiClient';
import { LoadingState } from '../../components/ui/LoadingState';
import { Spinner } from '../../components/ui/Spinner';
import { stockTransactionService } from './stockTransactionService';
import type { CreateStockCorrectionInput } from './types';

interface StockCorrectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

interface CorrectionRow {
  productId: number;
  quantity: string;
  note: string;
}

export const StockCorrectionModal: React.FC<StockCorrectionModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [products, setProducts] = useState<Item[]>([]);
  const [transactionDate, setTransactionDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [reason, setReason] = useState('');
  const [rows, setRows] = useState<CorrectionRow[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isBusy = isFetching || isSubmitting;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setErrorMessage(null);
    setTransactionDate(new Date().toISOString().split('T')[0]);
    setReason('');
    setRows([]);
    setIsFetching(true);

    itemService
      .getItems({ per_page: 100 })
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setProducts(list);
        if (list.length > 0) {
          setRows([{ productId: list[0].id, quantity: '', note: '' }]);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMessage(getErrorMessage(err, 'Gagal memuat daftar barang.'));
        }
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddRow = () => {
    if (products.length === 0) return;
    setRows([...rows, { productId: products[0].id, quantity: '', note: '' }]);
  };

  const handleRemoveRow = (index: number) => {
    if (rows.length === 1) return;
    setRows(rows.filter((_, i) => i !== index));
  };

  const handleRowChange = (index: number, patch: Partial<CorrectionRow>) => {
    const next = [...rows];
    next[index] = { ...next[index], ...patch };
    setRows(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setErrorMessage('Alasan koreksi wajib diisi.');
      return;
    }
    if (rows.length === 0) {
      setErrorMessage('Minimal 1 barang harus dikoreksi.');
      return;
    }

    for (const row of rows) {
      const qty = Number(row.quantity);
      if (!row.quantity || isNaN(qty) || !Number.isFinite(qty) || qty === 0) {
        setErrorMessage(
          'Kuantitas koreksi tidak boleh 0. Gunakan nilai positif untuk menambah atau negatif untuk mengurangi.'
        );
        return;
      }
      if (qty < 0) {
        const product = products.find((p) => p.id === row.productId);
        if (product && Math.abs(qty) > Number(product.current_stock)) {
          setErrorMessage(
            `Koreksi pengurangan "${product.name}" melebihi stok saat ini (${product.current_stock} ${product.unit}).`
          );
          return;
        }
      }
    }

    const payload: CreateStockCorrectionInput = {
      transaction_date: transactionDate,
      reason: trimmedReason,
      items: rows.map((r) => ({
        product_id: r.productId,
        quantity: Number(r.quantity),
        ...(r.note.trim() ? { note: r.note.trim() } : {}),
      })),
    };

    setIsSubmitting(true);
    try {
      const res = await stockTransactionService.createStockCorrection(payload);
      onSuccess(res.message || 'Koreksi stok berhasil disimpan.');
      onClose();
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal menyimpan koreksi stok.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: '760px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="badge-type badge-correction">Koreksi Stok</span>
            <span>Buat Koreksi Stok</span>
          </h3>
          <button type="button" className="modal-close-btn" onClick={onClose} disabled={isBusy}>
            &times;
          </button>
        </div>

        {errorMessage && (
          <div className="modal-error-alert" role="alert">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        {isFetching ? (
          <LoadingState message="Memuat daftar barang..." compact />
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="correction-date">
                  Tanggal Koreksi <span className="required">*</span>
                </label>
                <input
                  id="correction-date"
                  type="date"
                  className="form-input"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  disabled={isBusy}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="correction-reason">
                  Alasan Koreksi <span className="required">*</span>
                </label>
                <input
                  id="correction-reason"
                  type="text"
                  className="form-input"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Contoh: Selisih hitung fisik gudang"
                  disabled={isBusy}
                  required
                />
              </div>
            </div>

            <p style={{ margin: '0 0 0.75rem', fontSize: '0.78rem', color: '#475569' }}>
              Koreksi langsung dikonfirmasi dan memengaruhi stok. Gunakan kuantitas positif untuk menambah, negatif untuk mengurangi.
            </p>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label className="form-label" style={{ margin: 0 }}>
                Barang yang Dikoreksi <span className="required">*</span>
              </label>
              <button
                type="button"
                className="btn-add-item-row"
                onClick={handleAddRow}
                disabled={isBusy || products.length === 0}
              >
                + Tambah Baris
              </button>
            </div>

            <table className="items-entry-table">
              <thead>
                <tr>
                  <th style={{ width: '42%' }}>Material</th>
                  <th style={{ width: '20%' }}>Qty Koreksi</th>
                  <th style={{ width: '28%' }}>Catatan Item</th>
                  <th style={{ width: '10%', textAlign: 'center' }}>Hapus</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const selected = products.find((p) => p.id === row.productId);
                  return (
                    <tr key={index}>
                      <td>
                        <select
                          className="item-select"
                          value={row.productId}
                          onChange={(e) => handleRowChange(index, { productId: Number(e.target.value) })}
                          disabled={isBusy}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} - {p.name} (Stok: {p.current_stock} {p.unit})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <input
                            type="text"
                            inputMode="decimal"
                            className="qty-input"
                            placeholder="cth: 5 atau -3"
                            value={row.quantity}
                            onChange={(e) => {
                              const val = e.target.value;
                              // Izinkan negatif untuk koreksi pengurangan
                              if (val === '' || val === '-' || /^-?\d*\.?\d*$/.test(val))
                                handleRowChange(index, { quantity: val });
                            }}
                            disabled={isBusy}
                          />
                          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{selected?.unit || ''}</span>
                        </div>
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '0.45rem 0.5rem', fontSize: '0.85rem' }}
                          value={row.note}
                          onChange={(e) => handleRowChange(index, { note: e.target.value })}
                          placeholder="Opsional"
                          disabled={isBusy}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn-remove-row"
                          onClick={() => handleRemoveRow(index)}
                          disabled={isBusy || rows.length === 1}
                          title="Hapus baris"
                        >
                          &times;
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <button type="button" className="btn-cancel" onClick={onClose} disabled={isBusy}>
                Batal
              </button>
              <button type="submit" className="btn-primary" style={{ background: '#7c3aed' }} disabled={isBusy}>
                {isSubmitting ? (
                  <>
                    <Spinner />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  'Simpan Koreksi'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
