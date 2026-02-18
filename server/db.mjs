import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'khalid-pro.json');
const DB_DIR = path.dirname(DB_PATH);

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const initial = {
  users: [],
  sessions: [],
  yawmia: [],
  movements: [],
  orders: [],
  transferRequests: [],
  customers: [],
  employees: [],
  products: [],
  auditTrail: [],
  auditReviews: [],
  governancePolicy: {
    defaultUnreviewedThreshold: 10,
    branchThresholds: {},
    blockSeverityAtOrAbove: 'high',
    highSeverityResolveRoles: ['admin'],
  },
  counters: {
    userId: 0,
    yawmiaId: 0,
    movementId: 0,
    orderId: 0,
    transferId: 0,
    customerId: 0,
    employeeId: 0,
    productId: 0,
    auditId: 0,
    reviewId: 0,
  },
};

export const store = load();

function load() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return structuredClone(initial);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    return {
      ...initial,
      ...parsed,
      governancePolicy: {
        ...initial.governancePolicy,
        ...(parsed.governancePolicy || {}),
      },
      counters: { ...initial.counters, ...(parsed.counters || {}) },
    };
  } catch {
    return structuredClone(initial);
  }
}

export function persist() {
  fs.writeFileSync(DB_PATH, JSON.stringify(store, null, 2), 'utf8');
}

export function nextId(counterKey) {
  store.counters[counterKey] += 1;
  persist();
  return store.counters[counterKey];
}

export function appendAudit(record) {
  const id = nextId('auditId');
  const prevHash = store.auditTrail.length > 0 ? store.auditTrail[store.auditTrail.length - 1].hash : 'GENESIS';
  const timestamp = new Date().toISOString();
  const payload = JSON.stringify({
    id,
    timestamp,
    prevHash,
    ...record,
  });
  const hash = createHash('sha256').update(payload).digest('hex');
  const row = {
    id,
    timestamp,
    prevHash,
    hash,
    ...record,
  };
  store.auditTrail.push(row);
  persist();
  return row;
}

export function verifyAuditTrail() {
  const sorted = [...store.auditTrail].sort((a, b) => a.id - b.id);
  let prevHash = 'GENESIS';
  for (const row of sorted) {
    if (row.prevHash !== prevHash) {
      return { valid: false, brokenAtId: row.id, reason: 'prev_hash_mismatch' };
    }
    const payload = JSON.stringify({
      id: row.id,
      timestamp: row.timestamp,
      prevHash: row.prevHash,
      actorUserId: row.actorUserId,
      actorUsername: row.actorUsername,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      data: row.data,
    });
    const computed = createHash('sha256').update(payload).digest('hex');
    if (computed !== row.hash) {
      return { valid: false, brokenAtId: row.id, reason: 'hash_mismatch' };
    }
    prevHash = row.hash;
  }
  return { valid: true };
}

function hashPin(pin, salt) {
  return scryptSync(pin, salt, 64).toString('hex');
}

export function createUser({ username, fullName, role, branchId, pin, isActive = true }) {
  const salt = randomBytes(16).toString('hex');
  const pinHash = hashPin(pin, salt);
  const id = nextId('userId');
  store.users.push({
    id,
    username,
    fullName,
    role,
    branchId,
    pinHash,
    pinSalt: salt,
    isActive,
    createdAt: new Date().toISOString(),
  });
  persist();
  return id;
}

export function getUserByUsername(username) {
  const normalized = username.trim().toLowerCase();
  return store.users.find(u => u.username.toLowerCase() === normalized) || null;
}

export function verifyPin(pin, pinHashHex, pinSaltHex) {
  const computed = Buffer.from(hashPin(pin, pinSaltHex), 'hex');
  const stored = Buffer.from(pinHashHex, 'hex');
  if (computed.length !== stored.length) return false;
  return timingSafeEqual(computed, stored);
}

if (store.users.length === 0) {
  createUser({
    username: 'admin',
    fullName: 'System Administrator',
    role: 'admin',
    branchId: 'all',
    pin: '7391',
  });
}

if (store.products.length === 0) {
  const productsSeed = [
    { barcode: '101', name: 'برجر دجاج كلاسيك', buy_price: 12, saleprice: 85, quantity: 100, category: 'وجبات' },
    { barcode: '102', name: 'برجر لحم مشوي', buy_price: 15, saleprice: 120, quantity: 80, category: 'وجبات' },
    { barcode: '103', name: 'بطاطس مقلية كبير', buy_price: 3, saleprice: 35, quantity: 200, category: 'مقبلات' },
    { barcode: '104', name: 'بيبسي بارد', buy_price: 1, saleprice: 15, quantity: 500, category: 'مشروبات' },
  ];
  productsSeed.forEach((p) => {
    const id = nextId('productId');
    store.products.push({ id, ...p });
  });
  persist();
}

if (store.customers.length === 0) {
  const id = nextId('customerId');
  store.customers.push({
    cust_id: id,
    cust_name: 'أحمد محمود العلي',
    phones: ['0123456789'],
    addresses: ['حي الدقي: شارع النيل، عمارة 2'],
    zoneName: 'حي الدقي',
    zoneCost: 15,
    totalSpent: 0,
    orderCount: 0,
    lastVisit: new Date().toISOString(),
    notes: [],
    orderHistory: [],
  });
  persist();
}

if (store.employees.length === 0) {
  const employeesSeed = [
    { name: 'سيد محمد', role: 'شيف عمومي', branchId: 1, baseSalary: 8500, advances: 1200, workDays: 24, isActive: true },
    { name: 'علاء حسن', role: 'كاشير', branchId: 2, baseSalary: 4500, advances: 300, workDays: 26, isActive: true },
  ];
  employeesSeed.forEach((e) => {
    const id = nextId('employeeId');
    store.employees.push({ id, ...e });
  });
  persist();
}
