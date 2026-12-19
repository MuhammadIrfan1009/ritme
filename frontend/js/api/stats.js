import { apiRequest } from './client.js';

export function get(date, options = {}) {
  const qs = new URLSearchParams({ date }).toString();
  return apiRequest(`/api/stats?${qs}`, {
    method: 'GET',
    signal: options.signal,
  });
}
