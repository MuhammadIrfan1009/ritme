import { apiRequest } from './client.js';

export function get(options = {}) {
  return apiRequest('/api/profile', {
    method: 'GET',
    signal: options.signal,
  });
}

export function update(payload) {
  return apiRequest('/api/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
