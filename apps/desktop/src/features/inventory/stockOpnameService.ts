import { apiRequest } from '../../services/apiClient';
import type {
  CreateStockOpnameInput,
  StockOpnameDetailResponse,
  StockOpnameListResponse,
  StockOpnameMutationResponse,
  UpdateStockOpnameItemsInput,
} from './types';

export interface GetOpnamesParams {
  status?: string;
  search?: string;
  per_page?: number;
  page?: number;
}

function buildQuery(params: GetOpnamesParams): string {
  const searchParams = new URLSearchParams();
  if (params.status) searchParams.append('status', params.status);
  if (params.search) searchParams.append('search', params.search);
  if (params.per_page) searchParams.append('per_page', String(params.per_page));
  if (params.page) searchParams.append('page', String(params.page));
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const stockOpnameService = {
  async getOpnames(params: GetOpnamesParams = {}): Promise<StockOpnameListResponse> {
    return await apiRequest<StockOpnameListResponse>(
      `/stock-opnames${buildQuery(params)}`,
      { method: 'GET' }
    );
  },

  async getOpname(id: number): Promise<StockOpnameDetailResponse> {
    return await apiRequest<StockOpnameDetailResponse>(`/stock-opnames/${id}`, {
      method: 'GET',
    });
  },

  async createOpname(payload: CreateStockOpnameInput): Promise<StockOpnameMutationResponse> {
    return await apiRequest<StockOpnameMutationResponse>('/stock-opnames', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateOpnameItems(
    id: number,
    payload: UpdateStockOpnameItemsInput
  ): Promise<StockOpnameMutationResponse> {
    return await apiRequest<StockOpnameMutationResponse>(`/stock-opnames/${id}/items`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async confirmOpname(
    id: number,
    idempotencyKey?: string
  ): Promise<StockOpnameMutationResponse> {
    return await apiRequest<StockOpnameMutationResponse>(`/stock-opnames/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify(
        idempotencyKey ? { idempotency_key: idempotencyKey } : {}
      ),
    });
  },

  async cancelOpname(id: number): Promise<StockOpnameMutationResponse> {
    return await apiRequest<StockOpnameMutationResponse>(`/stock-opnames/${id}/cancel`, {
      method: 'POST',
    });
  },
};
