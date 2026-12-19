import { createEmptyState } from '../components/states.js';

export function render(container) {
  const state = createEmptyState({
    title: 'Statistik',
    description: 'Segera hadir',
    iconName: 'stats',
  });
  container.appendChild(state);
}

export function destroy() {}
