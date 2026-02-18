import { AppUser, Customer, Employee, MovementLog, Product, Yawmia } from './types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
const TOKEN_KEY = 'khalid_pro_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function login(username: string, pin: string): Promise<AppUser> {
  const out = await request<{ token: string; user: AppUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, pin }),
  });
  setToken(out.token);
  return out.user;
}

export async function loadSessionUser(): Promise<AppUser | null> {
  if (!getToken()) return null;
  try {
    const out = await request<{ user: AppUser }>('/auth/me', { method: 'GET' });
    return out.user;
  } catch {
    setToken(null);
    return null;
  }
}

export async function logout(): Promise<void> {
  if (getToken()) {
    await request('/auth/logout', { method: 'POST' });
  }
  setToken(null);
}

export async function logYawmia(payload: {
  inout: 'in' | 'out';
  text: string;
  value: number;
  type: string;
  branchId: number;
  status?: 'pending' | 'verified';
}): Promise<void> {
  await request('/yawmia', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logMovement(payload: {
  type: string;
  branchId: number;
  itemName: string;
  qty: number;
  value?: number;
  toBranchId?: number;
}): Promise<void> {
  await request('/movements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createUser(payload: {
  username: string;
  fullName: string;
  role: 'admin' | 'manager' | 'cashier';
  branchId: number | 'all';
  pin: string;
}): Promise<number> {
  const out = await request<{ id: number }>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return out.id;
}

export async function fetchProducts(): Promise<Product[]> {
  const out = await request<{ items: Product[] }>('/products', { method: 'GET' });
  return out.items;
}

export async function fetchCustomers(): Promise<Customer[]> {
  const out = await request<{ items: Customer[] }>('/customers', { method: 'GET' });
  return out.items;
}

export async function createCustomer(payload: {
  cust_name: string;
  phones: string[];
  addresses: string[];
  zoneName?: string;
  zoneCost?: number;
}): Promise<Customer> {
  const out = await request<{ item: Customer }>('/customers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return out.item;
}

export async function fetchEmployees(branchId?: number): Promise<Employee[]> {
  const qs = Number.isFinite(branchId) ? `?branchId=${branchId}` : '';
  const out = await request<{ items: Employee[] }>(`/employees${qs}`, { method: 'GET' });
  return out.items;
}

export async function createEmployee(payload: Omit<Employee, 'id'>): Promise<Employee> {
  const out = await request<{ item: Employee }>('/employees', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return out.item;
}

export async function updateEmployee(id: number, payload: Partial<Employee>): Promise<Employee> {
  const out = await request<{ item: Employee }>(`/employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return out.item;
}

export async function fetchYawmiaAudit(filters: {
  branchId?: number;
  username?: string;
  dateFrom?: string;
  dateTo?: string;
} = {}): Promise<Yawmia[]> {
  const params = new URLSearchParams();
  if (Number.isFinite(filters.branchId)) params.set('branchId', String(filters.branchId));
  if (filters.username) params.set('username', filters.username);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  const out = await request<{ items: Yawmia[] }>(`/audit/yawmia?${params.toString()}`, { method: 'GET' });
  return out.items;
}

export async function fetchMovementAudit(filters: {
  branchId?: number;
  item?: string;
  dateFrom?: string;
  dateTo?: string;
} = {}): Promise<MovementLog[]> {
  const params = new URLSearchParams();
  if (Number.isFinite(filters.branchId)) params.set('branchId', String(filters.branchId));
  if (filters.item) params.set('item', filters.item);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  const out = await request<{ items: MovementLog[] }>(`/audit/movements?${params.toString()}`, { method: 'GET' });
  return out.items;
}

export async function fetchAuditTrail(filters: {
  action?: string;
  actor?: string;
  dateFrom?: string;
  dateTo?: string;
} = {}): Promise<Array<{
  id: number;
  timestamp: string;
  prevHash: string;
  hash: string;
  actorUserId: number;
  actorUsername: string;
  action: string;
  resourceType: string;
  resourceId: number;
  data: unknown;
}>> {
  const params = new URLSearchParams();
  if (filters.action) params.set('action', filters.action);
  if (filters.actor) params.set('actor', filters.actor);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  const out = await request<{ items: Array<{
    id: number;
    timestamp: string;
    prevHash: string;
    hash: string;
    actorUserId: number;
    actorUsername: string;
    action: string;
    resourceType: string;
    resourceId: number;
    data: unknown;
  }> }>(`/audit/trail?${params.toString()}`, { method: 'GET' });
  return out.items;
}

export async function fetchAuditVerify(): Promise<{ valid: boolean; brokenAtId?: number; reason?: string; count: number }> {
  return request<{ valid: boolean; brokenAtId?: number; reason?: string; count: number }>('/audit/verify', {
    method: 'GET',
  });
}

export interface AuditReview {
  id: number;
  reviewerUserId: number;
  reviewerUsername: string;
  severity: 'low' | 'medium' | 'high';
  note: string;
  reviewedThroughId: number;
  trailHash: string;
  branchId?: number;
  resolved?: boolean;
  resolvedAt?: string;
  resolvedByUserId?: number;
  resolvedByUsername?: string;
  createdAt: string;
}

export interface AuditGovernancePolicy {
  defaultUnreviewedThreshold: number;
  branchThresholds: Record<string, number>;
  blockSeverityAtOrAbove: 'none' | 'low' | 'medium' | 'high';
  highSeverityResolveRoles: Array<'admin' | 'manager' | 'cashier'>;
}

export async function fetchAuditReviews(): Promise<AuditReview[]> {
  const out = await request<{ items: AuditReview[] }>('/audit/reviews', { method: 'GET' });
  return out.items;
}

export async function createAuditReview(payload: {
  note: string;
  severity: 'low' | 'medium' | 'high';
  reviewedThroughId: number;
  trailHash: string;
  branchId?: number;
}): Promise<AuditReview> {
  const out = await request<{ item: AuditReview }>('/audit/reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return out.item;
}

export async function resolveAuditReview(id: number): Promise<AuditReview> {
  const out = await request<{ item: AuditReview }>(`/audit/reviews/${id}/resolve`, {
    method: 'POST',
  });
  return out.item;
}

export async function fetchAuditGovernanceStatus(branchId?: number): Promise<{
  threshold: number;
  branchId?: number;
  lastReviewedId: number;
  unreviewedCount: number;
  openHighSeverityCount: number;
  openBlockingSeverityCount: number;
  blockSeverityAtOrAbove: 'none' | 'low' | 'medium' | 'high';
  blockShiftClose: boolean;
}> {
  const qs = Number.isFinite(branchId) ? `?branchId=${branchId}` : '';
  return request(`/audit/governance-status${qs}`, { method: 'GET' });
}

export async function fetchAuditGovernancePolicy(): Promise<AuditGovernancePolicy> {
  const out = await request<{ policy: AuditGovernancePolicy }>('/audit/governance-policy', { method: 'GET' });
  return out.policy;
}

export async function updateAuditGovernancePolicy(payload: AuditGovernancePolicy): Promise<AuditGovernancePolicy> {
  const out = await request<{ policy: AuditGovernancePolicy }>('/audit/governance-policy', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return out.policy;
}

export async function finalizeOrderTransaction(payload: {
  customerId?: number;
  selectedAddress?: string;
  items: Array<{ id: number; barcode: string; name: string; quantity: number; selling_price: number; inv_no?: number; specs?: unknown[] }>;
  total: number;
  paymentMethod: 'cash' | 'transfer';
  orderType: 'takeaway' | 'delivery' | 'dinein';
  notes?: string;
  branchId: number;
}) {
  return request<{
    order: {
      id: number;
      customerId?: number | null;
      items: Array<{ id: number; barcode: string; name: string; quantity: number; selling_price: number }>;
      total: number;
      paymentMethod: 'cash' | 'transfer';
      orderType: 'takeaway' | 'delivery' | 'dinein';
      selectedAddress?: string;
      notes?: string;
      deliveryStatus: 'paid';
      timestamp: string;
      branchId: number;
    };
    yawmia: {
      id: number;
      yawmia_date: string;
      username: string;
      inout: 'in' | 'out';
      text: string;
      value: number;
      type: string;
      branchId: number;
      status: 'pending' | 'verified';
    };
    customer?: Customer | null;
  }>('/transactions/finalize-order', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function approveTransferTransaction(payload: {
  request: {
    id: number;
    branchId: number;
    branchName: string;
    materialName: string;
    qty: number;
    unit: string;
    status: 'pending' | 'approved' | 'received';
  };
  availableQty: number;
}) {
  return request<{ status: 'approved'; movement: MovementLog }>('/transactions/approve-transfer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function confirmReceiptTransaction(payload: {
  request: {
    id: number;
    branchId: number;
    branchName: string;
    materialName: string;
    qty: number;
    unit: string;
    status: 'pending' | 'approved' | 'received';
  };
}) {
  return request<{ status: 'received'; movement: MovementLog }>('/transactions/confirm-receipt', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
