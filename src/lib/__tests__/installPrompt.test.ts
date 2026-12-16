import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installPlatform } from '../installPrompt';

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const IPHONE_IN_APP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 390.0';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

describe('installPlatform', () => {
  it('recognises phones and tablets only', () => {
    expect(installPlatform(ANDROID, 5)).toBe('android');
    expect(installPlatform(IPHONE, 5)).toBe('ios');
    expect(installPlatform(MAC, 5)).toBe('ios'); // iPad
    expect(installPlatform(MAC, 0)).toBeNull();
    expect(installPlatform(IPHONE_IN_APP, 5)).toBeNull();
  });
});

describe('install offer', () => {
  let win: EventTarget;
  let saved: Map<string, string>;
  let standalone: boolean;

  const load = async (userAgent: string) => {
    vi.resetModules();
    win = Object.assign(new EventTarget(), {
      matchMedia: () => ({ matches: standalone }),
      localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) },
    });
    vi.stubGlobal('window', win);
    vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 5 });
    return import('../installPrompt');
  };
  const chromeOffers = (outcome: string) => {
    const prompt = vi.fn(async () => undefined);
    win.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome }) }));
    return prompt;
  };

  beforeEach(() => {
    saved = new Map();
    standalone = false;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('waits for Chrome on Android, and remembers a no', async () => {
    const m = await load(ANDROID);
    expect(m.installOffer()).toBeNull();
    const prompt = chromeOffers('dismissed');
    expect(m.installOffer()).toBe('android');
    await m.promptInstall();
    expect(prompt).toHaveBeenCalledOnce();
    const again = await load(ANDROID);
    chromeOffers('accepted');
    expect(again.installOffer()).toBeNull();
  });

  it('hides after installing', async () => {
    const m = await load(ANDROID);
    chromeOffers('accepted');
    await m.promptInstall();
    expect(m.installOffer()).toBeNull();
    expect(saved.size).toBe(0);
  });

  it('shows on iPhone until dismissed', async () => {
    const m = await load(IPHONE);
    expect(m.installOffer()).toBe('ios');
    m.dismissInstall();
    expect(m.installOffer()).toBeNull();
    expect((await load(IPHONE)).installOffer()).toBeNull();
  });

  it('stays available in the Field Kit after a no', async () => {
    const ios = await load(IPHONE);
    ios.dismissInstall();
    expect(ios.installMethod()).toBe('ios');
    const android = await load(ANDROID);
    expect(android.installMethod()).toBe('android-menu');
    chromeOffers('dismissed');
    expect(android.installMethod()).toBe('android');
    await android.promptInstall();
    expect(android.installMethod()).toBe('android-menu');
  });

  it('never shows inside the installed app', async () => {
    standalone = true;
    const m = await load(IPHONE);
    expect(m.installOffer()).toBeNull();
    expect(m.installMethod()).toBeNull();
  });
});
