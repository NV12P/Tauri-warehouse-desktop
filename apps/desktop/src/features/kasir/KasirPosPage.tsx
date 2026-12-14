import React, { useEffect, useMemo, useState } from 'react';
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
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
}

function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function defaultUnitFor(item: Item, units: ProductUnit[]): { unitId: number | null; unitName: string; factor: number; price: number } {
  const active = units.filter((u) => u.is_active);
  const base = active.find((u) => u.is_base_unit) || active[0];
  if (base) {
    return {
      unitId: base.id,
      unitName: base.name,
      factor: num(base.conversion_factor) || 1,
      price: base.selling_price !== null && base.selling_price !== undefined ? num(base.selling_price) : num(item.selling_price),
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

  useEffect(() => {
    let cancelled = false;
    setIsLoadingProducts(true);
    setErrorMessage(null);
    itemService
      .getItems({ per_page: 200, is_active: true })
      .then((res) => {
        if (cancelled) return;
        setProducts(asArray<Item>(res.data));
      })
      .catch((err: unknown) => {
        if (!cancelled) setErrorMessage(getErrorMessage(err, 'Gagal memuat daftar barang.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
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
    const units = await ensureUnits(product.id);
    const chosen = defaultUnitFor(product, units);
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id && l.unitId === chosen.unitId);
      if (existing) {
        return prev.map((l) =>
          l.key === existing.key ? { ...l, quantity: l.quantity + 1 } : l
        );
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
    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const changeLineUnit = (key: string, unitIdRaw: string) => {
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
          unitPrice: unit.selling_price !== null && unit.selling_price !== undefined ? num(unit.selling_price) : num(product?.selling_price),
        };
      })
    );
  };

  const removeLine = (key: string) => setCart((prev) => prev.filter((l) => l.key !== key));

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
        setErrorMessage(`Stok "${line.productName}" tidak cukup. Dibutuhkan ${neededBase} ${line.baseUnit}, tersedia ${line.stock} ${line.baseUnit}.`);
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
      const res = await saleService.createSale({
        note: note.trim() || undefined,
        amount_paid: paid,
        items: cart.map((l) => ({
          product_id: l.productId,
          quantity: Number(l.quantity),
          unit_id: l.unitId,
        })),
      });
      setSuccessMessage(`${res.message} Total ${money(total)}${change !== null ? `, kembalian ${money(change)}` : ''}.`);
      setCart([]);
      setAmountPaid('');
      setNote('');
      // refresh products for stock
      const refreshed = await itemService.getItems({ per_page: 200, is_active: true });
      setProducts(asArray<Item>(refreshed.data));
      onSaleCreated?.(res.sale);
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memproses penjualan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="kasir-pos">
      <div className="kasir-pos__header">
        <div>
          <h1 className="page-title">Transaksi Kasir</h1>
          <p className="page-subtitle">Pilih barang, atur satuan & jumlah, lalu proses penjualan</p>
        </div>
      </div>

      {errorMessage && <div className="alert-banner" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}><span>{errorMessage}</span><button type="button" className="alert-close" onClick={() => setErrorMessage(null)}>&times;</button></div>}
      {successMessage && <div className="alert-banner" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534' }}><span>{successMessage}</span><button type="button" className="alert-close" onClick={() => setSuccessMessage(null)}>&times;</button></div>}

      <div className="kasir-pos__grid">
        <section className="kasir-panel">
          <div className="kasir-panel__header">
            <h2 className="kasir-panel__title">Daftar Barang</h2>
            <input className="search-input" style={{ maxWidth: 280 }} placeholder="Cari nama / kode / barcode..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {isLoadingProducts ? (
            <LoadingState message="Memuat barang..." compact />
          ) : (
            <div className="kasir-product-list">
              {filteredProducts.map((p) => (
                <button key={p.id} type="button" className="kasir-product-card" onClick={() => void addToCart(p)} disabled={num(p.current_stock) <= 0}>
                  <div className="kasir-product-card__name">{p.name}</div>
                  <div className="kasir-product-card__meta">{p.code} · Stok {num(p.current_stock)} {p.unit}</div>
                  <div className="kasir-product-card__price">{money(num(p.selling_price))}</div>
                </button>
              ))}
              {filteredProducts.length === 0 && <div className="empty-state"><p style={{ margin: 0 }}>Barang tidak ditemukan.</p></div>}
            </div>
          )}
        </section>

        <section className="kasir-panel">
          <div className="kasir-panel__header">
            <h2 className="kasir-panel__title">Keranjang</h2>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{cart.length} item</span>
          </div>

          {cart.length === 0 ? (
            <div className="empty-state"><p style={{ margin: 0 }}>Klik barang untuk menambah ke keranjang.</p></div>
          ) : (
            <div className="kasir-cart">
              {cart.map((line) => {
                const units = (unitsByProduct[line.productId] || []).filter((u) => u.is_active);
                const baseNeeded = line.quantity * line.conversionFactor;
                const overStock = baseNeeded > line.stock;
                return (
                  <div key={line.key} className="kasir-cart-line">
                    <div className="kasir-cart-line__top">
                      <div>
                        <div className="kasir-cart-line__name">{line.productName}</div>
                        <div className="kasir-cart-line__meta">{line.productCode} · stok {line.stock} {line.baseUnit}</div>
                      </div>
                      <button type="button" className="btn-remove-row" onClick={() => removeLine(line.key)} title="Hapus">&times;</button>
                    </div>
                    <div className="kasir-cart-line__controls">
                      <label className="kasir-mini-field">
                        <span>Satuan</span>
                        <select className="item-select" value={line.unitId ?? ''} onChange={(e) => changeLineUnit(line.key, e.target.value)}>
                          <option value="">{line.baseUnit} (dasar)</option>
                          {units.filter((u) => !u.is_base_unit).map((u) => (
                            <option key={u.id} value={u.id}>{u.name} (x{num(u.conversion_factor)})</option>
                          ))}
                        </select>
                      </label>
                      <label className="kasir-mini-field">
                        <span>Jumlah</span>
                        <input type="number" min="0.001" step="any" className="form-input" value={line.quantity} onChange={(e) => updateLine(line.key, { quantity: Number(e.target.value) })} />
                      </label>
                      <label className="kasir-mini-field">
                        <span>Harga/{line.unitName}</span>
                        <input type="number" min="0" step="any" className="form-input" value={line.unitPrice} onChange={(e) => updateLine(line.key, { unitPrice: Number(e.target.value) })} />
                      </label>
                    </div>
                    <div className="kasir-cart-line__bottom">
                      <span style={{ color: overStock ? '#dc2626' : '#475569', fontSize: '0.75rem' }}>
                        Est. pengurangan: {baseNeeded} {line.baseUnit}{overStock ? ' (melebihi stok!)' : ''}
                      </span>
                      <strong>{money(line.quantity * line.unitPrice)}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="kasir-total">
            <div className="kasir-total__row"><span>Total</span><strong>{money(total)}</strong></div>
            <label className="kasir-total__row">
              <span>Uang diterima (Rp)</span>
              <input type="number" min="0" step="any" className="form-input" style={{ maxWidth: 180 }} value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="Opsional" />
            </label>
            <div className="kasir-total__row"><span>Kembalian</span><strong style={{ color: change !== null && change < 0 ? '#dc2626' : '#16a34a' }}>{change === null ? '-' : money(change)}</strong></div>
            <label className="form-group" style={{ marginTop: '0.5rem' }}>
              <span className="form-label">Catatan</span>
              <input className="form-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
            </label>
            <button type="button" className="btn-primary kasir-pay-btn" onClick={() => void handleSubmit()} disabled={isSubmitting || cart.length === 0}>
              {isSubmitting ? <><Spinner /><span>Memproses...</span></> : 'Proses Penjualan'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
