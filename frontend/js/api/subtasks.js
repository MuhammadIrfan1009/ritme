import { apiRequest } from './client.js';

export function create(taskId, subtasks) {
  return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/subtasks`, {
    method: 'POST',
    body: JSON.stringify({ subtasks }),
  });
}

export function update(subtaskId, payload) {
  return apiRequest(`/api/subtasks/${encodeURIComponent(subtaskId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function remove(subtaskId) {
  return apiRequest(`/api/subtasks/${encodeURIComponent(subtaskId)}`, {
    method: 'DELETE',
  });
}
