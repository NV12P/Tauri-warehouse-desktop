import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getErrorMessage } from '../../services/apiClient';
import { LoadingState } from '../../components/ui/LoadingState';
import { Spinner } from '../../components/ui/Spinner';
import { itemService } from '../master-data/items/itemService';
import type { Item } from '../master-data/items/types';
import { unitService } from '../master-data/items/unitService';
import type { ProductUnit } from '../master-data/items/unitTypes';
import { saleService } from './saleService';
import type { PosCartLine, Sale } from './types';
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

function money(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function defaultUnitFor(
  item: Item,
  units: ProductUnit[]
): { unitId: number | null; unitName: string; factor: number; price: number } {
  const active = units.filter((u) => u.is_active);
  const base = active.find((u) => u.is_base_unit) || active[0];
  if (base) {
    return {
      unitId: base.id,
      unitName: base.name,
      factor: num(base.conversion_factor) || 1,
      price:
        base.selling_price !== null && base.selling_price !== undefined
          ? num(base.selling_price)
          : num(item.selling_price),
    };
  }
  return {
    unitId: null,
    unitName: item.unit,
    factor: 1,
    price: num(item.selling_price),
  };
}

interface Props {
  onSaleCreated?: (sale: Sale) => void;
}

export const KasirPosPage: React.FC<Props> = ({ onSaleCreated }) => {
  const [products, setProducts] = useState<Item[]>([]);
  const [unitsByProduct, setUnitsByProduct] = useState<Record<number, ProductUnit[]>>({});
  const [search, setSearch] = useState('');
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitIdempotencyKeyRef = useRef<string | null>(null);

  const makeIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `sale-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  };

  const loadProducts = async () => {
    setIsLoadingProducts(true);
    setErrorMessage(null);
    try {
      const res = await itemService.getItems({ per_page: 200, is_active: true });
      setProducts(asArray<Item>(res.data));
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memuat daftar barang.'));
    } finally {
      setIsLoadingProducts(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.name, p.code, p.barcode || '', p.brand || ''].some((v) => v.toLowerCase().includes(q))
    );
  }, [products, search]);

  const ensureUnits = async (productId: number): Promise<ProductUnit[]> => {
    if (unitsByProduct[productId]) return unitsByProduct[productId];
    try {
      const res = await unitService.getUnits(productId);
      const units = asArray<ProductUnit>(res.data);
      setUnitsByProduct((prev) => ({ ...prev, [productId]: units }));
      return units;
    } catch {
      setUnitsByProduct((prev) => ({ ...prev, [productId]: [] }));
      return [];
    }
  };

  const addToCart = async (product: Item) => {
    setSuccessMessage(null);
    submitIdempotencyKeyRef.current = null;
    const units = await ensureUnits(product.id);
    const chosen = defaultUnitFor(product, units);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id && l.unitId === chosen.unitId);
      if (existing) {
        return prev.map((l) => (l.key === existing.key ? { ...l, quantity: l.quantity + 1 } : l));
      }
      const line: PosCartLine = {
        key: `${product.id}-${chosen.unitId ?? 'base'}-${Date.now()}`,
        productId: product.id,
        productName: product.name,
        productCode: product.code,
        baseUnit: product.unit,
        stock: num(product.current_stock),
        unitId: chosen.unitId,
        unitName: chosen.unitName,
        conversionFactor: chosen.factor,
        unitPrice: chosen.price,
        quantity: 1,
      };
      return [...prev, line];
    });
  };

  const updateLine = (key: string, patch: Partial<PosCartLine>) => {
    submitIdempotencyKeyRef.current = null;
    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const changeLineUnit = (key: string, unitIdRaw: string) => {
    submitIdempotencyKeyRef.current = null;
    setCart((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const units = unitsByProduct[l.productId] || [];
        if (unitIdRaw === '') {
          const product = products.find((p) => p.id === l.productId);
          return {
            ...l,
            unitId: null,
            unitName: product?.unit || l.baseUnit,
            conversionFactor: 1,
            unitPrice: num(product?.selling_price),
          };
        }
        const unit = units.find((u) => u.id === Number(unitIdRaw));
        if (!unit) return l;
        const product = products.find((p) => p.id === l.productId);
        return {
          ...l,
          unitId: unit.id,
          unitName: unit.name,
          conversionFactor: num(unit.conversion_factor) || 1,
          unitPrice:
            unit.selling_price !== null && unit.selling_price !== undefined
              ? num(unit.selling_price)
              : num(product?.selling_price),
        };
      })
    );
  };

  const removeLine = (key: string) => {
    submitIdempotencyKeyRef.current = null;
    setCart((prev) => prev.filter((l) => l.key !== key));
  };

  const total = useMemo(() => cart.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0), [cart]);
  const paid = amountPaid.trim() === '' ? null : Number(amountPaid);
  const change = paid !== null && Number.isFinite(paid) ? paid - total : null;

  const handleSubmit = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    if (cart.length === 0) {
      setErrorMessage('Keranjang masih kosong.');
      return;
    }
    for (const line of cart) {
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        setErrorMessage(`Jumlah untuk "${line.productName}" harus lebih dari 0.`);
        return;
      }
      const neededBase = line.quantity * line.conversionFactor;
      if (neededBase > line.stock) {
        setErrorMessage(
          `Stok "${line.productName}" tidak cukup. Dibutuhkan ${neededBase} ${line.baseUnit}, tersedia ${line.stock} ${line.baseUnit}.`
        );
        return;
      }
    }
    if (paid !== null && (!Number.isFinite(paid) || paid < 0)) {
      setErrorMessage('Jumlah bayar tidak valid.');
      return;
    }
    if (paid !== null && paid < total) {
      setErrorMessage('Jumlah bayar kurang dari total.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (!submitIdempotencyKeyRef.current) {
        submitIdempotencyKeyRef.current = makeIdempotencyKey();
      }
      const res = await saleService.createSale({
        note: note.trim() || undefined,
        amount_paid: paid,
        idempotency_key: submitIdempotencyKeyRef.current,
        items: cart.map((l) => ({
          product_id: l.productId,
          quantity: Number(l.quantity),
          unit_id: l.unitId,
        })),
      });
      setSuccessMessage(
        `${res.message} Total ${money(total)}${change !== null ? `, kembalian ${money(change)}` : ''}.`
      );
      setCart([]);
      setAmountPaid('');
      setNote('');
      submitIdempotencyKeyRef.current = null;
      await loadProducts();
      onSaleCreated?.(res.sale);
    } catch (err: unknown) {
      // keep idempotency key so a retry doesn't create a duplicate sale
      setErrorMessage(getErrorMessage(err, 'Gagal memproses penjualan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="kasir-pos-page">
      <div className="trx-header">
        <div>
          <h1 className="page-title">Transaksi Kasir</h1>
          <p className="page-subtitle">Pilih barang, atur satuan dan jumlah, lalu proses penjualan</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{cart.length} item di keranjang</span>
          <button type="button" className="btn-icon-action" onClick={() => void loadProducts()} title="Muat ulang daftar barang">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
            </svg>
            <span>Refresh Barang</span>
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

      <div className="kasir-pos-grid">
        <section className="kasir-panel">
          <div className="kasir-panel-header">
            <div>
              <h2 className="kasir-panel-title">Daftar Barang</h2>
              <p className="kasir-panel-subtitle">Klik barang untuk menambahkan ke keranjang</p>
            </div>
            <input
              className="search-input kasir-search"
              placeholder="Cari nama / kode / barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {isLoadingProducts ? (
            <LoadingState message="Memuat daftar barang..." compact />
          ) : filteredProducts.length === 0 ? (
            <div className="kasir-empty-state">
              <p>Barang tidak ditemukan.</p>
            </div>
          ) : (
            <div className="kasir-product-list">
              {filteredProducts.map((p) => {
                const stock = num(p.current_stock);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="kasir-product-card"
                    onClick={() => void addToCart(p)}
                    disabled={stock <= 0}
                    title={stock <= 0 ? 'Stok habis' : `Tambah ${p.name}`}
                  >
                    <div className="kasir-product-name">{p.name}</div>
                    <div className="kasir-product-meta">
                      {p.code} · Stok {stock} {p.unit}
                    </div>
                    <div className="kasir-product-price">{money(num(p.selling_price))}</div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="kasir-panel">
          <div className="kasir-panel-header">
            <div>
              <h2 className="kasir-panel-title">Keranjang</h2>
              <p className="kasir-panel-subtitle">Periksa item, satuan, dan total sebelum diproses</p>
            </div>
            {cart.length > 0 && (
              <button type="button" className="btn-text-danger" onClick={() => setCart([])}>
                Kosongkan
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="kasir-empty-state">
              <p>Keranjang masih kosong. Pilih barang dari daftar di sebelah kiri.</p>
            </div>
          ) : (
            <div className="kasir-cart">
              {cart.map((line) => {
                const units = (unitsByProduct[line.productId] || []).filter((u) => u.is_active);
                const baseNeeded = line.quantity * line.conversionFactor;
                const overStock = baseNeeded > line.stock;
                return (
                  <div key={line.key} className="kasir-cart-line">
                    <div className="kasir-cart-line-top">
                      <div>
                        <div className="kasir-cart-line-name">{line.productName}</div>
                        <div className="kasir-cart-line-meta">
                          {line.productCode} · Stok tersedia {line.stock} {line.baseUnit}
                        </div>
                      </div>
                      <button type="button" className="btn-remove-row" onClick={() => removeLine(line.key)} title="Hapus item">
                        &times;
                      </button>
                    </div>

                    <div className="kasir-cart-controls">
                      <label className="kasir-mini-field">
                        <span>Satuan</span>
                        <select
                          className="item-select"
                          value={line.unitId ?? ''}
                          onChange={(e) => changeLineUnit(line.key, e.target.value)}
                        >
                          <option value="">{line.baseUnit} (dasar)</option>
                          {units
                            .filter((u) => !u.is_base_unit)
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} (x{num(u.conversion_factor)})
                              </option>
                            ))}
                        </select>
                      </label>

                      <label className="kasir-mini-field">
                        <span>Jumlah</span>
                        <input
                          type="number"
                          min="0.001"
                          step="any"
                          className="form-input"
                          value={line.quantity}
                          onChange={(e) => updateLine(line.key, { quantity: Number(e.target.value) })}
                        />
                      </label>

                      <label className="kasir-mini-field">
                        <span>Harga / {line.unitName}</span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="form-input"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.key, { unitPrice: Number(e.target.value) })}
                        />
                      </label>
                    </div>

                    <div className="kasir-cart-line-bottom">
                      <span style={{ color: overStock ? '#dc2626' : '#64748b', fontSize: '0.75rem' }}>
                        Est. pengurangan stok: {baseNeeded} {line.baseUnit}
                        {overStock ? ' (melebihi stok!)' : ''}
                      </span>
                      <strong className="kasir-line-total">{money(line.quantity * line.unitPrice)}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="kasir-total-box">
            <div className="kasir-total-row kasir-total-row-main">
              <span>Total</span>
              <strong>{money(total)}</strong>
            </div>

            <label className="kasir-total-row">
              <span>Uang diterima (Rp)</span>
              <input
                type="number"
                min="0"
                step="any"
                className="form-input kasir-pay-input"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder="Opsional"
              />
            </label>

            <div className="kasir-total-row">
              <span>Kembalian</span>
              <strong style={{ color: change !== null && change < 0 ? '#dc2626' : '#059669' }}>
                {change === null ? '-' : money(change)}
              </strong>
            </div>

            <label className="form-group kasir-note-group">
              <span className="form-label">Catatan</span>
              <input
                className="form-input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Opsional (contoh: nama pelanggan / catatan transaksi)"
              />
            </label>

            <button
              type="button"
              className="btn-primary kasir-pay-btn"
              onClick={() => void handleSubmit()}
              disabled={isSubmitting || cart.length === 0}
            >
              {isSubmitting ? (
                <>
                  <Spinner />
                  <span>Memproses...</span>
                </>
              ) : (
                'Proses Penjualan'
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
