import { createTaskRow } from './taskRow.js';

/**
 * Renders a titled group of task rows reusing taskRow.js.
 */
export function createTaskGroup({
  title,
  danger = false,
  actionLink = null,
  tasks = [],
  rowOptions = {},
} = {}) {
  const section = document.createElement('section');
  section.className = 'task-group';

  const header = document.createElement('div');
  header.className = 'task-group-header';

  const heading = document.createElement('h2');
  heading.className = danger ? 'task-group-title task-group-title-danger' : 'task-group-title';
  heading.textContent = title;
  header.appendChild(heading);

  if (actionLink && actionLink.href && actionLink.label) {
    const link = document.createElement('a');
    link.href = actionLink.href;
    link.className = 'section-link';
    link.textContent = actionLink.label;
    header.appendChild(link);
  }

  const listEl = document.createElement('div');
  listEl.className = 'task-list';

  for (const task of tasks) {
    listEl.appendChild(createTaskRow(task, rowOptions));
  }

  section.append(header, listEl);
  return section;
}
