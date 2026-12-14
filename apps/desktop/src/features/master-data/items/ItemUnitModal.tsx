import React, { useEffect, useState } from 'react';
import { getErrorMessage } from '../../../services/apiClient';
import { LoadingState } from '../../../components/ui/LoadingState';
import { Spinner } from '../../../components/ui/Spinner';
import type { Item } from './types';
import { unitService } from './unitService';
import type { ProductUnit, ProductUnitInput } from './unitTypes';

interface Props {
  item: Item | null;
  isOpen: boolean;
  onClose: () => void;
}

const emptyForm = (): ProductUnitInput => ({
  name: '',
  conversion_factor: 1,
  is_base_unit: false,
  selling_price: null,
  purchase_price: null,
  is_active: true,
});

export const ItemUnitModal: React.FC<Props> = ({ item, isOpen, onClose }) => {
  const [units, setUnits] = useState<ProductUnit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProductUnit | null>(null);
  const [form, setForm] = useState<ProductUnitInput>(emptyForm());

  const load = async (productId: number) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await unitService.getUnits(productId);
      setUnits(res.data || []);
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memuat satuan produk.'));
      setUnits([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !item) return;
    setEditing(null);
    setForm({ ...emptyForm(), name: item.unit, is_base_unit: true, conversion_factor: 1, selling_price: item.selling_price === null ? null : Number(item.selling_price), purchase_price: item.purchase_price === null ? null : Number(item.purchase_price) });
    setSuccessMessage(null);
    void load(item.id);
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const startEdit = (unit: ProductUnit) => {
    setEditing(unit);
    setSuccessMessage(null);
    setErrorMessage(null);
    setForm({
      name: unit.name,
      conversion_factor: Number(unit.conversion_factor),
      is_base_unit: unit.is_base_unit,
      selling_price: unit.selling_price === null || unit.selling_price === undefined ? null : Number(unit.selling_price),
      purchase_price: unit.purchase_price === null || unit.purchase_price === undefined ? null : Number(unit.purchase_price),
      is_active: unit.is_active,
    });
  };

  const resetForm = () => {
    setEditing(null);
    setForm(emptyForm());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    const name = form.name.trim();
    if (!name) {
      setErrorMessage('Nama satuan wajib diisi.');
      return;
    }
    if (!Number.isFinite(form.conversion_factor) || form.conversion_factor <= 0) {
      setErrorMessage('Faktor konversi harus lebih dari 0.');
      return;
    }
    if (form.is_base_unit && Number(form.conversion_factor) !== 1) {
      setErrorMessage('Satuan dasar harus memiliki faktor konversi 1.');
      return;
    }

    setIsSaving(true);
    try {
      const payload: ProductUnitInput = {
        name,
        conversion_factor: Number(form.conversion_factor),
        is_base_unit: Boolean(form.is_base_unit),
        selling_price: form.selling_price === null || form.selling_price === undefined || (form.selling_price as unknown) === '' ? null : Number(form.selling_price),
        purchase_price: form.purchase_price === null || form.purchase_price === undefined || (form.purchase_price as unknown) === '' ? null : Number(form.purchase_price),
        is_active: form.is_active !== false,
      };
      const res = editing
        ? await unitService.updateUnit(item.id, editing.id, payload)
        : await unitService.createUnit(item.id, payload);
      setSuccessMessage(res.message || (editing ? 'Satuan diperbarui.' : 'Satuan ditambahkan.'));
      resetForm();
      await load(item.id);
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal menyimpan satuan.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '860px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Satuan Produk — {item.name}</h3>
          <button type="button" className="modal-close-btn" onClick={onClose}>&times;</button>
        </div>

        <div style={{ padding: '0.9rem 1.1rem' }}>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.78rem', color: '#475569' }}>
            Satuan dasar mewakili stok aktual (<strong>{item.unit}</strong>). Satuan alternatif dipakai untuk transaksi/kasir dan dikonversi ke satuan dasar.
          </p>

          {errorMessage && <div className="modal-error-alert" role="alert"><span>{errorMessage}</span></div>}
          {successMessage && <div className="alert-banner" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', marginBottom: '0.75rem' }}><span>{successMessage}</span></div>}

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,0.8fr)', gap: '1rem', alignItems: 'start' }}>
            <div>
              {isLoading ? (
                <LoadingState message="Memuat satuan..." compact />
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Faktor</th>
                      <th>Harga Jual</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.map((u) => (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 600 }}>
                          {u.name} {u.is_base_unit && <span className="category-tag" style={{ marginLeft: 6 }}>Dasar</span>}
                        </td>
                        <td>{Number(u.conversion_factor)}</td>
                        <td>{u.selling_price === null ? '-' : `Rp ${Number(u.selling_price).toLocaleString('id-ID')}`}</td>
                        <td>{u.is_active ? 'Aktif' : 'Nonaktif'}</td>
                        <td>
                          <button type="button" className="btn-icon-action" onClick={() => startEdit(u)}>Edit</button>
                        </td>
                      </tr>
                    ))}
                    {units.length === 0 && (
                      <tr><td colSpan={5} style={{ color: '#64748b', textAlign: 'center' }}>Belum ada satuan. Tambahkan satuan dasar terlebih dahulu.</td></tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            <form onSubmit={handleSubmit} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: '0.85rem', background: '#f8fafc' }}>
              <h4 style={{ margin: '0 0 0.75rem', color: '#0f172a' }}>{editing ? 'Edit Satuan' : 'Tambah Satuan'}</h4>
              <div className="form-group">
                <label className="form-label">Nama Satuan</label>
                <input className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} disabled={isSaving} placeholder="mis. pcs, dus, sak" />
              </div>
              <div className="form-group">
                <label className="form-label">Faktor Konversi</label>
                <input type="number" min="0.000001" step="any" className="form-input" value={form.conversion_factor} onChange={(e) => setForm({ ...form, conversion_factor: Number(e.target.value) })} disabled={isSaving} />
              </div>
              <div className="form-group">
                <label className="form-label">Harga Jual (opsional)</label>
                <input type="number" min="0" step="any" className="form-input" value={form.selling_price ?? ''} onChange={(e) => setForm({ ...form, selling_price: e.target.value === '' ? null : Number(e.target.value) })} disabled={isSaving} />
              </div>
              <div className="form-group">
                <label className="form-label">Harga Beli (opsional)</label>
                <input type="number" min="0" step="any" className="form-input" value={form.purchase_price ?? ''} onChange={(e) => setForm({ ...form, purchase_price: e.target.value === '' ? null : Number(e.target.value) })} disabled={isSaving} />
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.82rem', color: '#334155', marginBottom: 8 }}>
                <input type="checkbox" checked={Boolean(form.is_base_unit)} onChange={(e) => setForm({ ...form, is_base_unit: e.target.checked, conversion_factor: e.target.checked ? 1 : form.conversion_factor })} disabled={isSaving} />
                Jadikan satuan dasar
              </label>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '0.82rem', color: '#334155', marginBottom: 12 }}>
                <input type="checkbox" checked={form.is_active !== false} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} disabled={isSaving} />
                Aktif
              </label>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                {editing && <button type="button" className="btn-cancel" onClick={resetForm} disabled={isSaving}>Batal Edit</button>}
                <button type="submit" className="btn-primary" disabled={isSaving}>
                  {isSaving ? <><Spinner /><span>Menyimpan...</span></> : editing ? 'Simpan Perubahan' : 'Tambah Satuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
