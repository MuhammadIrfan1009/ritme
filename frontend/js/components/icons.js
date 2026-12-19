const SVG_NS = 'http://www.w3.org/2000/svg';

const ICON_DEFS = Object.freeze({
  dashboard: {
    outline: [
      { tag: 'path', d: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z' },
    ],
    filled: [
      { tag: 'path', d: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z', fill: 'currentColor' },
    ],
  },
  today: {
    outline: [
      { tag: 'path', d: 'M8 2v4' },
      { tag: 'path', d: 'M16 2v4' },
      { tag: 'path', d: 'M3 10h18' },
      { tag: 'path', d: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z' },
      { tag: 'circle', cx: '12', cy: '15', r: '1.5', fill: 'currentColor', stroke: 'none' },
    ],
    filled: [
      { tag: 'path', d: 'M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1Zm-3 8v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V10H4Zm8 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z', fill: 'currentColor', stroke: 'none' },
    ],
  },
  upcoming: {
    outline: [
      { tag: 'circle', cx: '12', cy: '12', r: '9' },
      { tag: 'path', d: 'M12 7v5l3 2' },
    ],
    filled: [
      { tag: 'path', d: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 10.4 2.8 1.9a1 1 0 1 1-1.1 1.7l-3.2-2.1A1 1 0 0 1 11 13V7a1 1 0 0 1 2 0v5.4Z', fill: 'currentColor', stroke: 'none' },
    ],
  },
  tasks: {
    outline: [
      { tag: 'path', d: 'M9 6h11' },
      { tag: 'path', d: 'M9 12h11' },
      { tag: 'path', d: 'M9 18h11' },
      { tag: 'circle', cx: '4.5', cy: '6', r: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'circle', cx: '4.5', cy: '12', r: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'circle', cx: '4.5', cy: '18', r: '1', fill: 'currentColor', stroke: 'none' },
    ],
    filled: [
      { tag: 'rect', x: '3', y: '4.5', width: '3', height: '3', rx: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '8', y: '5', width: '13', height: '2', rx: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '3', y: '10.5', width: '3', height: '3', rx: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '8', y: '11', width: '13', height: '2', rx: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '3', y: '16.5', width: '3', height: '3', rx: '1', fill: 'currentColor', stroke: 'none' },
      { tag: 'rect', x: '8', y: '17', width: '13', height: '2', rx: '1', fill: 'currentColor', stroke: 'none' },
    ],
  },
  completed: {
    outline: [
      { tag: 'circle', cx: '12', cy: '12', r: '9' },
      { tag: 'path', d: 'm8.5 12.5 2.3 2.3 4.7-5.1' },
    ],
    filled: [
      { tag: 'path', d: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm4.7 8.2-5.2 5.6a1 1 0 0 1-1.4.1L7.3 13a1 1 0 1 1 1.4-1.4l2 2 4.5-4.8a1 1 0 0 1 1.5 1.4Z', fill: 'currentColor', stroke: 'none' },
    ],
  },
  stats: {
    outline: [
      { tag: 'path', d: 'M18 20V10' },
      { tag: 'path', d: 'M12 20V4' },
      { tag: 'path', d: 'M6 20v-6' },
    ],
  },
  ai: {
    outline: [
      { tag: 'path', d: 'M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3Z' },
    ],
  },
  settings: {
    outline: [
      { tag: 'circle', cx: '12', cy: '12', r: '3' },
      { tag: 'path', d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z' },
    ],
  },
  plus: {
    outline: [
      { tag: 'path', d: 'M12 5v14' },
      { tag: 'path', d: 'M5 12h14' },
    ],
  },
  close: {
    outline: [
      { tag: 'path', d: 'M18 6 6 18' },
      { tag: 'path', d: 'M6 6l12 12' },
    ],
  },
  menu: {
    outline: [
      { tag: 'path', d: 'M4 6h16' },
      { tag: 'path', d: 'M4 12h16' },
      { tag: 'path', d: 'M4 18h16' },
    ],
  },
  logout: {
    outline: [
      { tag: 'path', d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' },
      { tag: 'path', d: 'm16 17 5-5-5-5' },
      { tag: 'path', d: 'M21 12H9' },
    ],
  },
  alert: {
    outline: [
      { tag: 'path', d: 'M12 9v4' },
      { tag: 'path', d: 'M12 17h.01' },
      { tag: 'path', d: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z' },
    ],
  },
  inbox: {
    outline: [
      { tag: 'path', d: 'M22 12h-6l-2 3h-4l-2-3H2' },
      { tag: 'path', d: 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z' },
    ],
  },
  flag: {
    outline: [
      { tag: 'path', d: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z' },
      { tag: 'line', x1: '4', y1: '22', x2: '4', y2: '15' },
    ],
  },
  more: {
    outline: [
      { tag: 'circle', cx: '5', cy: '12', r: '1.5', fill: 'currentColor', stroke: 'none' },
      { tag: 'circle', cx: '12', cy: '12', r: '1.5', fill: 'currentColor', stroke: 'none' },
      { tag: 'circle', cx: '19', cy: '12', r: '1.5', fill: 'currentColor', stroke: 'none' },
    ],
  },
  filter: {
    outline: [
      { tag: 'polygon', points: '22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3' },
    ],
  },
  search: {
    outline: [
      { tag: 'circle', cx: '11', cy: '11', r: '7' },
      { tag: 'path', d: 'm21 21-4.35-4.35' },
    ],
  },
  check: {
    outline: [
      { tag: 'path', d: 'M20 6 9 17l-5-5' },
    ],
  },
});

export function createIcon(name, { filled = false, className = 'icon' } = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);

  const def = ICON_DEFS[name] || ICON_DEFS.tasks;
  const shapes = filled && def.filled ? def.filled : def.outline;

  for (const shape of shapes) {
    const el = document.createElementNS(SVG_NS, shape.tag);
    for (const [attr, value] of Object.entries(shape)) {
      if (attr !== 'tag') {
        el.setAttribute(attr, value);
      }
    }
    svg.appendChild(el);
  }

  return svg;
}
