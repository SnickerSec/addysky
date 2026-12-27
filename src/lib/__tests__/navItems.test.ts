import { describe, expect, it } from 'vitest';
import { NAV_ITEMS } from '@/components/navItems';

const tabFor = (path: string) => NAV_ITEMS.filter((t) => t.match(path)).map((t) => t.label);

describe('main menu', () => {
  it.each([
    ['/course', 'Course'],
    ['/course/labs', 'Course'],
    ['/course/practice', 'Practice'],
    ['/course/exam', 'Practice'],
    ['/', 'Topics'],
    ['/case/1.1', 'Topics'],
    ['/start', 'Topics'],
    ['/daily', 'Daily'],
    ['/explore', 'Explore'],
    ['/sky', 'Explore'],
    ['/atlas', 'Explore'],
    ['/sandbox', 'Explore'],
    ['/spire', 'Explore'],
    ['/clash', 'Explore'],
  ])('highlights exactly one tab on %s', (path, tab) => {
    expect(tabFor(path)).toEqual([tab]);
  });

  it('puts the UA course first', () => {
    expect(NAV_ITEMS[0].href).toBe('/course');
  });
});
