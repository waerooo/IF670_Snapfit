/**
 * Development-only console logging wrappers.
 * Production release builds (__DEV__ === false) emit no console output.
 */

export function devLog(...args: unknown[]): void {
  if (__DEV__) {
    console.log(...args);
  }
}

export function devWarn(...args: unknown[]): void {
  if (__DEV__) {
    console.warn(...args);
  }
}

export function devError(...args: unknown[]): void {
  if (__DEV__) {
    console.error(...args);
  }
}
