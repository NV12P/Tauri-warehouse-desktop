import type { ProductUnit } from '../master-data/items/unitTypes';

export interface SaleCashier {
  id: number;
  name: string;
}

export interface SaleProduct {
  id?: number;
  code?: string;
  name?: string;
  unit?: string;
}

export interface SaleItem {
  id: number;
  product: SaleProduct | null;
  quantity: string | number;
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  conversion_factor_snapshot?: string | number | null;
  unit_price: string | number;
  subtotal: string | number;
  stock_before?: string | number;
  stock_after?: string | number;
}

export interface Sale {
  id: number;
  sale_number: string;
  cashier?: SaleCashier | null;
  total_amount: string | number;
  amount_paid?: string | number | null;
  change_amount?: string | number | null;
  note?: string | null;
  is_cancelled: boolean;
  cancelled_at?: string | null;
  cancelled_by?: SaleCashier | null;
  items?: SaleItem[];
  created_at?: string;
}

export interface SaleListResponse {
  data: Sale[];
  links?: unknown;
  meta?: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export interface SaleDetailResponse {
  sale: Sale;
  message?: string;
}

export interface CreateSaleItemInput {
  product_id: number;
  quantity: number;
  unit_id?: number | null;
}

export interface CreateSaleInput {
  note?: string;
  amount_paid?: number | null;
  idempotency_key?: string;
  items: CreateSaleItemInput[];
}

export interface SaleMutationResponse {
  message: string;
  sale: Sale;
}

export interface PosCartLine {
  key: string;
  productId: number;
  productName: string;
  productCode: string;
  baseUnit: string;
  stock: number;
  unitId: number | null;
  unitName: string;
  conversionFactor: number;
  unitPrice: number;
  quantity: number;
}

export type { ProductUnit };
