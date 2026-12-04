import type { Coupon } from '../mockData';

const API_BASE = '/api/exchanges';
const ADMIN_TOKEN = 'admin-secret-token';

const adminHeaders = {
  'Content-Type': 'application/json',
  Authorization: ADMIN_TOKEN,
};

export type ExchangeStatus =
  | 'TROCA SOLICITADA'
  | 'TROCA ACEITA'
  | 'TROCA NEGADA'
  | 'TROCA PROCESSADA';

export interface ExchangeItem {
  vinylId: string;
  title: string;
  quantity: number;
  unitPrice: number;
}

export interface ExchangeRequest {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  status: ExchangeStatus;
  reason: string;
  items: ExchangeItem[];
  totalValue: number;
  generatedCouponCode?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExchangePayload {
  orderId: string;
  customerId: string;
  reason: string;
  items: Array<{ vinylId: string; quantity: number }>;
}

export async function apiCreateExchange(payload: CreateExchangePayload): Promise<ExchangeRequest> {
  const response = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Falha ao solicitar troca.');
  }
  return response.json();
}

export async function apiGetExchanges(status?: string): Promise<ExchangeRequest[]> {
  const url = status && status !== 'Todos' ? `${API_BASE}?status=${encodeURIComponent(status)}` : API_BASE;
  const response = await fetch(url, {
    headers: adminHeaders,
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Falha ao buscar solicitações de troca.');
  }
  return response.json();
}

export async function apiGetCustomerExchanges(customerId: string): Promise<ExchangeRequest[]> {
  const response = await fetch(`${API_BASE}/customer/${encodeURIComponent(customerId)}`);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Falha ao buscar trocas do cliente.');
  }
  return response.json();
}

export async function apiApproveExchange(id: string): Promise<ExchangeRequest> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}/approve`, {
    method: 'PATCH',
    headers: adminHeaders,
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Falha ao aprovar troca.');
  }
  return response.json();
}

export async function apiDenyExchange(id: string): Promise<ExchangeRequest> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}/deny`, {
    method: 'PATCH',
    headers: adminHeaders,
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Falha ao negar troca.');
  }
  return response.json();
}

export async function apiReceiveExchange(id: string): Promise<{ exchange: ExchangeRequest; coupon: Coupon }> {
  const response = await fetch(`${API_BASE}/${encodeURIComponent(id)}/receive`, {
    method: 'PATCH',
    headers: adminHeaders,
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Falha ao registrar recebimento da troca.');
  }
  return response.json();
}
