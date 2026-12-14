export interface ProductUnit {
  id: number;
  product_id: number;
  name: string;
  conversion_factor: string | number;
  is_base_unit: boolean;
  selling_price: string | number | null;
  purchase_price: string | number | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProductUnitInput {
  name: string;
  conversion_factor: number;
  is_base_unit?: boolean;
  selling_price?: number | null;
  purchase_price?: number | null;
  is_active?: boolean;
}

export interface ProductUnitListResponse {
  data: ProductUnit[];
  message?: string;
}

export interface ProductUnitMutationResponse {
  message: string;
  unit?: ProductUnit;
  data?: ProductUnit;
}
