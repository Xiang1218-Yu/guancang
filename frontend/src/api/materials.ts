import client from './client';
import type { MaterialBatch, MaterialBatchDetail } from './types';

export async function fetchMaterialBatches(params: { keyword?: string; type?: string }): Promise<MaterialBatch[]> {
  const { data } = await client.get<MaterialBatch[]>('/materials/batches', {
    params: { keyword: params.keyword || undefined, type: params.type || undefined },
  });
  return data;
}

export interface MaterialBatchPayload {
  name: string;
  materialType: string;
  batchNo: string;
  supplier?: string;
  producedAt?: string;
  expiresAt?: string;
  note?: string;
}

export async function createMaterialBatch(payload: MaterialBatchPayload): Promise<MaterialBatch> {
  const { data } = await client.post<MaterialBatch>('/materials/batches', payload);
  return data;
}

export async function fetchMaterialBatch(id: string): Promise<MaterialBatchDetail> {
  const { data } = await client.get<MaterialBatchDetail>(`/materials/batches/${id}`);
  return data;
}
