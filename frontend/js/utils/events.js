const listeners = new Map();

export function subscribe(eventName, handler) {
  if (typeof handler !== 'function') {
    return () => {};
  }
  let set = listeners.get(eventName);
  if (!set) {
    set = new Set();
    listeners.set(eventName, set);
  }
  set.add(handler);
  return () => unsubscribe(eventName, handler);
}

export function unsubscribe(eventName, handler) {
  const set = listeners.get(eventName);
  if (!set) return;
  set.delete(handler);
  if (set.size === 0) {
    listeners.delete(eventName);
  }
}

export function emit(eventName, payload) {
  const set = listeners.get(eventName);
  if (!set) return;
  for (const handler of [...set]) {
    handler(payload);
  }
}
