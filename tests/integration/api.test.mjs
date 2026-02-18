import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const HOST = '127.0.0.1';
const PORT = 3311;
const BASE_URL = `http://${HOST}:${PORT}`;

async function waitForHealth(url, timeoutMs = 15000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return;
    } catch {
      // keep retrying until timeout
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('API health check timed out');
}

async function api(pathname, init = {}) {
  const res = await fetch(`${BASE_URL}${pathname}`, {
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test('API integration suite', async (t) => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'khalid-pro-api-test-'));
  const dbPath = path.join(tmpRoot, 'khalid-pro.json');
  const server = spawn(process.execPath, ['server/server.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      API_PORT: String(PORT),
      DB_PATH: dbPath,
    },
    stdio: 'ignore',
  });

  try {
    await waitForHealth(BASE_URL);

    let adminToken = '';

    await t.test('auth/login success and invalid credentials', async () => {
      const ok = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'admin', pin: '7391' }),
      });
      assert.equal(ok.status, 200);
      assert.equal(typeof ok.body.token, 'string');
      adminToken = ok.body.token;

      const bad = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'admin', pin: 'wrong-pin' }),
      });
      assert.equal(bad.status, 401);
    });

    await t.test('transactions/finalize-order returns order and yawmia', async () => {
      const result = await api('/transactions/finalize-order', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          items: [{ id: 1, barcode: '101', name: 'Burger', quantity: 2, selling_price: 100, inv_no: 1, specs: [] }],
          total: 200,
          orderType: 'takeaway',
          paymentMethod: 'cash',
          branchId: 1,
        }),
      });
      assert.equal(result.status, 201);
      assert.equal(result.body.order.orderType, 'takeaway');
      assert.equal(result.body.yawmia.inout, 'in');
      assert.equal(result.body.yawmia.branchId, 1);
    });

    await t.test('transactions/approve-transfer and confirm-receipt', async () => {
      const request = {
        id: 9001,
        branchId: 1,
        branchName: 'Branch 1',
        materialName: 'Raw Meat',
        qty: 3,
        unit: 'kg',
        status: 'pending',
      };

      const approve = await api('/transactions/approve-transfer', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ request, availableQty: 99 }),
      });
      assert.equal(approve.status, 200);
      assert.equal(approve.body.status, 'approved');

      const receipt = await api('/transactions/confirm-receipt', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ request: { ...request, status: 'approved' } }),
      });
      assert.equal(receipt.status, 200);
      assert.equal(receipt.body.status, 'received');
    });

    await t.test('audit/governance-policy and governance-status', async () => {
      const getPolicy = await api('/audit/governance-policy', {
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(getPolicy.status, 200);
      assert.equal(typeof getPolicy.body.policy.defaultUnreviewedThreshold, 'number');

      const putPolicy = await api('/audit/governance-policy', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          defaultUnreviewedThreshold: 0,
          branchThresholds: { '1': 0 },
          blockSeverityAtOrAbove: 'medium',
          highSeverityResolveRoles: ['admin'],
        }),
      });
      assert.equal(putPolicy.status, 200);
      assert.equal(putPolicy.body.policy.blockSeverityAtOrAbove, 'medium');

      const status = await api('/audit/governance-status?branchId=1', {
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(status.status, 200);
      assert.equal(status.body.threshold, 0);
      assert.equal(status.body.branchId, 1);
      assert.equal(typeof status.body.blockShiftClose, 'boolean');
    });

    await t.test('high severity review resolve role enforcement', async () => {
      const createManager = await api('/users', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          username: 'mgr1',
          fullName: 'Manager One',
          role: 'manager',
          branchId: 1,
          pin: 'manager123',
        }),
      });
      assert.equal(createManager.status, 201);

      const managerLogin = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'mgr1', pin: 'manager123' }),
      });
      assert.equal(managerLogin.status, 200);
      const managerToken = managerLogin.body.token;

      const trail = await api('/audit/trail', {
        method: 'GET',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(trail.status, 200);
      const latest = [...trail.body.items].sort((a, b) => b.id - a.id)[0];
      assert.ok(latest?.id);

      const review = await api('/audit/reviews', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          note: 'High severity incident',
          severity: 'high',
          reviewedThroughId: latest.id,
          trailHash: latest.hash,
          branchId: 1,
        }),
      });
      assert.equal(review.status, 201);
      const reviewId = review.body.item.id;

      const managerResolve = await api(`/audit/reviews/${reviewId}/resolve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${managerToken}` },
      });
      assert.equal(managerResolve.status, 403);

      const adminResolve = await api(`/audit/reviews/${reviewId}/resolve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(adminResolve.status, 200);
      assert.equal(adminResolve.body.item.resolved, true);
    });
  } finally {
    server.kill('SIGTERM');
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
});
