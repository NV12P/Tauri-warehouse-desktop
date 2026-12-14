import { apiRequest } from '../../services/apiClient';
import type {
  PaginatedResponse,
  SalesReportRow,
  StockInReportRow,
  StockMovementReportRow,
  StockOpnameReportRow,
  StockOutReportRow,
  StockReportRow,
} from './types';

interface BaseReportParams {
  per_page?: number;
  page?: number;
}

export interface StockReportParams extends BaseReportParams {
  category_id?: number;
  product_id?: number;
  stock_condition?: 'normal' | 'low_stock' | 'out_of_stock';
  search?: string;
}

export interface StockMovementReportParams extends BaseReportParams {
  date_from?: string;
  date_to?: string;
  product_id?: number;
  category_id?: number;
  movement_type?: 'stock_in' | 'stock_out' | 'stock_opname' | 'correction' | 'sale' | 'sale_void';
  user_id?: number;
}

export interface StockInOutReportParams extends BaseReportParams {
  date_from?: string;
  date_to?: string;
  product_id?: number;
  category_id?: number;
  user_id?: number;
}

export interface StockOpnameReportParams extends BaseReportParams {
  date_from?: string;
  date_to?: string;
  status?: 'draft' | 'confirmed' | 'cancelled';
  user_id?: number;
  product_id?: number;
}

export interface SalesReportParams extends BaseReportParams {
  date_from?: string;
  date_to?: string;
  cashier_id?: number;
  include_cancelled?: boolean;
}

function buildQuery(params: object): string {
  const record = params as Record<string, string | number | undefined>;
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined || value === '') continue;
    searchParams.append(key, String(value));
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const reportService = {
  async getStockReport(
    params: StockReportParams = {}
  ): Promise<PaginatedResponse<StockReportRow>> {
    return await apiRequest<PaginatedResponse<StockReportRow>>(
      `/reports/stock${buildQuery(params)}`,
      { method: 'GET' }
    );
  },

  async getStockMovementsReport(
    params: StockMovementReportParams = {}
  ): Promise<PaginatedResponse<StockMovementReportRow>> {
    return await apiRequest<PaginatedResponse<StockMovementReportRow>>(
      `/reports/stock-movements${buildQuery(params)}`,
      { method: 'GET' }
    );
  },

  async getStockInReport(
    params: StockInOutReportParams = {}
  ): Promise<PaginatedResponse<StockInReportRow>> {
    return await apiRequest<PaginatedResponse<StockInReportRow>>(
      `/reports/stock-in${buildQuery(params)}`,
      { method: 'GET' }
    );
  },

  async getStockOutReport(
    params: StockInOutReportParams = {}
  ): Promise<PaginatedResponse<StockOutReportRow>> {
    return await apiRequest<PaginatedResponse<StockOutReportRow>>(
      `/reports/stock-out${buildQuery(params)}`,
      { method: 'GET' }
    );
  },

  async getStockOpnamesReport(
    params: StockOpnameReportParams = {}
  ): Promise<PaginatedResponse<StockOpnameReportRow>> {
    return await apiRequest<PaginatedResponse<StockOpnameReportRow>>(
      `/reports/stock-opnames${buildQuery(params)}`,
      { method: 'GET' }
    );
  },

  async getSalesReport(
    params: SalesReportParams = {}
  ): Promise<PaginatedResponse<SalesReportRow>> {
    return await apiRequest<PaginatedResponse<SalesReportRow>>(
      `/reports/sales${buildQuery(params)}`,
      { method: 'GET' }
    );
  },
};
