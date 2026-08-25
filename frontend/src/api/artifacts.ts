import client from './client';
import type {
  Artifact,
  ArtifactDetail,
  ConditionLevel,
  ConditionReport,
  ImageKind,
  InspectionImage,
  Paged,
} from './types';

export interface ArtifactQuery {
  keyword?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchArtifacts(params: ArtifactQuery): Promise<Paged<Artifact>> {
  const { data } = await client.get<Paged<Artifact>>('/artifacts', { params });
  return data;
}

export async function fetchArtifact(id: string): Promise<ArtifactDetail> {
  const { data } = await client.get<ArtifactDetail>(`/artifacts/${id}`);
  return data;
}

export interface ArtifactPayload {
  accessionNo: string;
  name: string;
  category?: string;
  period?: string;
  material?: string;
  location?: string;
  description?: string;
}

export async function createArtifact(payload: ArtifactPayload): Promise<Artifact> {
  const { data } = await client.post<Artifact>('/artifacts', payload);
  return data;
}

export async function updateArtifact(id: string, payload: Partial<ArtifactPayload>): Promise<Artifact> {
  const { data } = await client.patch<Artifact>(`/artifacts/${id}`, payload);
  return data;
}

export async function fetchArtifactImages(id: string): Promise<InspectionImage[]> {
  const { data } = await client.get<InspectionImage[]>(`/artifacts/${id}/images`);
  return data;
}

export async function uploadArtifactImage(
  id: string,
  file: File,
  kind: ImageKind,
  note?: string,
): Promise<InspectionImage> {
  const form = new FormData();
  form.append('file', file);
  form.append('kind', kind);
  if (note) form.append('note', note);
  const { data } = await client.post<InspectionImage>(`/artifacts/${id}/images`, form);
  return data;
}

export async function fetchConditionReports(artifactId: string): Promise<ConditionReport[]> {
  const { data } = await client.get<ConditionReport[]>(`/artifacts/${artifactId}/condition-reports`);
  return data;
}

export interface ConditionReportPayload {
  conditionLevel: ConditionLevel;
  findings: string;
  recommendations?: string;
  imageKeys?: string[];
}

export async function createConditionReport(
  artifactId: string,
  payload: ConditionReportPayload,
): Promise<ConditionReport> {
  const { data } = await client.post<ConditionReport>(`/artifacts/${artifactId}/condition-reports`, payload);
  return data;
}
