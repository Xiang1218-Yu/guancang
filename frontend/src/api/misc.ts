import client from './client';
import type { AuditLog, EvidenceExport } from './types';

export async function uploadFile(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await client.post<{ objectKey: string }>('/uploads', form);
  return data.objectKey;
}

export function fileUrl(objectKey: string): string {
  return `/api/files/${objectKey}`;
}

export async function createEvidenceExport(payload: { artifactId: string; planId?: string }): Promise<EvidenceExport> {
  const { data } = await client.post<EvidenceExport>('/evidence/exports', payload);
  return data;
}

export async function fetchEvidenceExports(artifactId?: string): Promise<EvidenceExport[]> {
  const { data } = await client.get<EvidenceExport[]>('/evidence/exports', {
    params: { artifactId: artifactId || undefined },
  });
  return data;
}

export function evidenceDownloadUrl(id: string): string {
  return `/api/evidence/exports/${id}/download`;
}

export async function fetchAuditLogs(params: {
  entityType?: string;
  entityId?: string;
  limit?: number;
}): Promise<AuditLog[]> {
  const { data } = await client.get<AuditLog[]>('/audit', {
    params: {
      entityType: params.entityType || undefined,
      entityId: params.entityId || undefined,
      limit: params.limit ?? 100,
    },
  });
  return data;
}
