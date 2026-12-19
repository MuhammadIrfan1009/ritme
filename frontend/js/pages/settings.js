import { createEmptyState } from '../components/states.js';

export function render(container) {
  const state = createEmptyState({
    title: 'Pengaturan',
    description: 'Halaman ini dibuat di langkah berikutnya.',
    iconName: 'settings',
  });
  container.appendChild(state);
}

export function destroy() {}
