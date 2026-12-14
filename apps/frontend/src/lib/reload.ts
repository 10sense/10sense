/**
 * Loads `path` as a new page, discarding all state. Used when switching
 * firewalls, so nothing read from the old one stays on screen.
 */
export function reloadTo(path: string): void {
  window.location.assign(path)
}
