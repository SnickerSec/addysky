/** Chrome's install event, which TypeScript doesn't know about. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform = 'android' | 'ios' | null;
/** 'android-menu' means Chrome hasn't offered its prompt, so the player has to use the browser's menu. */
export type InstallMethod = InstallPlatform | 'android-menu';

// A choice about this device, not progress, so it stays out of the online save.
const DISMISSED_KEY = 'addysky.installDismissed.v1';

/** Phones and tablets that can put AddySky on the home screen. */
export function installPlatform(userAgent: string, touchPoints: number): InstallPlatform {
  if (/Android/.test(userAgent)) return 'android';
  // iPads call themselves Macs, but Macs have no touch screen.
  const ios = /iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  // Browsers inside other apps, like Instagram, leave out "Safari/" and can't add to the home screen.
  return ios && /Safari\//.test(userAgent) ? 'ios' : null;
}

let installEvent: InstallEvent | null = null;
let dismissed = false; // Used when the browser blocks localStorage.
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

// Chrome can send its event soon after the page loads, so listen before anything renders.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    if (installPlatform(navigator.userAgent, navigator.maxTouchPoints) !== 'android') return;
    e.preventDefault(); // Our card asks instead, once the player has solved a case.
    installEvent = e as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    changed();
  });
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** How this device can install AddySky, or null inside the installed app and on computers. */
export function installMethod(): InstallMethod {
  const installed =
    window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (installed) return null;
  const platform = installPlatform(navigator.userAgent, navigator.maxTouchPoints);
  return platform === 'android' && !installEvent ? 'android-menu' : platform;
}

/** Which install card to offer after a case, if any. The Field Kit uses installMethod, so it still works after a dismissal. */
export function installOffer(): InstallPlatform {
  if (dismissed) return null;
  try {
    if (window.localStorage.getItem(DISMISSED_KEY)) return null;
  } catch {
    // Storage is blocked, so only this visit's choice counts.
  }
  const method = installMethod();
  return method === 'android-menu' ? null : method;
}

export function dismissInstall(): void {
  dismissed = true;
  try {
    window.localStorage.setItem(DISMISSED_KEY, '1');
  } catch {
    // Remembered until the page reloads.
  }
  changed();
}

/** Opens Android's own install prompt. Each event works only once, so "no" also dismisses the card. */
export async function promptInstall(): Promise<void> {
  const event = installEvent;
  if (!event) return;
  installEvent = null;
  try {
    await event.prompt();
    if ((await event.userChoice).outcome === 'dismissed') dismissInstall();
  } catch {
    // Chrome refused to show it; it can send a new event later.
  }
  changed();
}
