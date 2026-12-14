export interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export type StockCondition = 'normal' | 'low_stock' | 'out_of_stock';

export interface StockReportRow {
  id: number;
  code: string;
  name: string;
  category: string | null;
  unit: string;
  current_stock: string | number;
  min_stock: string | number;
  stock_condition: StockCondition;
  purchase_price: string | number | null;
  selling_price: string | number | null;
}

export interface StockMovementReportProduct {
  id?: number;
  code?: string;
  name?: string;
  unit?: string;
}

export interface StockMovementReportRow {
  id: number;
  product: StockMovementReportProduct | null;
  movement_type: 'stock_in' | 'stock_out' | 'stock_opname' | 'correction' | 'sale' | 'sale_void';
  quantity: string | number;
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  conversion_factor_snapshot?: string | number | null;
  stock_before: string | number;
  stock_after: string | number;
  reason: string | null;
  source?: {
    type?: string;
    id?: number;
    transaction_number?: string | null;
  } | null;
  performed_by?: {
    id?: number;
    name?: string;
  } | null;
  created_at: string;
}

export interface StockInOutReportProduct {
  code?: string;
  name?: string;
  unit?: string;
  category?: string | null;
}

export interface StockInReportRow {
  id: number;
  transaction_number: string | null;
  transaction_date: string | null;
  product: StockInOutReportProduct | null;
  quantity: string | number;
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  conversion_factor_snapshot?: string | number | null;
  purchase_price: string | number | null;
  total_purchase: string | number | null;
  reason: string | null;
  confirmed_by: string | null;
}

export interface StockOutReportRow {
  id: number;
  transaction_number: string | null;
  transaction_date: string | null;
  product: StockInOutReportProduct | null;
  quantity: string | number;
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  conversion_factor_snapshot?: string | number | null;
  reason: string | null;
  confirmed_by: string | null;
}

export interface StockOpnameReportItem {
  product?: {
    code?: string;
    name?: string;
    unit?: string;
  } | null;
  system_stock: string | number | null;
  physical_stock: string | number | null;
  difference: string | number | null;
  difference_reason: string | null;
}

export interface StockOpnameReportRow {
  id: number;
  opname_number: string;
  opname_date: string | null;
  status: 'draft' | 'confirmed' | 'cancelled';
  items_count: number;
  total_difference: string | number;
  created_by: string | null;
  confirmed_by: string | null;
  items?: StockOpnameReportItem[];
}

export interface SalesReportItem {
  product?: {
    id?: number;
    code?: string;
    name?: string;
    unit?: string;
  } | null;
  quantity: string | number;
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  unit_price: string | number;
  subtotal: string | number;
}

export interface SalesReportRow {
  id: number;
  sale_number: string;
  cashier?: { id?: number; name?: string } | null;
  total_amount: string | number;
  amount_paid?: string | number | null;
  change_amount?: string | number | null;
  items_count?: number;
  note?: string | null;
  is_cancelled: boolean;
  cancelled_at?: string | null;
  cancelled_by?: { id?: number; name?: string } | null;
  items?: SalesReportItem[];
  created_at: string;
}
