import { apiRequest } from '../../services/apiClient';
import type { CreateSaleInput, SaleDetailResponse, SaleListResponse, SaleMutationResponse } from './types';

export interface GetSalesParams {
  date_from?: string;
  date_to?: string;
  is_cancelled?: boolean;
  per_page?: number;
  page?: number;
}

function buildQuery(params: GetSalesParams): string {
  const sp = new URLSearchParams();
  if (params.date_from) sp.append('date_from', params.date_from);
  if (params.date_to) sp.append('date_to', params.date_to);
  if (params.is_cancelled !== undefined) sp.append('is_cancelled', String(params.is_cancelled));
  if (params.per_page) sp.append('per_page', String(params.per_page));
  if (params.page) sp.append('page', String(params.page));
  const q = sp.toString();
  return q ? `?${q}` : '';
}

export const saleService = {
  async getSales(params: GetSalesParams = {}): Promise<SaleListResponse> {
    return await apiRequest<SaleListResponse>(`/kasir/sales${buildQuery(params)}`, {
      method: 'GET',
    });
  },

  async getSale(id: number): Promise<SaleDetailResponse> {
    return await apiRequest<SaleDetailResponse>(`/kasir/sales/${id}`, {
      method: 'GET',
    });
  },

  async createSale(payload: CreateSaleInput): Promise<SaleMutationResponse> {
    return await apiRequest<SaleMutationResponse>('/kasir/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async cancelSale(id: number): Promise<SaleMutationResponse> {
    return await apiRequest<SaleMutationResponse>(`/kasir/sales/${id}/cancel`, {
      method: 'POST',
    });
  },
};
