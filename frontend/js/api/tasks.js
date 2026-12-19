import { apiRequest } from './client.js';

function buildQueryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    search.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function list(params = {}, options = {}) {
  const qs = buildQueryString(params);
  return apiRequest(`/api/tasks${qs}`, {
    method: 'GET',
    signal: options.signal,
    withMeta: true,
  });
}

export function get(taskId, options = {}) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'GET',
    signal: options.signal,
  });
}

export function create(payload) {
  return apiRequest('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function update(taskId, payload) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function patchStatus(taskId, status) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function remove(taskId) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
  });
}
