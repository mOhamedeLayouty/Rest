import http from 'node:http';
import { createSession, deleteSession, getSessionUser } from './auth.mjs';
import { appendAudit, createUser, getUserByUsername, nextId, persist, store, verifyAuditTrail, verifyPin } from './db.mjs';

const PORT = Number(process.env.API_PORT || 3001);
const ALLOWED_ORIGIN = process.env.APP_ORIGIN || 'http://localhost:3000';
const USER_ROLES = ['admin', 'manager', 'cashier'];
const SEVERITY_RANK = { low: 1, medium: 2, high: 3 };

const ROLE_PERMS = {
  admin: new Set([
    'manage_users',
    'manage_master_data',
    'finalize_order',
    'approve_transfer',
    'confirm_receipt',
    'create_yawmia',
    'create_movement',
    'manage_customers',
    'manage_employees',
    'view_audit',
  ]),
  manager: new Set([
    'finalize_order',
    'confirm_receipt',
    'create_yawmia',
    'manage_customers',
    'manage_employees',
    'view_audit',
  ]),
  cashier: new Set([
    'finalize_order',
    'create_yawmia',
    'manage_customers',
  ]),
};

function send(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  });
  res.end(JSON.stringify(payload));
}

function parseJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  return h.slice(7).trim();
}

function requireAuth(req, res) {
  const token = getBearerToken(req);
  if (!token) {
    send(res, 401, { error: 'Unauthorized' });
    return null;
  }
  const user = getSessionUser(token);
  if (!user) {
    send(res, 401, { error: 'Unauthorized' });
    return null;
  }
  return { user, token };
}

function requirePermission(req, res, permission) {
  const auth = requireAuth(req, res);
  if (!auth) return null;
  const perms = ROLE_PERMS[auth.user.role] || new Set();
  if (!perms.has(permission)) {
    send(res, 403, { error: 'Forbidden' });
    return null;
  }
  return auth;
}

function parseUrl(req) {
  return new URL(req.url || '/', `http://localhost:${PORT}`);
}

function parseOptionalBranchId(value) {
  if (value == null || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizePolicy(raw) {
  const input = raw || {};
  const defaultThreshold = Number(input.defaultUnreviewedThreshold);
  const defaultUnreviewedThreshold = Number.isFinite(defaultThreshold) && defaultThreshold >= 0
    ? Math.floor(defaultThreshold)
    : 10;

  const sourceBranchThresholds = input.branchThresholds && typeof input.branchThresholds === 'object'
    ? input.branchThresholds
    : {};
  const branchThresholds = Object.fromEntries(
    Object.entries(sourceBranchThresholds).flatMap(([key, value]) => {
      const k = Number(key);
      const v = Number(value);
      if (!Number.isFinite(k) || !Number.isFinite(v) || v < 0) return [];
      return [[String(Math.floor(k)), Math.floor(v)]];
    }),
  );

  const blockSeverityAtOrAbove = ['low', 'medium', 'high', 'none'].includes(input.blockSeverityAtOrAbove)
    ? input.blockSeverityAtOrAbove
    : 'high';
  const highSeverityResolveRoles = Array.isArray(input.highSeverityResolveRoles)
    ? input.highSeverityResolveRoles.filter((role) => USER_ROLES.includes(role))
    : ['admin'];

  return {
    defaultUnreviewedThreshold,
    branchThresholds,
    blockSeverityAtOrAbove,
    highSeverityResolveRoles: highSeverityResolveRoles.length > 0 ? highSeverityResolveRoles : ['admin'],
  };
}

function auditRowBranchId(row) {
  const data = row && typeof row === 'object' ? row.data : undefined;
  if (!data || typeof data !== 'object') return undefined;
  const branchId = parseOptionalBranchId(data.branchId);
  if (Number.isFinite(branchId)) return branchId;
  const toBranchId = parseOptionalBranchId(data.toBranchId);
  if (Number.isFinite(toBranchId)) return toBranchId;
  return undefined;
}

function severityBlocks(rule, severity) {
  if (rule === 'none') return false;
  return SEVERITY_RANK[severity] >= SEVERITY_RANK[rule];
}

function audit(auth, action, resourceType, resourceId, data = {}) {
  appendAudit({
    actorUserId: auth.user.id,
    actorUsername: auth.user.username,
    action,
    resourceType,
    resourceId,
    data,
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = parseUrl(req);
    const pathname = url.pathname;
    if (req.method === 'OPTIONS') return send(res, 204, {});

    if (pathname === '/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, service: 'khalid-pro-api' });
    }

    if (pathname === '/auth/login' && req.method === 'POST') {
      const body = await parseJson(req);
      const username = String(body.username || '').trim().toLowerCase();
      const pin = String(body.pin || '').trim();
      if (!username || !pin) return send(res, 400, { error: 'Username and PIN are required' });

      const user = getUserByUsername(username);
      if (!user || !user.isActive) return send(res, 401, { error: 'Invalid credentials' });
      const valid = verifyPin(pin, user.pinHash, user.pinSalt);
      if (!valid) return send(res, 401, { error: 'Invalid credentials' });

      const token = createSession(user.id);
      return send(res, 200, {
        token,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          role: user.role,
          branchId: user.branchId,
        },
      });
    }

    if (pathname === '/auth/me' && req.method === 'GET') {
      const auth = requireAuth(req, res);
      if (!auth) return;
      return send(res, 200, { user: auth.user });
    }

    if (pathname === '/auth/logout' && req.method === 'POST') {
      const auth = requireAuth(req, res);
      if (!auth) return;
      deleteSession(auth.token);
      return send(res, 200, { ok: true });
    }

    if (pathname === '/users' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'manage_users');
      if (!auth) return;

      const body = await parseJson(req);
      const username = String(body.username || '').trim().toLowerCase();
      const fullName = String(body.fullName || '').trim();
      const role = body.role;
      const pin = String(body.pin || '').trim();
      const branchId = body.branchId === 'all' ? 'all' : Number(body.branchId);

      if (!username || !fullName || !pin) return send(res, 400, { error: 'Missing required fields' });
      if (!['admin', 'manager', 'cashier'].includes(role)) return send(res, 400, { error: 'Invalid role' });
      if (pin.length < 4) return send(res, 400, { error: 'PIN must be at least 4 chars' });
      if (getUserByUsername(username)) return send(res, 409, { error: 'Username already exists' });

      const id = createUser({
        username,
        fullName,
        role,
        branchId: branchId === 'all' ? 'all' : (Number.isFinite(branchId) ? branchId : 1),
        pin,
      });
      audit(auth, 'users.create', 'user', id, { username, role, branchId });
      return send(res, 201, { id });
    }

    if (pathname === '/yawmia' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'create_yawmia');
      if (!auth) return;

      const body = await parseJson(req);
      const inout = body.inout;
      const text = String(body.text || '').trim();
      const type = String(body.type || '').trim();
      const value = Number(body.value);
      const branchId = Number(body.branchId);
      const status = body.status === 'verified' ? 'verified' : 'pending';

      if (!['in', 'out'].includes(inout) || !text || !type || !Number.isFinite(value) || value <= 0 || !Number.isFinite(branchId)) {
        return send(res, 400, { error: 'Invalid yawmia payload' });
      }

      const id = nextId('yawmiaId');
      store.yawmia.push({
        id,
        yawmia_date: new Date().toISOString(),
        username: auth.user.fullName,
        inout,
        text,
        value,
        type,
        branchId,
        status,
        createdAt: new Date().toISOString(),
      });
      persist();
      audit(auth, 'yawmia.create', 'yawmia', id, { inout, type, value, branchId, status });
      return send(res, 201, { id });
    }

    if (pathname === '/movements' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'create_movement');
      if (!auth) return;

      const body = await parseJson(req);
      const type = String(body.type || '').trim();
      const itemName = String(body.itemName || '').trim();
      const qty = Number(body.qty);
      const value = Number(body.value || 0);
      const branchId = Number(body.branchId);
      const toBranchId = body.toBranchId == null ? undefined : Number(body.toBranchId);

      if (!type || !itemName || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(branchId)) {
        return send(res, 400, { error: 'Invalid movement payload' });
      }

      const id = nextId('movementId');
      store.movements.push({
        id,
        type,
        branchId,
        itemName,
        qty,
        value: Number.isFinite(value) ? value : 0,
        date: new Date().toISOString(),
        toBranchId,
      });
      persist();
      audit(auth, 'movements.create', 'movement', id, { type, itemName, qty, branchId, toBranchId });
      return send(res, 201, { id });
    }

    if (pathname === '/transactions/finalize-order' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'finalize_order');
      if (!auth) return;
      const body = await parseJson(req);

      const items = Array.isArray(body.items) ? body.items : [];
      const total = Number(body.total);
      const orderType = String(body.orderType || '');
      const paymentMethod = String(body.paymentMethod || 'cash');
      const customerId = body.customerId == null ? null : Number(body.customerId);
      const selectedAddress = body.selectedAddress ? String(body.selectedAddress) : undefined;
      const notes = body.notes ? String(body.notes) : undefined;
      const branchId = Number(body.branchId);

      if (!items.length || !Number.isFinite(total) || total <= 0 || !Number.isFinite(branchId)) {
        return send(res, 400, { error: 'Invalid order payload' });
      }
      if (!['takeaway', 'delivery', 'dinein'].includes(orderType)) {
        return send(res, 400, { error: 'Invalid order type' });
      }
      if (!['cash', 'transfer'].includes(paymentMethod)) {
        return send(res, 400, { error: 'Invalid payment method' });
      }

      const orderId = nextId('orderId');
      const timestamp = new Date().toISOString();
      const order = {
        id: orderId,
        customerId,
        items,
        total,
        paymentMethod,
        orderType,
        selectedAddress,
        notes,
        deliveryStatus: 'paid',
        timestamp,
        branchId,
      };
      const yawmiaId = nextId('yawmiaId');
      const yawmia = {
        id: yawmiaId,
        yawmia_date: timestamp,
        username: auth.user.fullName,
        inout: 'in',
        text: `مبيعات POS - فاتورة #${String(orderId).slice(-6)}`,
        value: total,
        type: 'مبيعات',
        branchId,
        status: 'pending',
        createdAt: timestamp,
      };

      let customer = null;
      if (Number.isFinite(customerId)) {
        const idx = store.customers.findIndex(c => c.cust_id === customerId);
        if (idx >= 0) {
          const current = store.customers[idx];
          const next = {
            ...current,
            totalSpent: Number(current.totalSpent || 0) + total,
            orderCount: Number(current.orderCount || 0) + 1,
            lastVisit: timestamp,
            lastOrderSummary: items.map(i => `${i.quantity}x ${i.name}`).join(', '),
            orderHistory: [
              {
                id: orderId,
                date: timestamp,
                total,
                itemsSummary: items.map(i => `${i.quantity}x ${i.name}`).join(', '),
              },
              ...(Array.isArray(current.orderHistory) ? current.orderHistory : []),
            ],
          };
          store.customers[idx] = next;
          customer = next;
        }
      }

      store.orders.push(order);
      store.yawmia.push(yawmia);
      persist();
      audit(auth, 'transactions.finalize_order', 'order', orderId, { total, orderType, paymentMethod, branchId, customerId });

      return send(res, 201, { order, yawmia, customer });
    }

    if (pathname === '/transactions/approve-transfer' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'approve_transfer');
      if (!auth) return;
      const body = await parseJson(req);
      const request = body.request || {};
      const requestId = Number(request.id);
      const branchId = Number(request.branchId);
      const qty = Number(request.qty);
      const materialName = String(request.materialName || '').trim();
      const branchName = String(request.branchName || '').trim();
      const availableQty = Number(body.availableQty);

      if (!Number.isFinite(requestId) || !Number.isFinite(branchId) || !Number.isFinite(qty) || qty <= 0 || !materialName) {
        return send(res, 400, { error: 'Invalid transfer payload' });
      }
      if (Number.isFinite(availableQty) && availableQty < qty) {
        return send(res, 409, { error: 'Insufficient stock for approval' });
      }

      const movementId = nextId('movementId');
      const date = new Date().toISOString();
      const movement = {
        id: movementId,
        type: `تحويل صادر لـ ${branchName || `فرع ${branchId}`}`,
        branchId: 0,
        itemName: materialName,
        qty,
        value: 0,
        date,
        toBranchId: branchId,
      };
      store.movements.push(movement);

      const existing = store.transferRequests.find(r => r.id === requestId);
      if (existing) {
        existing.status = 'approved';
        existing.updatedAt = date;
      } else {
        const transferId = nextId('transferId');
        store.transferRequests.push({
          id: requestId,
          internalId: transferId,
          ...request,
          status: 'approved',
          createdAt: date,
          updatedAt: date,
        });
      }

      persist();
      audit(auth, 'transactions.approve_transfer', 'transfer_request', requestId, { branchId, materialName, qty });
      return send(res, 200, { status: 'approved', movement });
    }

    if (pathname === '/transactions/confirm-receipt' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'confirm_receipt');
      if (!auth) return;
      const body = await parseJson(req);
      const request = body.request || {};
      const requestId = Number(request.id);
      const branchId = Number(request.branchId);
      const qty = Number(request.qty);
      const materialName = String(request.materialName || '').trim();
      const branchName = String(request.branchName || '').trim();

      if (!Number.isFinite(requestId) || !Number.isFinite(branchId) || !Number.isFinite(qty) || qty <= 0 || !materialName) {
        return send(res, 400, { error: 'Invalid receipt payload' });
      }

      const existing = store.transferRequests.find(r => r.id === requestId);
      if (!existing || existing.status !== 'approved') {
        return send(res, 409, { error: 'Transfer must be approved before receipt confirmation' });
      }

      const movementId = nextId('movementId');
      const date = new Date().toISOString();
      const movement = {
        id: movementId,
        type: `تأكيد استلام وارد - ${branchName || `فرع ${branchId}`}`,
        branchId,
        itemName: materialName,
        qty,
        value: 0,
        date,
      };
      store.movements.push(movement);

      existing.status = 'received';
      existing.updatedAt = date;
      persist();
      audit(auth, 'transactions.confirm_receipt', 'transfer_request', requestId, { branchId, materialName, qty });
      return send(res, 200, { status: 'received', movement });
    }

    if (pathname === '/products' && req.method === 'GET') {
      const auth = requireAuth(req, res);
      if (!auth) return;
      return send(res, 200, { items: store.products });
    }

    if (pathname === '/products' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'manage_master_data');
      if (!auth) return;
      const body = await parseJson(req);
      const name = String(body.name || '').trim();
      const barcode = String(body.barcode || '').trim();
      const saleprice = Number(body.saleprice);
      const buy_price = Number(body.buy_price || 0);
      const quantity = Number(body.quantity || 0);
      const category = String(body.category || '').trim() || undefined;
      if (!name || !barcode || !Number.isFinite(saleprice) || saleprice <= 0) {
        return send(res, 400, { error: 'Invalid product payload' });
      }
      if (store.products.some(p => p.barcode === barcode)) {
        return send(res, 409, { error: 'Barcode already exists' });
      }
      const id = nextId('productId');
      const product = { id, name, barcode, saleprice, buy_price, quantity, category };
      store.products.push(product);
      persist();
      audit(auth, 'products.create', 'product', id, { barcode, name, saleprice, buy_price, quantity, category });
      return send(res, 201, { item: product });
    }

    if (pathname === '/customers' && req.method === 'GET') {
      const auth = requireAuth(req, res);
      if (!auth) return;
      return send(res, 200, { items: store.customers });
    }

    if (pathname === '/customers' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'manage_customers');
      if (!auth) return;
      const body = await parseJson(req);
      const cust_name = String(body.cust_name || '').trim();
      const phones = Array.isArray(body.phones) ? body.phones.map(p => String(p).trim()).filter(Boolean) : [];
      const addresses = Array.isArray(body.addresses) ? body.addresses.map(a => String(a).trim()).filter(Boolean) : [];
      const zoneName = body.zoneName ? String(body.zoneName) : undefined;
      const zoneCost = Number(body.zoneCost || 0);
      if (!cust_name || phones.length === 0) return send(res, 400, { error: 'Invalid customer payload' });
      const cust_id = nextId('customerId');
      const customer = {
        cust_id,
        cust_name,
        phones,
        addresses,
        zoneName,
        zoneCost: Number.isFinite(zoneCost) ? zoneCost : 0,
        totalSpent: 0,
        orderCount: 0,
        lastVisit: new Date().toISOString(),
        notes: [],
        orderHistory: [],
      };
      store.customers.push(customer);
      persist();
      audit(auth, 'customers.create', 'customer', cust_id, { cust_name, phonesCount: phones.length, addressesCount: addresses.length });
      return send(res, 201, { item: customer });
    }

    if (pathname.startsWith('/customers/') && req.method === 'PUT') {
      const auth = requirePermission(req, res, 'manage_customers');
      if (!auth) return;
      const id = Number(pathname.split('/')[2]);
      if (!Number.isFinite(id)) return send(res, 400, { error: 'Invalid customer id' });
      const body = await parseJson(req);
      const idx = store.customers.findIndex(c => c.cust_id === id);
      if (idx < 0) return send(res, 404, { error: 'Customer not found' });
      const current = store.customers[idx];
      store.customers[idx] = { ...current, ...body, cust_id: current.cust_id };
      persist();
      audit(auth, 'customers.update', 'customer', id, { updatedFields: Object.keys(body || {}) });
      return send(res, 200, { item: store.customers[idx] });
    }

    if (pathname.startsWith('/customers/') && req.method === 'DELETE') {
      const auth = requirePermission(req, res, 'manage_customers');
      if (!auth) return;
      const id = Number(pathname.split('/')[2]);
      const before = store.customers.length;
      store.customers = store.customers.filter(c => c.cust_id !== id);
      if (store.customers.length === before) return send(res, 404, { error: 'Customer not found' });
      persist();
      audit(auth, 'customers.delete', 'customer', id, {});
      return send(res, 200, { ok: true });
    }

    if (pathname === '/employees' && req.method === 'GET') {
      const auth = requireAuth(req, res);
      if (!auth) return;
      const branchIdQ = url.searchParams.get('branchId');
      const branchId = branchIdQ ? Number(branchIdQ) : undefined;
      const items = Number.isFinite(branchId)
        ? store.employees.filter(e => e.branchId === branchId)
        : store.employees;
      return send(res, 200, { items });
    }

    if (pathname === '/employees' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'manage_employees');
      if (!auth) return;
      const body = await parseJson(req);
      const name = String(body.name || '').trim();
      const role = String(body.role || '').trim();
      const branchId = Number(body.branchId);
      const baseSalary = Number(body.baseSalary);
      const advances = Number(body.advances || 0);
      const workDays = Number(body.workDays || 26);
      const isActive = Boolean(body.isActive ?? true);
      if (!name || !role || !Number.isFinite(branchId) || !Number.isFinite(baseSalary) || baseSalary <= 0) {
        return send(res, 400, { error: 'Invalid employee payload' });
      }
      const id = nextId('employeeId');
      const employee = { id, name, role, branchId, baseSalary, advances, workDays, isActive };
      store.employees.push(employee);
      persist();
      audit(auth, 'employees.create', 'employee', id, { name, role, branchId, baseSalary });
      return send(res, 201, { item: employee });
    }

    if (pathname.startsWith('/employees/') && req.method === 'PUT') {
      const auth = requirePermission(req, res, 'manage_employees');
      if (!auth) return;
      const id = Number(pathname.split('/')[2]);
      if (!Number.isFinite(id)) return send(res, 400, { error: 'Invalid employee id' });
      const body = await parseJson(req);
      const idx = store.employees.findIndex(e => e.id === id);
      if (idx < 0) return send(res, 404, { error: 'Employee not found' });
      const current = store.employees[idx];
      store.employees[idx] = { ...current, ...body, id: current.id };
      persist();
      audit(auth, 'employees.update', 'employee', id, { updatedFields: Object.keys(body || {}) });
      return send(res, 200, { item: store.employees[idx] });
    }

    if (pathname.startsWith('/employees/') && req.method === 'DELETE') {
      const auth = requirePermission(req, res, 'manage_employees');
      if (!auth) return;
      const id = Number(pathname.split('/')[2]);
      const before = store.employees.length;
      store.employees = store.employees.filter(e => e.id !== id);
      if (store.employees.length === before) return send(res, 404, { error: 'Employee not found' });
      persist();
      audit(auth, 'employees.delete', 'employee', id, {});
      return send(res, 200, { ok: true });
    }

    if (pathname === '/audit/yawmia' && req.method === 'GET') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const branchId = Number(url.searchParams.get('branchId'));
      const userQ = (url.searchParams.get('username') || '').trim().toLowerCase();
      const from = url.searchParams.get('dateFrom');
      const to = url.searchParams.get('dateTo');

      const items = store.yawmia.filter((r) => {
        if (Number.isFinite(branchId) && r.branchId !== branchId) return false;
        if (userQ && !String(r.username || '').toLowerCase().includes(userQ)) return false;
        if (from && new Date(r.yawmia_date) < new Date(from)) return false;
        if (to && new Date(r.yawmia_date) > new Date(to)) return false;
        return true;
      });
      return send(res, 200, { items });
    }

    if (pathname === '/audit/movements' && req.method === 'GET') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const branchId = Number(url.searchParams.get('branchId'));
      const from = url.searchParams.get('dateFrom');
      const to = url.searchParams.get('dateTo');
      const itemQ = (url.searchParams.get('item') || '').trim().toLowerCase();

      const items = store.movements.filter((r) => {
        if (Number.isFinite(branchId) && r.branchId !== branchId && r.toBranchId !== branchId) return false;
        if (itemQ && !String(r.itemName || '').toLowerCase().includes(itemQ)) return false;
        if (from && new Date(r.date) < new Date(from)) return false;
        if (to && new Date(r.date) > new Date(to)) return false;
        return true;
      });
      return send(res, 200, { items });
    }

    if (pathname === '/audit/trail' && req.method === 'GET') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const action = (url.searchParams.get('action') || '').trim().toLowerCase();
      const actor = (url.searchParams.get('actor') || '').trim().toLowerCase();
      const from = url.searchParams.get('dateFrom');
      const to = url.searchParams.get('dateTo');

      const items = store.auditTrail.filter((r) => {
        if (action && String(r.action || '').toLowerCase() !== action) return false;
        if (actor && !String(r.actorUsername || '').toLowerCase().includes(actor)) return false;
        if (from && new Date(r.timestamp) < new Date(from)) return false;
        if (to && new Date(r.timestamp) > new Date(to)) return false;
        return true;
      });
      return send(res, 200, { items });
    }

    if (pathname === '/audit/verify' && req.method === 'GET') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const result = verifyAuditTrail();
      return send(res, 200, { ...result, count: store.auditTrail.length });
    }

    if (pathname === '/audit/reviews' && req.method === 'GET') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const items = [...store.auditReviews].sort((a, b) => b.id - a.id);
      return send(res, 200, { items });
    }

    if (pathname === '/audit/reviews' && req.method === 'POST') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const body = await parseJson(req);
      const note = String(body.note || '').trim();
      const severity = String(body.severity || 'medium');
      const reviewedThroughId = Number(body.reviewedThroughId);
      const trailHash = String(body.trailHash || '');
      const branchId = parseOptionalBranchId(body.branchId);
      if (!note) return send(res, 400, { error: 'Review note is required' });
      if (!['low', 'medium', 'high'].includes(severity)) return send(res, 400, { error: 'Invalid severity' });
      if (!Number.isFinite(reviewedThroughId) || reviewedThroughId < 0) return send(res, 400, { error: 'Invalid reviewedThroughId' });

      const id = nextId('reviewId');
      const row = {
        id,
        reviewerUserId: auth.user.id,
        reviewerUsername: auth.user.username,
        severity,
        note,
        reviewedThroughId,
        trailHash,
        branchId,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      store.auditReviews.push(row);
      persist();
      audit(auth, 'audit.review.create', 'audit_review', id, { severity, reviewedThroughId, trailHash, branchId });
      return send(res, 201, { item: row });
    }

    if (pathname.match(/^\/audit\/reviews\/\d+\/resolve$/) && req.method === 'POST') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const id = Number(pathname.split('/')[3]);
      const idx = store.auditReviews.findIndex(r => r.id === id);
      if (idx < 0) return send(res, 404, { error: 'Review not found' });
      const review = store.auditReviews[idx];
      const policy = normalizePolicy(store.governancePolicy);
      if (review.severity === 'high' && !policy.highSeverityResolveRoles.includes(auth.user.role)) {
        return send(res, 403, { error: 'Your role cannot resolve high-severity reviews' });
      }
      store.auditReviews[idx] = {
        ...review,
        resolved: true,
        resolvedAt: new Date().toISOString(),
        resolvedByUserId: auth.user.id,
        resolvedByUsername: auth.user.username,
      };
      persist();
      audit(auth, 'audit.review.resolve', 'audit_review', id, {});
      return send(res, 200, { item: store.auditReviews[idx] });
    }

    if (pathname === '/audit/governance-policy' && req.method === 'GET') {
      const auth = requirePermission(req, res, 'view_audit');
      if (!auth) return;
      const policy = normalizePolicy(store.governancePolicy);
      if (JSON.stringify(policy) !== JSON.stringify(store.governancePolicy)) {
        store.governancePolicy = policy;
        persist();
      }
      return send(res, 200, { policy });
    }

    if (pathname === '/audit/governance-policy' && req.method === 'PUT') {
      const auth = requirePermission(req, res, 'manage_users');
      if (!auth) return;
      const body = await parseJson(req);
      const policy = normalizePolicy(body);
      store.governancePolicy = policy;
      persist();
      audit(auth, 'audit.governance_policy.update', 'audit_governance_policy', 1, { policy });
      return send(res, 200, { policy });
    }

    if (pathname === '/audit/governance-status' && req.method === 'GET') {
      const auth = requireAuth(req, res);
      if (!auth) return;
      const policy = normalizePolicy(store.governancePolicy);
      const branchId = parseOptionalBranchId(url.searchParams.get('branchId'));
      const scopedReviews = store.auditReviews.filter((r) => {
        if (!Number.isFinite(branchId)) return true;
        return r.branchId == null || Number(r.branchId) === branchId;
      });
      const lastReviewedId = scopedReviews.length > 0
        ? Math.max(...scopedReviews.map(r => Number(r.reviewedThroughId || 0)))
        : 0;
      const unreviewedCount = store.auditTrail.filter((r) => {
        if (r.id <= lastReviewedId) return false;
        if (!Number.isFinite(branchId)) return true;
        const rowBranchId = auditRowBranchId(r);
        return rowBranchId == null || rowBranchId === branchId;
      }).length;
      const openBlockingSeverityCount = scopedReviews.filter(
        (r) => !r.resolved && severityBlocks(policy.blockSeverityAtOrAbove, r.severity),
      ).length;
      const branchThreshold = Number.isFinite(branchId)
        ? Number(policy.branchThresholds[String(branchId)])
        : undefined;
      const threshold = Number.isFinite(branchThreshold) ? branchThreshold : policy.defaultUnreviewedThreshold;
      const blockShiftClose = unreviewedCount > threshold || openBlockingSeverityCount > 0;
      return send(res, 200, {
        threshold,
        branchId,
        lastReviewedId,
        unreviewedCount,
        openBlockingSeverityCount,
        openHighSeverityCount: scopedReviews.filter((r) => !r.resolved && r.severity === 'high').length,
        blockSeverityAtOrAbove: policy.blockSeverityAtOrAbove,
        blockShiftClose,
      });
    }

    return send(res, 404, { error: 'Not found' });
  } catch (error) {
    return send(res, 500, { error: error instanceof Error ? error.message : 'Internal server error' });
  }
});

server.listen(PORT, () => {
  process.stdout.write(`Khalid Pro API running on http://localhost:${PORT}\n`);
});
