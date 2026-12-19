import { createEmptyState } from '../components/states.js';

export function render(container) {
  const state = createEmptyState({
    title: 'Asisten AI',
    description: 'Segera hadir',
    iconName: 'spark',
  });
  container.appendChild(state);
}

export function destroy() {}
