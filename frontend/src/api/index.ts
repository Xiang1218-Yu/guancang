import api from './client';
import type {
  User, Collection, CollectionImage, ConditionAssessment,
  RestorationPlan, RestorationStep, Approval, AuditLog,
  Material, MaterialUsage, OperationLog, EnvironmentObservation,
  PaginatedResult, DashboardStats,
} from '../types';

export const authApi = {
  login: (username: string, password: string) =>
    api.post<{ accessToken: string; user: User }>('/auth/login', { username, password }).then(r => r.data),
  me: () => api.get<User>('/auth/me').then(r => r.data),
  users: () => api.get<User[]>('/auth/users').then(r => r.data),
};

export const collectionsApi = {
  list: (params?: { page?: number; limit?: number; keyword?: string; status?: string }) =>
    api.get<PaginatedResult<Collection>>('/collections', { params }).then(r => r.data),
  get: (id: string) => api.get<Collection>(`/collections/${id}`).then(r => r.data),
  create: (data: Partial<Collection>) => api.post<Collection>('/collections', data).then(r => r.data),
  update: (id: string, data: Partial<Collection>) => api.patch<Collection>(`/collections/${id}`, data).then(r => r.data),
  delete: (id: string) => api.delete(`/collections/${id}`),
  addImage: (id: string, data: Partial<CollectionImage>) =>
    api.post<CollectionImage>(`/collections/${id}/images`, data).then(r => r.data),
  getImages: (id: string) => api.get<CollectionImage[]>(`/collections/${id}/images`).then(r => r.data),
  deleteImage: (imageId: string) => api.delete(`/collections/images/${imageId}`),
  addAssessment: (id: string, data: Partial<ConditionAssessment>) =>
    api.post<ConditionAssessment>(`/collections/${id}/assessments`, data).then(r => r.data),
  getAssessments: (id: string) => api.get<ConditionAssessment[]>(`/collections/${id}/assessments`).then(r => r.data),
  timeline: (id: string) => api.get<any[]>(`/collections/${id}/timeline`).then(r => r.data),
};

export const plansApi = {
  list: (params?: { page?: number; limit?: number; status?: string; collectionId?: string; keyword?: string }) =>
    api.get<PaginatedResult<RestorationPlan>>('/restoration-plans', { params }).then(r => r.data),
  get: (id: string) => api.get<RestorationPlan>(`/restoration-plans/${id}`).then(r => r.data),
  create: (data: Partial<RestorationPlan>) => api.post<RestorationPlan>('/restoration-plans', data).then(r => r.data),
  update: (id: string, data: Partial<RestorationPlan>) => api.patch<RestorationPlan>(`/restoration-plans/${id}`, data).then(r => r.data),
  submit: (id: string) => api.post(`/restoration-plans/${id}/submit`).then(r => r.data),
  start: (id: string) => api.post(`/restoration-plans/${id}/start`).then(r => r.data),
  complete: (id: string) => api.post(`/restoration-plans/${id}/complete`).then(r => r.data),
  addStep: (id: string, data: Partial<RestorationStep>) =>
    api.post<RestorationStep>(`/restoration-plans/${id}/steps`, data).then(r => r.data),
  updateStep: (id: string, stepId: string, data: Partial<RestorationStep>) =>
    api.patch<RestorationStep>(`/restoration-plans/${id}/steps/${stepId}`, data).then(r => r.data),
  deleteStep: (id: string, stepId: string) => api.delete(`/restoration-plans/${id}/steps/${stepId}`),
  startStep: (id: string, stepId: string) => api.post(`/restoration-plans/${id}/steps/${stepId}/start`).then(r => r.data),
  completeStep: (id: string, stepId: string) => api.post(`/restoration-plans/${id}/steps/${stepId}/complete`).then(r => r.data),
  addLog: (id: string, data: Partial<OperationLog>) =>
    api.post<OperationLog>(`/restoration-plans/${id}/logs`, data).then(r => r.data),
  getLogs: (id: string) => api.get<OperationLog[]>(`/restoration-plans/${id}/logs`).then(r => r.data),
  resubmit: (id: string) => api.post(`/restoration-plans/${id}/resubmit`).then(r => r.data),
  history: (collectionId: string) =>
    api.get<RestorationPlan[]>(`/restoration-plans/collection/${collectionId}/history`).then(r => r.data),
};

export const approvalsApi = {
  queue: (params?: { page?: number; limit?: number; stage?: string }) =>
    api.get<PaginatedResult<Approval>>('/approvals/queue', { params }).then(r => r.data),
  getByPlan: (planId: string) => api.get<Approval[]>(`/approvals/plan/${planId}`).then(r => r.data),
  get: (id: string) => api.get<Approval>(`/approvals/${id}`).then(r => r.data),
  request: (planId: string) => api.post(`/approvals/plan/${planId}/request`).then(r => r.data),
  decide: (id: string, data: { decision: string; comments?: string; conditions?: string }) =>
    api.post(`/approvals/${id}/decide`, data).then(r => r.data),
  auditTrail: (planId: string) => api.get<AuditLog[]>(`/approvals/audit/plan/${planId}`).then(r => r.data),
};

export const materialsApi = {
  list: (params?: { page?: number; limit?: number; keyword?: string; category?: string }) =>
    api.get<PaginatedResult<Material>>('/materials', { params }).then(r => r.data),
  get: (id: string) => api.get<Material>(`/materials/${id}`).then(r => r.data),
  create: (data: Partial<Material>) => api.post<Material>('/materials', data).then(r => r.data),
  update: (id: string, data: Partial<Material>) => api.patch<Material>(`/materials/${id}`, data).then(r => r.data),
  delete: (id: string) => api.delete(`/materials/${id}`),
  addUsage: (id: string, data: { planId: string; stepId?: string; quantity: number; unit?: string; purpose?: string }) =>
    api.post(`/materials/${id}/usages`, data).then(r => r.data),
  getUsages: (id: string) => api.get<MaterialUsage[]>(`/materials/${id}/usages`).then(r => r.data),
  trace: (batchNumber: string) => api.get(`/materials/trace/${batchNumber}`).then(r => r.data),
  usagesByPlan: (planId: string) => api.get<MaterialUsage[]>(`/materials/usages/plan/${planId}`).then(r => r.data),
};

export const environmentApi = {
  list: (params?: { page?: number; limit?: number; collectionId?: string; startDate?: string; endDate?: string; observationLocation?: string }) =>
    api.get<PaginatedResult<EnvironmentObservation>>('/environment', { params }).then(r => r.data),
  get: (id: string) => api.get<EnvironmentObservation>(`/environment/${id}`).then(r => r.data),
  create: (data: Partial<EnvironmentObservation>) => api.post<EnvironmentObservation>('/environment', data).then(r => r.data),
  update: (id: string, data: Partial<EnvironmentObservation>) => api.patch<EnvironmentObservation>(`/environment/${id}`, data).then(r => r.data),
  delete: (id: string) => api.delete(`/environment/${id}`),
  byCollection: (collectionId: string) => api.get<EnvironmentObservation[]>(`/environment/collection/${collectionId}`).then(r => r.data),
  summary: (collectionId: string) => api.get(`/environment/collection/${collectionId}/summary`).then(r => r.data),
  batch: (observations: Partial<EnvironmentObservation>[]) =>
    api.post('/environment/batch', { observations }).then(r => r.data),
};

export const evidenceApi = {
  collection: (id: string) => api.get(`/evidence/collection/${id}`).then(r => r.data),
  plan: (id: string) => api.get(`/evidence/plan/${id}`).then(r => r.data),
  collectionExportUrl: (id: string) => `/api/evidence/collection/${id}/export`,
  planExportUrl: (id: string) => `/api/evidence/plan/${id}/export`,
  auditTrail: (planId: string) => api.get(`/evidence/audit-trail/${planId}`).then(r => r.data),
};

export const storageApi = {
  uploadUrl: '/api/storage/upload',
  uploadMultipleUrl: '/api/storage/upload/multiple',
  upload: async (file: File, imageType: string, collectionId: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('imageType', imageType);
    form.append('collectionId', collectionId);
    const token = localStorage.getItem('token');
    const res = await fetch(storageApi.uploadUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    return res.json();
  },
};

export const dashboardApi = {
  stats: () => api.get<DashboardStats>('/dashboard/stats').then(r => r.data),
  trends: () => api.get('/dashboard/trends').then(r => r.data),
  roleDashboard: (role: string) => api.get(`/dashboard/role/${role}`).then(r => r.data),
};
