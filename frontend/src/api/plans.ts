import client from './client';
import type { PlanDetail, PlanStage, PlanSummary } from './types';

export async function fetchPlans(params: { artifactId?: string; status?: string }): Promise<PlanSummary[]> {
  const { data } = await client.get<PlanSummary[]>('/plans', { params });
  return data;
}

export async function createPlan(payload: { artifactId: string; title: string; objective: string }): Promise<PlanDetail> {
  const { data } = await client.post<PlanDetail>('/plans', payload);
  return data;
}

export async function fetchPlan(id: string, envRange?: { envFrom?: string; envTo?: string }): Promise<PlanDetail> {
  const { data } = await client.get<PlanDetail>(`/plans/${id}`, { params: envRange });
  return data;
}

export async function updatePlan(id: string, payload: { title?: string; objective?: string }): Promise<PlanDetail> {
  const { data } = await client.patch<PlanDetail>(`/plans/${id}`, payload);
  return data;
}

export interface StagePayload {
  sequence?: number;
  name: string;
  description?: string;
  method?: string;
  plannedStart?: string;
  plannedEnd?: string;
}

export async function addStage(planId: string, payload: StagePayload): Promise<PlanStage> {
  const { data } = await client.post<PlanStage>(`/plans/${planId}/stages`, payload);
  return data;
}

export async function updateStage(planId: string, stageId: string, payload: Partial<StagePayload>): Promise<PlanStage> {
  const { data } = await client.patch<PlanStage>(`/plans/${planId}/stages/${stageId}`, payload);
  return data;
}

export async function deleteStage(planId: string, stageId: string): Promise<void> {
  await client.delete(`/plans/${planId}/stages/${stageId}`);
}

export async function addPlanMaterial(
  planId: string,
  payload: { materialBatchId: string; stageId?: string; quantity: number; unit: string },
): Promise<void> {
  await client.post(`/plans/${planId}/materials`, payload);
}

export async function deletePlanMaterial(planId: string, planMaterialId: string): Promise<void> {
  await client.delete(`/plans/${planId}/materials/${planMaterialId}`);
}

export async function submitPlan(id: string): Promise<void> {
  await client.post(`/plans/${id}/submit`);
}

export async function startPlan(id: string): Promise<void> {
  await client.post(`/plans/${id}/start`);
}

export async function completePlan(id: string): Promise<void> {
  await client.post(`/plans/${id}/complete`);
}

export async function addOperationLog(
  planId: string,
  payload: { stageId?: string; action: string; detail?: string; imageKeys?: string[] },
): Promise<void> {
  await client.post(`/plans/${planId}/operations`, payload);
}
