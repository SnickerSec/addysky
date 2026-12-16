/** Decides when the phone top bar slides away: down hides it, up brings it back. */
export interface HudScroll {
  hidden: boolean;
  /** Where the current run of scrolling in one direction began to count from. */
  anchor: number;
}

/** Scroll this far in one direction before anything moves, so small wobbles do nothing. */
const HIDE_AFTER = 24;
const SHOW_AFTER = 12;
/** Always shown this close to the top of the page. */
const TOP_ZONE = 56;

export function nextHudScroll(prev: HudScroll, scrollY: number, maxScroll: number): HudScroll {
  // iOS reports positions past both ends while the page bounces.
  const y = Math.max(0, Math.min(scrollY, maxScroll));
  if (y <= TOP_ZONE) return { hidden: false, anchor: y };
  if (prev.hidden) {
    if (prev.anchor - y >= SHOW_AFTER) return { hidden: false, anchor: y };
    return { hidden: true, anchor: Math.max(prev.anchor, y) };
  }
  if (y - prev.anchor >= HIDE_AFTER) return { hidden: true, anchor: y };
  return { hidden: false, anchor: Math.min(prev.anchor, y) };
}
