export type TransactionType = 'stock_in' | 'stock_out' | 'correction' | 'stock_opname';
export type TransactionStatus = 'draft' | 'confirmed' | 'cancelled';

export interface TransactionProduct {
  id: number;
  code: string;
  name: string;
  unit: string;
}

export interface StockTransactionItem {
  id: number;
  product: TransactionProduct;
  quantity: string | number;
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  conversion_factor_snapshot?: string | number | null;
  purchase_price: string | number | null;
  total_purchase: string | number | null;
  stock_before: string | number;
  stock_after: string | number;
  note?: string | null;
}

export interface StockTransactionUser {
  id: number;
  name: string;
}

export interface StockTransaction {
  id: number;
  transaction_number: string;
  type: TransactionType;
  status: TransactionStatus;
  transaction_date: string;
  note: string | null;
  reason: string | null;
  idempotency_key?: string | null;
  items_count?: number;
  items?: StockTransactionItem[];
  created_by: StockTransactionUser;
  confirmed_by?: StockTransactionUser | null;
  confirmed_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface StockTransactionItemInput {
  product_id: number;
  quantity: number;
  purchase_price?: number;
  unit_id?: number | null;
}

export interface CreateStockInInput {
  transaction_date: string;
  note?: string;
  idempotency_key?: string;
  items: StockTransactionItemInput[];
}

export interface CreateStockOutInput {
  transaction_date: string;
  note?: string;
  reason?: string;
  idempotency_key?: string;
  items: Array<{
    product_id: number;
    quantity: number;
    unit_id?: number | null;
  }>;
}

/** PUT /stock-transactions/{id} — hanya untuk transaksi berstatus draft. */
export interface UpdateStockTransactionInput {
  transaction_date?: string;
  note?: string | null;
  reason?: string | null;
  items?: StockTransactionItemInput[];
}

/** Satu baris audit log pergerakan stok (immutable). */
export type MovementType = 'stock_in' | 'stock_out' | 'stock_opname' | 'correction' | 'sale' | 'sale_void';

export interface StockMovement {
  id: number;
  product: TransactionProduct;
  movement_type: MovementType;
  /** Bertanda tangan: positif = stok bertambah, negatif = stok berkurang. */
  quantity: string | number;
  /** Absolute amount in base unit (NULL for legacy rows) */
  quantity_base?: string | number | null;
  unit_name_snapshot?: string | null;
  conversion_factor_snapshot?: string | number | null;
  stock_before: string | number;
  stock_after: string | number;
  reason: string | null;
  source?: {
    type: string;
    id: number;
    transaction_number?: string | null;
  } | null;
  performed_by: StockTransactionUser;
  created_at: string;
}

export interface StockMovementListResponse {
  data: StockMovement[];
  links?: {
    first?: string;
    last?: string;
    prev?: string | null;
    next?: string | null;
  };
  meta?: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export interface StockMovementDetailResponse {
  movement: StockMovement;
  message?: string;
}

export interface StockTransactionListResponse {
  data: StockTransaction[];
  links?: {
    first?: string;
    last?: string;
    prev?: string | null;
    next?: string | null;
  };
  meta?: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export interface StockTransactionDetailResponse {
  transaction: StockTransaction;
  message?: string;
}

export interface StockTransactionMutationResponse {
  message: string;
  transaction: StockTransaction;
}

export interface CreateStockCorrectionItemInput {
  product_id: number;
  /** Signed: positive = tambah stok, negative = kurangi stok. Tidak boleh 0. */
  quantity: number;
  note?: string;
}

export interface CreateStockCorrectionInput {
  transaction_date: string;
  reason: string;
  items: CreateStockCorrectionItemInput[];
  idempotency_key?: string;
}

export interface StockCorrectionMutationResponse {
  message: string;
  transaction: StockTransaction;
}

export type StockOpnameStatus = 'draft' | 'confirmed' | 'cancelled';

export interface StockOpnameUser {
  id: number;
  name: string;
}

export interface StockOpnameProduct {
  id: number;
  code: string;
  name: string;
  unit?: string;
}

export interface StockOpnameItem {
  id: number;
  stock_opname_id?: number;
  product_id?: number;
  system_stock: string | number;
  physical_stock: string | number | null;
  difference: string | number | null;
  difference_reason: string | null;
  product: StockOpnameProduct | null;
}

export interface StockOpname {
  id: number;
  opname_number: string;
  opname_date: string;
  status: StockOpnameStatus;
  note: string | null;
  idempotency_key?: string | null;
  items_count?: number;
  items?: StockOpnameItem[];
  created_by?: StockOpnameUser | null;
  confirmed_by?: StockOpnameUser | null;
  confirmed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface StockOpnameListResponse {
  message?: string;
  data: StockOpname[];
  meta?: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
}

export interface StockOpnameDetailResponse {
  message?: string;
  data: StockOpname;
}

export interface CreateStockOpnameInput {
  opname_date: string;
  note?: string;
  items: Array<{ product_id: number }>;
  idempotency_key?: string;
}

export interface UpdateStockOpnameItemsInput {
  items: Array<{
    id: number;
    physical_stock: number | null;
    difference_reason?: string | null;
  }>;
}

export interface StockOpnameMutationResponse {
  message: string;
  data: StockOpname;
}
