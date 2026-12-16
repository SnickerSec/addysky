/** Fired whenever progress is written to localStorage, so online saving knows to catch up. */
export const PROGRESS_SAVED_EVENT = 'addysky:progress-saved';

export function notifyProgressSaved(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event(PROGRESS_SAVED_EVENT));
  }
}
