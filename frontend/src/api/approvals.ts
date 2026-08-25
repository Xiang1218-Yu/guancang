import client from './client';
import type { ApprovalDetail, ApprovalListItem, Decision } from './types';

export async function fetchApprovals(params: { status?: string; mine?: boolean }): Promise<ApprovalListItem[]> {
  const { data } = await client.get<ApprovalListItem[]>('/approvals', {
    params: { status: params.status || undefined, mine: params.mine ? 1 : undefined },
  });
  return data;
}

export async function fetchApproval(id: string): Promise<ApprovalDetail> {
  const { data } = await client.get<ApprovalDetail>(`/approvals/${id}`);
  return data;
}

export async function decideApproval(id: string, payload: { decision: Decision; comment: string }): Promise<void> {
  await client.post(`/approvals/${id}/decide`, payload);
}
