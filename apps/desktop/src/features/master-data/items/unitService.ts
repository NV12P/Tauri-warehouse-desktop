import { apiRequest } from '../../../services/apiClient';
import type { ProductUnit, ProductUnitInput, ProductUnitListResponse, ProductUnitMutationResponse } from './unitTypes';

export const unitService = {
  async getUnits(productId: number): Promise<ProductUnitListResponse> {
    return await apiRequest<ProductUnitListResponse>(`/items/${productId}/units`, {
      method: 'GET',
    });
  },

  async createUnit(productId: number, input: ProductUnitInput): Promise<ProductUnitMutationResponse> {
    return await apiRequest<ProductUnitMutationResponse>(`/items/${productId}/units`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateUnit(
    productId: number,
    unitId: number,
    input: Partial<ProductUnitInput>
  ): Promise<ProductUnitMutationResponse> {
    return await apiRequest<ProductUnitMutationResponse>(`/items/${productId}/units/${unitId}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
};

export type { ProductUnit };
