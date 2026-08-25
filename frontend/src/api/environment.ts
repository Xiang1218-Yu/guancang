import client from './client';
import type { EnvironmentReading } from './types';

export interface ReadingQuery {
  artifactId?: string;
  location?: string;
  from?: string;
  to?: string;
  limit?: number;
}

export async function fetchReadings(params: ReadingQuery): Promise<EnvironmentReading[]> {
  const { data } = await client.get<EnvironmentReading[]>('/environment/readings', {
    params: {
      artifactId: params.artifactId || undefined,
      location: params.location || undefined,
      from: params.from || undefined,
      to: params.to || undefined,
      limit: params.limit ?? 200,
    },
  });
  return data;
}

export interface ReadingPayload {
  artifactId?: string;
  location: string;
  temperature?: number;
  humidity?: number;
  lightLux?: number;
  note?: string;
}

export async function createReading(payload: ReadingPayload): Promise<EnvironmentReading> {
  const { data } = await client.post<EnvironmentReading>('/environment/readings', payload);
  return data;
}

export async function fetchLocations(): Promise<string[]> {
  const { data } = await client.get<string[]>('/environment/locations');
  return data;
}
