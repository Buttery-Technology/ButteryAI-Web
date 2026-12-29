export interface Broadcaster<T> {
  subscribe: (listener: (value: T) => void) => () => void;
  publish: (value: T) => void;
}

export function createBroadcaster<T>(): Broadcaster<T> {
  const listeners = new Set<(value: T) => void>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    publish(value) {
      for (const listener of [...listeners]) listener(value);
    },
  };
}
