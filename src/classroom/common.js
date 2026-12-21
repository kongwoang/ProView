import { ApiError } from '@/lib/api/client';
export const now = () => new Date().toISOString();
export const uuid = () => crypto.randomUUID();
export function fail(message) {
  throw new ApiError(400, { message });
}
export function unavailable() {
  fail('This operation needs the full ProView server. No changes were made.');
}

export const clone = structuredClone;
export const byId = (list, id) => list?.find((item) => item.id === id);
export const each = (roles, fn) => Object.values(roles).forEach(fn);

// A record can appear in a list, a detail screen and another role's console.
// Update fields already projected there without copying private draft fields between roles.
export function update(root, id, changes) {
  if (!id || !root || typeof root !== 'object') return;
  if (root.id === id) {
    for (const key of Object.keys(changes))
      if (Object.hasOwn(root, key)) root[key] = clone(changes[key]);
    return;
  }
  for (const value of Object.values(root)) update(value, id, changes);
}

export function recount(data) {
  const box = data['/notifications'];
  box.unread = box.items.filter((n) => !n.readAt).length;
  data['/dashboard'].notifications.unread = box.unread;
}

export function notify(data, title, body, targetUrl) {
  data['/notifications'].items.unshift({
    id: uuid(),
    type: 'CLASSROOM',
    createdAt: now(),
    readAt: null,
    title,
    body,
    targetUrl,
  });
  recount(data);
}
