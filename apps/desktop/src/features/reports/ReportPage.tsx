import React, { useCallback, useEffect, useState } from 'react';
import { categoryService } from '../master-data/categories/categoryService';
import type { Category } from '../master-data/categories/types';
import { itemService } from '../master-data/items/itemService';
import type { Item } from '../master-data/items/types';
import { getErrorMessage } from '../../services/apiClient';
import { LoadingState } from '../../components/ui/LoadingState';
import { reportService } from './reportService';
import type {
  PaginatedResponse,
  SalesReportRow,
  StockInReportRow,
  StockMovementReportRow,
  StockOpnameReportRow,
  StockOutReportRow,
  StockReportRow,
} from './types';
import '../inventory/transactions.css';
import '../inventory/movements.css';
import './reports.css';

type ReportTab = 'stock' | 'movements' | 'stock_in' | 'stock_out' | 'opnames' | 'sales';

const TABS: Array<{ key: ReportTab; label: string }> = [
  { key: 'stock', label: 'Stok Saat Ini' },
  { key: 'movements', label: 'Pergerakan Stok' },
  { key: 'stock_in', label: 'Barang Masuk' },
  { key: 'stock_out', label: 'Barang Keluar' },
  { key: 'opnames', label: 'Stock Opname' },
  { key: 'sales', label: 'Penjualan' },
];

function formatNumber(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(n);
}

function renderQtyWithSnapshot(
  quantity: string | number | null | undefined,
  baseUnit: string | undefined,
  unitNameSnapshot?: string | null,
  quantityBase?: string | number | null,
) {
  const unitLabel = unitNameSnapshot || baseUnit || '';
  return (
    <>
      <span>{formatNumber(quantity)} {unitLabel}</span>
      {unitNameSnapshot && quantityBase !== null && quantityBase !== undefined && (
        <span style={{ display: 'block', fontSize: '0.72rem', color: '#64748b' }}>
          = {formatNumber(quantityBase)} {baseUnit || ''}
        </span>
      )}
    </>
  );
}

function formatCurrency(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.data)) return record.data as T[];
  }
  return [];
}

export const ReportPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ReportTab>('stock');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Item[]>([]);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [productId, setProductId] = useState('');
  const [stockCondition, setStockCondition] = useState('');
  const [movementType, setMovementType] = useState('');
  const [opnameStatus, setOpnameStatus] = useState('');
  const [includeCancelledSales, setIncludeCancelledSales] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [stockRows, setStockRows] = useState<StockReportRow[]>([]);
  const [movementRows, setMovementRows] = useState<StockMovementReportRow[]>([]);
  const [stockInRows, setStockInRows] = useState<StockInReportRow[]>([]);
  const [stockOutRows, setStockOutRows] = useState<StockOutReportRow[]>([]);
  const [opnameRows, setOpnameRows] = useState<StockOpnameReportRow[]>([]);
  const [salesRows, setSalesRows] = useState<SalesReportRow[]>([]);
  const [meta, setMeta] = useState<PaginatedResponse<unknown>['meta']>();

  useEffect(() => {
    categoryService
      .getCategories({ per_page: 100 })
      .then((res) => setCategories(asArray<Category>(res.data)))
      .catch(() => {});
    itemService
      .getItems({ per_page: 100 })
      .then((res) => setProducts(asArray<Item>(res.data)))
      .catch(() => {});
  }, []);

  const resetPageAnd = (update: () => void) => {
    setPage(1);
    update();
  };

  const changeTab = (tab: ReportTab) => {
    setActiveTab(tab);
    setPage(1);
    setErrorMessage(null);
  };

  const fetchReport = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      if (activeTab === 'stock') {
        const res = await reportService.getStockReport({
          category_id: categoryId ? Number(categoryId) : undefined,
          product_id: productId ? Number(productId) : undefined,
          stock_condition: stockCondition as 'normal' | 'low_stock' | 'out_of_stock' | undefined,
          search: search.trim() || undefined,
          per_page: 20,
          page,
        });
        setStockRows(asArray<StockReportRow>(res.data));
        setMeta(res.meta);
        return;
      }

      if (activeTab === 'movements') {
        const res = await reportService.getStockMovementsReport({
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          category_id: categoryId ? Number(categoryId) : undefined,
          product_id: productId ? Number(productId) : undefined,
          movement_type: movementType as 'stock_in' | 'stock_out' | 'stock_opname' | 'correction' | undefined,
          per_page: 20,
          page,
        });
        setMovementRows(asArray<StockMovementReportRow>(res.data));
        setMeta(res.meta);
        return;
      }

      if (activeTab === 'stock_in') {
        const res = await reportService.getStockInReport({
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          category_id: categoryId ? Number(categoryId) : undefined,
          product_id: productId ? Number(productId) : undefined,
          per_page: 20,
          page,
        });
        setStockInRows(asArray<StockInReportRow>(res.data));
        setMeta(res.meta);
        return;
      }

      if (activeTab === 'stock_out') {
        const res = await reportService.getStockOutReport({
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          category_id: categoryId ? Number(categoryId) : undefined,
          product_id: productId ? Number(productId) : undefined,
          per_page: 20,
          page,
        });
        setStockOutRows(asArray<StockOutReportRow>(res.data));
        setMeta(res.meta);
        return;
      }

      if (activeTab === 'opnames') {
        const res = await reportService.getStockOpnamesReport({
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          status: opnameStatus as 'draft' | 'confirmed' | 'cancelled' | undefined,
          product_id: productId ? Number(productId) : undefined,
          per_page: 20,
          page,
        });
        setOpnameRows(asArray<StockOpnameReportRow>(res.data));
        setMeta(res.meta);
        return;
      }

      const res = await reportService.getSalesReport({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        include_cancelled: includeCancelledSales || undefined,
        per_page: 20,
        page,
      });
      setSalesRows(asArray<SalesReportRow>(res.data));
      setMeta(res.meta);
    } catch (err: unknown) {
      setErrorMessage(getErrorMessage(err, 'Gagal memuat laporan.'));
      setStockRows([]);
      setMovementRows([]);
      setStockInRows([]);
      setStockOutRows([]);
      setOpnameRows([]);
      setSalesRows([]);
      setMeta(undefined);
    } finally {
      setIsLoading(false);
    }
  }, [
    activeTab,
    categoryId,
    dateFrom,
    dateTo,
    movementType,
    opnameStatus,
    includeCancelledSales,
    page,
    productId,
    search,
    stockCondition,
  ]);

  useEffect(() => {
    void fetchReport();
  }, [fetchReport]);

  const rowsCount =
    activeTab === 'stock'
      ? stockRows.length
      : activeTab === 'movements'
        ? movementRows.length
        : activeTab === 'stock_in'
          ? stockInRows.length
          : activeTab === 'stock_out'
            ? stockOutRows.length
            : activeTab === 'opnames'
              ? opnameRows.length
              : salesRows.length;

  const hasFilters = Boolean(
    dateFrom ||
      dateTo ||
      categoryId ||
      productId ||
      stockCondition ||
      movementType ||
      opnameStatus ||
      includeCancelledSales ||
      search
  );

  const clearFilters = () => {
    setPage(1);
    setDateFrom('');
    setDateTo('');
    setCategoryId('');
    setProductId('');
    setStockCondition('');
    setMovementType('');
    setOpnameStatus('');
    setIncludeCancelledSales(false);
    setSearch('');
  };

  const renderPagination = () => {
    if (!meta || (meta.last_page <= 1 && rowsCount === 0)) return null;
    return (
      <div className="movement-pagination">
        <span>
          Menampilkan {meta.from ?? 0}-{meta.to ?? 0} dari {meta.total} data
        </span>
        <div className="movement-pagination__actions">
          <button
            type="button"
            className="btn-icon-action"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Sebelumnya
          </button>
          <span style={{ fontSize: '0.8rem', color: '#475569' }}>
            Hal. {meta.current_page} / {meta.last_page}
          </span>
          <button
            type="button"
            className="btn-icon-action"
            disabled={page >= meta.last_page || isLoading}
            onClick={() => setPage((p) => p + 1)}
          >
            Berikutnya
          </button>
        </div>
      </div>
    );
  };

  const renderStockTable = () => (
    <table className="data-table">
      <thead>
        <tr>
          <th>Kode</th>
          <th>Material</th>
          <th>Kategori</th>
          <th>Stok</th>
          <th>Min. Stok</th>
          <th>Kondisi</th>
          <th>Harga Beli</th>
          <th>Harga Jual</th>
        </tr>
      </thead>
      <tbody>
        {stockRows.map((row) => (
          <tr key={row.id}>
            <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{row.code}</td>
            <td style={{ fontWeight: 600 }}>{row.name}</td>
            <td>{row.category || '-'}</td>
            <td>
              <span style={{ fontWeight: 700 }}>{formatNumber(row.current_stock)}</span>{' '}
              <span style={{ color: '#475569' }}>{row.unit || ''}</span>
            </td>
            <td>{formatNumber(row.min_stock)} {row.unit || ''}</td>
            <td>
              <span
                className="badge-status"
                style={{
                  background:
                    row.stock_condition === 'out_of_stock'
                      ? '#fee2e2'
                      : row.stock_condition === 'low_stock'
                        ? '#fef3c7'
                        : '#dcfce7',
                  color:
                    row.stock_condition === 'out_of_stock'
                      ? '#991b1b'
                      : row.stock_condition === 'low_stock'
                        ? '#92400e'
                        : '#166534',
                }}
              >
                {row.stock_condition === 'out_of_stock'
                  ? 'Habis'
                  : row.stock_condition === 'low_stock'
                    ? 'Menipis'
                    : 'Normal'}
              </span>
            </td>
            <td>{formatCurrency(row.purchase_price)}</td>
            <td>{formatCurrency(row.selling_price)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderMovementsTable = () => (
    <table className="data-table">
      <thead>
        <tr>
          <th>Waktu</th>
          <th>Material</th>
          <th>Jenis</th>
          <th>Perubahan</th>
          <th>Stok Sebelum / Sesudah</th>
          <th>Sumber / Alasan</th>
          <th>Oleh</th>
        </tr>
      </thead>
      <tbody>
        {movementRows.map((row) => {
          const qty = Number(row.quantity);
          const positive = qty >= 0;
          return (
            <tr key={row.id}>
              <td>{formatDateTime(row.created_at)}</td>
              <td>
                <span style={{ fontWeight: 600 }}>{row.product?.name || '-'}</span>
                <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
                  {row.product?.code || '-'}
                </span>
              </td>
              <td>
                <span className={`badge-type ${positive ? 'badge-in' : 'badge-out'}`}>
                  {row.movement_type}
                </span>
              </td>
              <td style={{ fontWeight: 700, color: positive ? '#16a34a' : '#ea580c' }}>
                {positive ? '+' : ''}{formatNumber(row.quantity)} {row.unit_name_snapshot || row.product?.unit || ''}
                {row.unit_name_snapshot && row.quantity_base !== null && row.quantity_base !== undefined && (
                  <span style={{ display: 'block', fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>
                    = {positive ? '+' : ''}{formatNumber(row.quantity_base)} {row.product?.unit || ''}
                  </span>
                )}
              </td>
              <td>
                {formatNumber(row.stock_before)} → <strong>{formatNumber(row.stock_after)}</strong>
              </td>
              <td>
                {row.reason || '-'}
                {row.source?.transaction_number && (
                  <span style={{ display: 'block', fontSize: '0.75rem', color: '#2563eb', fontFamily: 'monospace' }}>
                    {row.source.transaction_number}
                  </span>
                )}
              </td>
              <td>{row.performed_by?.name || '-'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  const renderStockInTable = () => (
    <table className="data-table">
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>No. Transaksi</th>
          <th>Material</th>
          <th>Jumlah</th>
          <th>Harga Beli</th>
          <th>Total</th>
          <th>Dikonfirmasi Oleh</th>
        </tr>
      </thead>
      <tbody>
        {stockInRows.map((row) => (
          <tr key={row.id}>
            <td>{formatDate(row.transaction_date)}</td>
            <td style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{row.transaction_number || '-'}</td>
            <td>
              <span style={{ fontWeight: 600 }}>{row.product?.name || '-'}</span>
              <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
                {row.product?.code || '-'} · {row.product?.category || '-'}
              </span>
            </td>
            <td>{renderQtyWithSnapshot(row.quantity, row.product?.unit, row.unit_name_snapshot, row.quantity_base)}</td>
            <td>{formatCurrency(row.purchase_price)}</td>
            <td>{formatCurrency(row.total_purchase)}</td>
            <td>{row.confirmed_by || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderStockOutTable = () => (
    <table className="data-table">
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>No. Transaksi</th>
          <th>Material</th>
          <th>Jumlah</th>
          <th>Alasan</th>
          <th>Dikonfirmasi Oleh</th>
        </tr>
      </thead>
      <tbody>
        {stockOutRows.map((row) => (
          <tr key={row.id}>
            <td>{formatDate(row.transaction_date)}</td>
            <td style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{row.transaction_number || '-'}</td>
            <td>
              <span style={{ fontWeight: 600 }}>{row.product?.name || '-'}</span>
              <span style={{ display: 'block', fontSize: '0.75rem', color: '#475569' }}>
                {row.product?.code || '-'} · {row.product?.category || '-'}
              </span>
            </td>
            <td>{renderQtyWithSnapshot(row.quantity, row.product?.unit, row.unit_name_snapshot, row.quantity_base)}</td>
            <td>{row.reason || '-'}</td>
            <td>{row.confirmed_by || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderOpnameTable = () => (
    <table className="data-table">
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>No. Opname</th>
          <th>Status</th>
          <th>Item</th>
          <th>Total Selisih</th>
          <th>Dibuat Oleh</th>
          <th>Dikonfirmasi Oleh</th>
        </tr>
      </thead>
      <tbody>
        {opnameRows.map((row) => (
          <tr key={row.id}>
            <td>{formatDate(row.opname_date)}</td>
            <td style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{row.opname_number}</td>
            <td>
              <span className={`badge-status badge-${row.status}`}>
                {row.status === 'confirmed' ? 'Dikonfirmasi' : row.status === 'cancelled' ? 'Dibatalkan' : 'Draft'}
              </span>
            </td>
            <td>{row.items_count}</td>
            <td style={{ fontWeight: 700, color: Number(row.total_difference) === 0 ? '#475569' : Number(row.total_difference) > 0 ? '#16a34a' : '#ea580c' }}>
              {Number(row.total_difference) > 0 ? '+' : ''}{formatNumber(row.total_difference)}
            </td>
            <td>{row.created_by || '-'}</td>
            <td>{row.confirmed_by || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderSalesTable = () => (
    <table className="data-table">
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>No. Penjualan</th>
          <th>Kasir</th>
          <th>Item</th>
          <th>Total</th>
          <th>Dibayar</th>
          <th>Kembalian</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {salesRows.map((row) => (
          <tr key={row.id}>
            <td>{formatDateTime(row.created_at)}</td>
            <td style={{ fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 600 }}>{row.sale_number}</td>
            <td>{row.cashier?.name || '-'}</td>
            <td>{row.items_count ?? row.items?.length ?? 0}</td>
            <td style={{ fontWeight: 700, color: '#0f172a' }}>{formatCurrency(row.total_amount)}</td>
            <td>{formatCurrency(row.amount_paid)}</td>
            <td>{formatCurrency(row.change_amount)}</td>
            <td>
              <span className={`badge-status ${row.is_cancelled ? 'badge-cancelled' : 'badge-confirmed'}`}>
                {row.is_cancelled ? 'Dibatalkan' : 'Selesai'}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderActiveTable = () => {
    if (activeTab === 'stock') return renderStockTable();
    if (activeTab === 'movements') return renderMovementsTable();
    if (activeTab === 'stock_in') return renderStockInTable();
    if (activeTab === 'stock_out') return renderStockOutTable();
    if (activeTab === 'opnames') return renderOpnameTable();
    return renderSalesTable();
  };

  const emptyLabel =
    activeTab === 'stock'
      ? 'Tidak ada data stok untuk filter ini.'
      : activeTab === 'movements'
        ? 'Tidak ada pergerakan stok untuk filter ini.'
        : activeTab === 'stock_in'
          ? 'Tidak ada data barang masuk untuk filter ini.'
          : activeTab === 'stock_out'
            ? 'Tidak ada data barang keluar untuk filter ini.'
            : activeTab === 'opnames'
              ? 'Tidak ada data stock opname untuk filter ini.'
              : 'Tidak ada data penjualan untuk filter ini.';

  return (
    <div className="transactions-page">
      <div className="trx-header">
        <div>
          <h1 className="page-title">Laporan Gudang</h1>
          <p className="page-subtitle">
            Laporan read-only untuk stok, pergerakan, transaksi, opname, dan penjualan
          </p>
        </div>
        <button type="button" className="btn-icon-action" onClick={() => void fetchReport()} title="Muat ulang laporan">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      <div className="report-tabs" role="tablist" aria-label="Jenis laporan">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`report-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => changeTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="alert-banner" style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b' }}>
          <span>{errorMessage}</span>
          <button type="button" className="alert-close" onClick={() => setErrorMessage(null)}>
            &times;
          </button>
        </div>
      )}

      <div className="trx-filter-bar">
        <div className="trx-filter-group">
          {activeTab !== 'stock' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#475569' }}>Dari:</span>
                <input
                  type="date"
                  className="date-input"
                  value={dateFrom}
                  onChange={(e) => resetPageAnd(() => setDateFrom(e.target.value))}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 500, color: '#475569' }}>Sampai:</span>
                <input
                  type="date"
                  className="date-input"
                  value={dateTo}
                  onChange={(e) => resetPageAnd(() => setDateTo(e.target.value))}
                />
              </div>
            </>
          )}

          {activeTab !== 'opnames' && activeTab !== 'sales' && (
            <select
              className="items-select"
              value={categoryId}
              onChange={(e) => resetPageAnd(() => setCategoryId(e.target.value))}
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}

          {activeTab !== 'sales' && (
            <select
              className="items-select"
              value={productId}
              onChange={(e) => resetPageAnd(() => setProductId(e.target.value))}
            >
              <option value="">Semua Material</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
              ))}
            </select>
          )}

          {activeTab === 'stock' && (
            <>
              <input
                type="text"
                className="search-input"
                style={{ minWidth: 220 }}
                placeholder="Cari kode / nama material..."
                value={search}
                onChange={(e) => resetPageAnd(() => setSearch(e.target.value))}
              />
              <select
                className="items-select"
                value={stockCondition}
                onChange={(e) => resetPageAnd(() => setStockCondition(e.target.value))}
              >
                <option value="">Semua Kondisi</option>
                <option value="normal">Normal</option>
                <option value="low_stock">Menipis</option>
                <option value="out_of_stock">Habis</option>
              </select>
            </>
          )}

          {activeTab === 'movements' && (
            <select
              className="items-select"
              value={movementType}
              onChange={(e) => resetPageAnd(() => setMovementType(e.target.value))}
            >
              <option value="">Semua Jenis Pergerakan</option>
              <option value="stock_in">Barang Masuk</option>
              <option value="stock_out">Barang Keluar</option>
              <option value="correction">Koreksi Stok</option>
              <option value="stock_opname">Stock Opname</option>
              <option value="sale">Penjualan</option>
              <option value="sale_void">Batal Jual</option>
            </select>
          )}

          {activeTab === 'opnames' && (
            <select
              className="items-select"
              value={opnameStatus}
              onChange={(e) => resetPageAnd(() => setOpnameStatus(e.target.value))}
            >
              <option value="">Semua Status</option>
              <option value="draft">Draft</option>
              <option value="confirmed">Dikonfirmasi</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          )}

          {activeTab === 'sales' && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', color: '#334155' }}>
              <input
                type="checkbox"
                checked={includeCancelledSales}
                onChange={(e) => resetPageAnd(() => setIncludeCancelledSales(e.target.checked))}
              />
              Tampilkan yang dibatalkan
            </label>
          )}

          {hasFilters && (
            <button type="button" className="btn-icon-action" onClick={clearFilters}>
              Reset Filter
            </button>
          )}
        </div>
      </div>

      <div className="table-card">
        {isLoading ? (
          <LoadingState message="Memuat laporan..." />
        ) : rowsCount === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, fontWeight: 500 }}>{emptyLabel}</p>
          </div>
        ) : (
          <>
            {renderActiveTable()}
            {renderPagination()}
          </>
        )}
      </div>
    </div>
  );
};



