import { describe, expect, it } from 'vitest';
import { nextHudScroll } from '../hudVisibility';

const run = (ys: number[], max = 2000) =>
  ys.reduce((s, y) => nextHudScroll(s, y, max), { hidden: false, anchor: 0 });

describe('phone top bar visibility', () => {
  it('stays near the top of the page, then hides when scrolling down', () => {
    expect(run([20, 50]).hidden).toBe(false);
    expect(run([20, 50, 80]).hidden).toBe(true);
  });

  it('comes back after a short scroll up, from however far down', () => {
    expect(run([200, 600, 595]).hidden).toBe(true);
    expect(run([200, 600, 595, 588]).hidden).toBe(false);
  });

  it('ignores small wobbles', () => {
    expect(run([300, 280, 290, 282, 292]).hidden).toBe(false);
    expect(run([300, 296, 302, 297]).hidden).toBe(true);
  });

  it('ignores the bounce past either end of the page', () => {
    expect(run([400, 500, 560, 530, 500], 500).hidden).toBe(true);
    expect(run([400, 0, -60, -10, 0]).hidden).toBe(false);
  });
});
