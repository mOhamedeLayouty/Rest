import { randomBytes } from 'node:crypto';
import { persist, store } from './db.mjs';

const TTL_MS = 1000 * 60 * 60 * 12;

export function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + TTL_MS).toISOString();
  store.sessions.push({
    token,
    userId,
    expiresAt,
    createdAt: new Date().toISOString(),
  });
  persist();
  return token;
}

export function deleteSession(token) {
  const idx = store.sessions.findIndex(s => s.token === token);
  if (idx >= 0) {
    store.sessions.splice(idx, 1);
    persist();
  }
}

export function getSessionUser(token) {
  const session = store.sessions.find(s => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() < Date.now()) {
    deleteSession(token);
    return null;
  }
  const user = store.users.find(u => u.id === session.userId && u.isActive);
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    branchId: user.branchId,
  };
}

