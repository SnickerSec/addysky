'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Camera, CameraOff, Clock, Compass, Hand, MapPin, Search, X } from 'lucide-react';
import { CONSTELLATIONS, STARS, STAR_CONSTELLATIONS, STAR_LABELS } from '@/data/skyCatalog';
import {
  blendView,
  bodyHorizontal,
  localSiderealTime,
  precession,
  project,
  riseSet,
  skyVector,
  toHorizontal,
  turnView,
  viewAngles,
  viewFromAngles,
  viewFromDevice,
  type BodyId,
  type Horizontal,
  type RiseSet,
  type Vec3,
  type View,
} from '@/lib/sky';
import { play } from '@/lib/audio';
import { loadPlace, savePlace } from '@/lib/skyPlace';
import { clockTime, deviceZone, nightStart, weekday, zoneNote } from '@/lib/zoneTime';

// Where the map starts until she shares her location.
const DEFAULT_PLACE = { lat: 21.3069, lon: -157.8583, label: 'Oʻahu', zone: 'Pacific/Honolulu' };
/** About what a phone's main camera covers top to bottom, held upright. */
const CAMERA_FOV = 62;
const STAR_COUNT = STARS.length / 4;
/** Radius of the ring around what's chosen, and how far from the middle its name must start to clear it. */
const RING = 14;
const RING_CLEAR = RING + 6;

const BODIES: Array<{ id: BodyId; name: string; color: string; size: number; fact: string }> = [
  { id: 'sun', name: 'Sun', color: '#FBBF24', size: 9, fact: 'Never look at it directly, and never through binoculars or a telescope.' },
  { id: 'moon', name: 'Moon', color: '#E2E8F0', size: 8, fact: 'About 384,000 km away. It rises about 50 minutes later each day.' },
  { id: 'mercury', name: 'Mercury', color: '#CBD5E1', size: 3.5, fact: 'Never far from the Sun, so look low in twilight.' },
  { id: 'venus', name: 'Venus', color: '#FEF3C7', size: 5, fact: 'The brightest thing in the night sky after the Moon. Its thick clouds reflect sunlight.' },
  { id: 'mars', name: 'Mars', color: '#FB923C', size: 4, fact: 'Its reddish color comes from iron oxide, rust, in its dust.' },
  { id: 'jupiter', name: 'Jupiter', color: '#FDE68A', size: 4.5, fact: 'Binoculars held steady show up to four of its moons in a line.' },
  { id: 'saturn', name: 'Saturn', color: '#FCD34D', size: 4, fact: 'A small telescope shows its rings.' },
  { id: 'uranus', name: 'Uranus', color: '#67E8F9', size: 3, fact: 'Just barely visible to the eye in a very dark sky, so use binoculars. It spins tipped on its side.' },
  { id: 'neptune', name: 'Neptune', color: '#60A5FA', size: 3, fact: 'Too faint to see without binoculars or a telescope. It takes 165 years to orbit the Sun.' },
];

const CON_NAMES = new Map(CONSTELLATIONS.map((c) => [c.id, c.name]));
const LABEL_BY_STAR = new Map(STAR_LABELS.map(([i, name, desig]) => [i, { name, desig }]));
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

type Mode = 'drag' | 'sensor';
type Picked = { kind: 'star'; index: number } | { kind: 'body'; id: BodyId } | { kind: 'con'; index: number };

interface Sky {
  stars: Float64Array;
  segments: Float64Array;
  /** For each constellation, where its lines start and end in `segments`. */
  segRanges: Array<[number, number]>;
  labels: Array<{ name: string; v: Vec3 }>;
  bodies: Array<{ id: BodyId; v: Vec3; h: Horizontal }>;
  sunAlt: number;
}

function computeSky(date: Date, lat: number, lon: number): Sky {
  const lst = localSiderealTime(date, lon);
  const toDate = precession(date);
  const place = (ra: number, dec: number) => skyVector(toHorizontal(...toDate(ra, dec), lat, lst));
  const stars = new Float64Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.set(place(STARS[i * 4], STARS[i * 4 + 1]), i * 3);
  }
  const segs: number[] = [];
  const segRanges: Array<[number, number]> = [];
  for (const c of CONSTELLATIONS) {
    const start = segs.length;
    segRanges.push([start, start]);
    for (const line of c.lines) {
      for (let k = 0; k + 3 < line.length; k += 2) {
        segs.push(...place(line[k], line[k + 1]), ...place(line[k + 2], line[k + 3]));
      }
    }
    segRanges[segRanges.length - 1][1] = segs.length;
  }
  const labels = CONSTELLATIONS.map((c) => ({ name: c.name, v: place(c.label[0], c.label[1]) }));
  const bodies = BODIES.map((b) => {
    const h = bodyHorizontal(b.id, date, lat, lon);
    return { id: b.id, h, v: skyVector(h) };
  });
  return { stars, segments: Float64Array.from(segs), segRanges, labels, bodies, sunAlt: bodies[0].h.alt };
}

function starColor(bv: number): string {
  if (bv < 0) return '#AFC3FF';
  if (bv < 0.3) return '#E6ECFF';
  if (bv < 0.6) return '#FFF8EC';
  if (bv < 1.0) return '#FFE9C7';
  if (bv < 1.4) return '#FFD3A1';
  return '#FFBE85';
}

function compassWord(az: number): string {
  return ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(az / 45) % 8];
}

/** Where something is in the sky, as a unit vector. */
function vectorOf(s: Sky, p: Picked): Vec3 | null {
  if (p.kind === 'star') return [s.stars[p.index * 3], s.stars[p.index * 3 + 1], s.stars[p.index * 3 + 2]];
  if (p.kind === 'con') return s.labels[p.index]?.v ?? null;
  return s.bodies.find((b) => b.id === p.id)?.v ?? null;
}

/** Right ascension and declination of a star or constellation name, for the date. */
function fixedPosition(p: Exclude<Picked, { kind: 'body' }>, date: Date): [number, number] {
  const [ra, dec] = p.kind === 'star' ? [STARS[p.index * 4], STARS[p.index * 4 + 1]] : CONSTELLATIONS[p.index].label;
  return precession(date)(ra, dec);
}

/** Altitude of something at times around `date`, for working out when it rises and sets. */
function altitudeFn(p: Picked, date: Date, lat: number, lon: number): (d: Date) => number {
  if (p.kind === 'body') return (d) => bodyHorizontal(p.id, d, lat, lon).alt;
  const [ra, dec] = fixedPosition(p, date);
  return (d) => toHorizontal(ra, dec, lat, localSiderealTime(d, lon)).alt;
}

/** Altitude and compass bearing of something at a given time. */
function horizontalOf(p: Picked, date: Date, lat: number, lon: number): Horizontal {
  if (p.kind === 'body') return bodyHorizontal(p.id, date, lat, lon);
  const [ra, dec] = fixedPosition(p, date);
  return toHorizontal(ra, dec, lat, localSiderealTime(date, lon));
}

interface Found {
  label: string;
  sub: string;
  pick: Picked;
}

const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const SEARCHABLE: Found[] = [
  ...BODIES.map((b) => ({ label: b.name, sub: b.id === 'sun' || b.id === 'moon' ? '' : 'Planet', pick: { kind: 'body', id: b.id } as Picked })),
  ...CONSTELLATIONS.flatMap((c, i) =>
    // Serpens is in two halves: list it once.
    CONSTELLATIONS.findIndex((x) => x.id === c.id) === i
      ? [{ label: c.name, sub: c.en !== c.name ? `Constellation, the ${c.en}` : 'Constellation', pick: { kind: 'con', index: i } as Picked }]
      : [],
  ),
  ...STAR_LABELS.filter(([, name]) => name).map(([i, name, desig]) => ({
    label: name,
    sub: `Star, ${desig}${CON_NAMES.get(STAR_CONSTELLATIONS[i]) ? ` in ${CON_NAMES.get(STAR_CONSTELLATIONS[i])}` : ''}`,
    pick: { kind: 'star', index: i } as Picked,
  })),
];

function search(query: string): Found[] {
  const q = plain(query.trim());
  if (!q) return [];
  const scored = SEARCHABLE.map((f) => {
    const l = plain(f.label);
    const score = l.startsWith(q) ? 0 : l.split(/\s+/).some((w) => w.startsWith(q)) ? 1 : l.includes(q) ? 2 : plain(f.sub).includes(q) ? 3 : 9;
    return { f, score };
  });
  return scored
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score || a.f.label.length - b.f.label.length)
    .slice(0, 8)
    .map((x) => x.f);
}

function riseSetWords(t: RiseSet, zone: string): string {
  if (t.always === 'up') return 'Never sets from here: up all day and night.';
  if (t.always === 'down') return 'Never rises from here.';
  const when = (d: Date) => `${weekday(d, zone)} ${clockTime(d, zone)}`;
  const events: Array<[string, Date]> = [];
  if (t.rise) events.push(['Rises', t.rise]);
  if (t.set) events.push(['Sets', t.set]);
  return events
    .sort((a, b) => a[1].getTime() - b[1].getTime())
    .map(([w, d]) => `${w} ${when(d)}`)
    .join(' · ');
}

export function SkyView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [place, setPlace] = useState(DEFAULT_PLACE);
  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState<Mode>('drag');
  const [camera, setCamera] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [aim, setAim] = useState<Horizontal>({ az: 180, alt: 25 });
  const [panel, setPanel] = useState<'time' | 'find' | null>(null);
  /** A chosen night (0 is tonight) and minutes after noon, or null for right now. */
  const [chosen, setChosen] = useState<{ night: number; minutes: number } | null>(null);
  const [query, setQuery] = useState('');

  const view = useRef<View>(viewFromAngles(180, 25));
  const target = useRef<View | null>(null);
  const drag = useRef({ az: 180, alt: 25 });
  const offset = useRef(0);
  const fov = useRef(70);
  const sky = useRef<Sky | null>(null);
  const pickedRef = useRef<Picked | null>(null);
  const modeRef = useRef<Mode>('drag');
  const stream = useRef<MediaStream | null>(null);
  const dirty = useRef(true);
  const glide = useRef<{ az: number; alt: number } | null>(null);

  pickedRef.current = picked;
  modeRef.current = mode;

  // Positions change slowly: work them out every 30 seconds.
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);
  const shownTime = !now ? null : chosen ? nightStart(now, place.zone, chosen.night).getTime() + chosen.minutes * 60_000 : now.getTime();
  const shown = useMemo(() => (shownTime === null ? null : new Date(shownTime)), [shownTime]);
  useEffect(() => {
    if (!shown) return;
    sky.current = computeSky(shown, place.lat, place.lon);
    dirty.current = true;
  }, [shown, place]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const s = sky.current;
    if (!canvas || !s) return;
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const v = modeRef.current === 'sensor' ? turnView(view.current, offset.current) : view.current;
    const focal = H / 2 / Math.tan(((fov.current / 2) * Math.PI) / 180);
    const cx = W / 2;
    const cy = H / 2;
    const P = (p: Vec3) => project(v, p, cx, cy, focal);
    const zoom = Math.min(2, Math.max(0.8, 70 / fov.current));
    const onCamera = !!stream.current;

    if (!onCamera) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#03050C');
      g.addColorStop(1, '#0B1022');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // The ground, drawn in patches so it works at any tilt.
    ctx.fillStyle = onCamera ? 'rgba(6, 12, 8, 0.25)' : 'rgba(10, 20, 14, 0.92)';
    const bands = [0, -10, -25, -45, -70, -89.9];
    ctx.beginPath();
    for (let az = 0; az < 360; az += 6) {
      for (let b = 0; b < bands.length - 1; b++) {
        const corners = [
          P(skyVector({ alt: bands[b], az })),
          P(skyVector({ alt: bands[b], az: az + 6 })),
          P(skyVector({ alt: bands[b + 1], az: az + 6 })),
          P(skyVector({ alt: bands[b + 1], az })),
        ];
        if (corners.some((c) => !c)) continue;
        corners.forEach((c, i) => (i ? ctx.lineTo(c![0], c![1]) : ctx.moveTo(c![0], c![1])));
        ctx.closePath();
      }
    }
    // One fill for every patch, so no seams show between them.
    ctx.fill('nonzero');

    // Constellation figures, with a chosen one in gold.
    const pk = pickedRef.current;
    const lit = pk?.kind === 'con' ? s.segRanges[pk.index] : null;
    for (let i = 0; i < s.segments.length; i += 6) {
      const a = P([s.segments[i], s.segments[i + 1], s.segments[i + 2]]);
      const b = P([s.segments[i + 3], s.segments[i + 4], s.segments[i + 5]]);
      if (!a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > W * 1.5) continue;
      const below = s.segments[i + 2] < 0 && s.segments[i + 5] < 0;
      const gold = lit && i >= lit[0] && i < lit[1];
      ctx.lineWidth = gold ? 2 : 1;
      ctx.strokeStyle = gold ? '#FBBF24' : below ? 'rgba(129, 140, 248, 0.12)' : 'rgba(129, 140, 248, 0.45)';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }

    // Stars, brightest last so they sit on top.
    for (let i = STAR_COUNT - 1; i >= 0; i--) {
      const p = P([s.stars[i * 3], s.stars[i * 3 + 1], s.stars[i * 3 + 2]]);
      if (!p || p[0] < -10 || p[0] > W + 10 || p[1] < -10 || p[1] > H + 10) continue;
      const mag = STARS[i * 4 + 2];
      const r = Math.max(0.55, (3.4 - 0.55 * mag) * zoom);
      ctx.globalAlpha = s.stars[i * 3 + 2] < 0 ? 0.25 : 1;
      ctx.fillStyle = starColor(STARS[i * 4 + 3]);
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fill();
      if (mag < 1.6) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
        ctx.font = '600 11px system-ui, sans-serif';
        const label = LABEL_BY_STAR.get(i)?.name;
        const ringed = pk?.kind === 'star' && pk.index === i;
        if (label) ctx.fillText(label, p[0] + Math.max(r + 4, ringed ? RING_CLEAR : 0), p[1] + 4);
      }
    }
    ctx.globalAlpha = 1;

    // Constellation names.
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const l of s.labels) {
      const p = P(l.v);
      if (!p) continue;
      ctx.fillStyle = l.v[2] < 0 ? 'rgba(165, 180, 252, 0.18)' : 'rgba(165, 180, 252, 0.6)';
      ctx.fillText(l.name.toUpperCase(), p[0], p[1]);
    }

    // Sun, Moon and planets.
    ctx.font = '700 12px system-ui, sans-serif';
    for (const b of s.bodies) {
      const p = P(b.v);
      if (!p) continue;
      const meta = BODIES.find((x) => x.id === b.id)!;
      ctx.globalAlpha = b.h.alt < 0 ? 0.35 : 1;
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(p[0], p[1], meta.size * zoom, 0, Math.PI * 2);
      ctx.fill();
      const ringed = pk?.kind === 'body' && pk.id === b.id;
      ctx.fillText(meta.name, p[0], p[1] - Math.max(meta.size * zoom + 6, ringed ? RING_CLEAR : 0));
    }
    ctx.globalAlpha = 1;

    // Horizon and compass points.
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let pen = false;
    for (let az = 0; az <= 360; az += 2) {
      const p = P(skyVector({ alt: 0, az }));
      if (!p) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(p[0], p[1]);
      else ctx.moveTo(p[0], p[1]);
      pen = true;
    }
    ctx.stroke();
    ctx.font = '800 14px system-ui, sans-serif';
    COMPASS.forEach((label, k) => {
      const p = P(skyVector({ alt: 0, az: k * 45 }));
      if (!p) return;
      ctx.fillStyle = k % 2 ? 'rgba(167, 243, 208, 0.7)' : '#A7F3D0';
      ctx.fillText(label, p[0], p[1] + 18);
    });
    ctx.textAlign = 'start';

    // Ring around what's chosen, or an arrow toward it when it's off the screen.
    const pv = pk ? vectorOf(s, pk) : null;
    if (pv) {
      const pp = P(pv);
      const margin = 36;
      const onScreen = pp && pp[0] > margin && pp[0] < W - margin && pp[1] > margin + 60 && pp[1] < H - margin - 150;
      ctx.strokeStyle = '#FBBF24';
      ctx.fillStyle = '#FBBF24';
      ctx.lineWidth = 2;
      if (onScreen && pk?.kind !== 'con') {
        ctx.beginPath();
        ctx.arc(pp[0], pp[1], RING, 0, Math.PI * 2);
        ctx.stroke();
      } else if (!onScreen) {
        // Direction on the screen: right is +x, up is −y.
        const dx = v.right[0] * pv[0] + v.right[1] * pv[1] + v.right[2] * pv[2];
        const dy = -(v.up[0] * pv[0] + v.up[1] * pv[1] + v.up[2] * pv[2]);
        const ang = Math.atan2(dy, dx);
        // Keep the arrow between the header and the controls.
        const top = 90;
        const bottom = H - 190;
        const midY = (top + bottom) / 2;
        const rx = W / 2 - margin;
        const ry = (bottom - top) / 2;
        const t = Math.min(rx / Math.abs(Math.cos(ang) || 1e-9), ry / Math.abs(Math.sin(ang) || 1e-9));
        const ax = cx + Math.cos(ang) * t;
        const ay = midY + Math.sin(ang) * t;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -10);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }, []);

  // Draw loop: every frame while the phone steers, otherwise only after changes.
  useEffect(() => {
    let raf = 0;
    let lastAim = '';
    const loop = () => {
      if (modeRef.current === 'sensor' && target.current) {
        view.current = blendView(view.current, target.current, 0.25);
        dirty.current = true;
      } else if (glide.current) {
        // Swing the view smoothly to something she searched for.
        const g = glide.current;
        const dAz = ((g.az - drag.current.az + 540) % 360) - 180;
        const dAlt = g.alt - drag.current.alt;
        if (Math.abs(dAz) < 0.2 && Math.abs(dAlt) < 0.2) glide.current = null;
        drag.current = { az: (drag.current.az + dAz * 0.15 + 360) % 360, alt: drag.current.alt + dAlt * 0.15 };
        view.current = viewFromAngles(drag.current.az, drag.current.alt);
        dirty.current = true;
      }
      if (dirty.current) {
        dirty.current = false;
        draw();
        // Only re-render the words when they'd change.
        const a = viewAngles(modeRef.current === 'sensor' ? turnView(view.current, offset.current) : view.current);
        const key = `${compassWord(a.az)}${Math.round(a.alt)}`;
        if (key !== lastAim) {
          lastAim = key;
          setAim(a);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const onResize = () => (dirty.current = true);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [draw]);

  useEffect(() => {
    dirty.current = true;
  }, [picked]);

  // ---------- Touch and mouse ----------

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: 0, pinch: 0 });

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) gesture.current = { moved: 0, pinch: 0 };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (gesture.current.pinch > 0 && !stream.current) {
        fov.current = Math.min(110, Math.max(20, (fov.current * gesture.current.pinch) / d));
        dirty.current = true;
      }
      gesture.current.pinch = d;
      gesture.current.moved += 99;
      return;
    }
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    const degPerPx = fov.current / (canvasRef.current?.clientHeight || 600);
    if (modeRef.current === 'sensor') {
      // Sideways drags fix a compass that's off.
      offset.current += dx * degPerPx;
    } else {
      glide.current = null;
      drag.current.az = (drag.current.az - dx * degPerPx + 360) % 360;
      drag.current.alt = Math.min(89, Math.max(-60, drag.current.alt + dy * degPerPx));
      view.current = viewFromAngles(drag.current.az, drag.current.alt);
    }
    dirty.current = true;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const wasTap = pointers.current.size === 1 && gesture.current.moved < 8;
    pointers.current.delete(e.pointerId);
    if (wasTap) pick(e.clientX, e.clientY);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (stream.current) return;
    fov.current = Math.min(110, Math.max(20, fov.current * (e.deltaY > 0 ? 1.1 : 0.9)));
    dirty.current = true;
  };

  const pick = (x: number, y: number) => {
    const canvas = canvasRef.current;
    const s = sky.current;
    if (!canvas || !s) return;
    const rect = canvas.getBoundingClientRect();
    const px = x - rect.left;
    const py = y - rect.top;
    const v = modeRef.current === 'sensor' ? turnView(view.current, offset.current) : view.current;
    const focal = rect.height / 2 / Math.tan(((fov.current / 2) * Math.PI) / 180);
    let best: Picked | null = null;
    let bestScore = 30;
    for (const b of s.bodies) {
      const p = project(v, b.v, rect.width / 2, rect.height / 2, focal);
      if (!p) continue;
      const d = Math.hypot(p[0] - px, p[1] - py) - 6;
      if (d < bestScore) {
        bestScore = d;
        best = { kind: 'body', id: b.id };
      }
    }
    for (let i = 0; i < STAR_COUNT; i++) {
      const p = project(v, [s.stars[i * 3], s.stars[i * 3 + 1], s.stars[i * 3 + 2]], rect.width / 2, rect.height / 2, focal);
      if (!p) continue;
      // Favor bright stars a little when two are close.
      const d = Math.hypot(p[0] - px, p[1] - py) + STARS[i * 4 + 2] * 2;
      if (d < bestScore) {
        bestScore = d;
        best = { kind: 'star', index: i };
      }
    }
    if (best) play('tap');
    setPicked(best);
  };

  // ---------- Sensors, camera and location ----------

  const orientationCleanup = useRef<(() => void) | null>(null);

  const stopSensors = useCallback(() => {
    orientationCleanup.current?.();
    orientationCleanup.current = null;
    target.current = null;
    const a = viewAngles(turnView(view.current, offset.current));
    drag.current = { az: a.az, alt: Math.min(89, Math.max(-60, a.alt)) };
    view.current = viewFromAngles(drag.current.az, drag.current.alt);
    setMode('drag');
    dirty.current = true;
  }, []);

  const startSensors = async (): Promise<boolean> => {
    const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (!DOE) {
      setNotice('This device doesn’t report which way it’s pointing. Drag to look around instead.');
      return false;
    }
    if (typeof DOE.requestPermission === 'function') {
      try {
        if ((await DOE.requestPermission()) !== 'granted') {
          setNotice('Motion access was turned down. Drag to look around, or allow it in Safari’s settings for this site.');
          return false;
        }
      } catch {
        setNotice('Couldn’t get motion access. Drag to look around instead.');
        return false;
      }
    }
    const eventName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    let heard = false;
    let warnedCompass = false;
    const handler = (e: DeviceOrientationEvent) => {
      const heading = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      let alpha = e.alpha;
      if (typeof heading === 'number' && heading >= 0) alpha = 360 - heading;
      else if (eventName === 'deviceorientation' && !e.absolute && !warnedCompass) {
        warnedCompass = true;
        setNotice('No compass reading, so north may be off. Drag sideways to line the map up with the sky.');
      }
      if (alpha == null || e.beta == null || e.gamma == null) return;
      heard = true;
      const angle = window.screen.orientation?.angle ?? 0;
      target.current = viewFromDevice(alpha, e.beta, e.gamma, angle);
    };
    window.addEventListener(eventName, handler as EventListener);
    orientationCleanup.current = () => window.removeEventListener(eventName, handler as EventListener);
    setMode('sensor');
    offset.current = 0;
    window.setTimeout(() => {
      if (!heard && orientationCleanup.current) {
        stopSensors();
        setNotice('No motion sensor readings came in, so this device may not have them. Drag to look around instead.');
      }
    }, 2000);
    return true;
  };

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamera(false);
    fov.current = 70;
    dirty.current = true;
  }, []);

  const startCamera = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      stream.current = s;
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => undefined);
      }
      fov.current = CAMERA_FOV;
      setCamera(true);
      dirty.current = true;
      if (modeRef.current !== 'sensor') await startSensors();
    } catch {
      setNotice('Couldn’t open the camera. The map works without it.');
    }
  };

  useEffect(
    () => () => {
      orientationCleanup.current?.();
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  /** `quiet` is for the automatic check on opening: no sound, and no notice if it fails. */
  const locateMe = useCallback((quiet = false) => {
    if (!navigator.geolocation) {
      if (!quiet) setNotice('Location isn’t available here, so the sky is shown from Oʻahu.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const zone = deviceZone();
        setPlace({ lat: p.coords.latitude, lon: p.coords.longitude, label: 'Your location', zone });
        savePlace(p.coords.latitude, p.coords.longitude, zone);
        setNotice(null);
        if (!quiet) play('chime');
      },
      () => {
        if (!quiet) setNotice('Couldn’t get your location, so the sky is shown from Oʻahu.');
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
    );
  }, []);

  // Start from the last place she used, then update it without asking if she has already
  // allowed location. A first-time visitor sees Oʻahu and gets asked only on tapping the button.
  useEffect(() => {
    const saved = loadPlace();
    if (saved) setPlace({ zone: deviceZone(), ...saved, label: 'Your location' });
    let cancelled = false;
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((status) => {
        if (!cancelled && status.state === 'granted') locateMe(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locateMe]);

  // ---------- Words ----------

  const info = useMemo(() => {
    if (!picked || !shown) return null;
    const h = horizontalOf(picked, shown, place.lat, place.lon);
    const times = riseSet(altitudeFn(picked, shown, place.lat, place.lon), shown, picked.kind === 'body' && (picked.id === 'sun' || picked.id === 'moon') ? -0.833 : 0);
    if (picked.kind === 'body') {
      const meta = BODIES.find((x) => x.id === picked.id)!;
      return { title: meta.name, sub: picked.id === 'sun' || picked.id === 'moon' ? '' : 'Planet', h, times, fact: meta.fact };
    }
    if (picked.kind === 'con') {
      const c = CONSTELLATIONS[picked.index];
      return { title: c.name, sub: c.en !== c.name ? `Constellation, the ${c.en}` : 'Constellation', h, times, fact: '' };
    }
    const i = picked.index;
    const label = LABEL_BY_STAR.get(i);
    const conName = CON_NAMES.get(STAR_CONSTELLATIONS[i]);
    return {
      title: label?.name || label?.desig || 'Star',
      sub: [label?.name ? label.desig : '', conName ? `in ${conName}` : '', `magnitude ${STARS[i * 4 + 2].toFixed(1)}`].filter(Boolean).join(' · '),
      h,
      times,
      fact: '',
    };
  }, [picked, shown, place]);

  const sunAlt = shown ? bodyHorizontal('sun', shown, place.lat, place.lon).alt : -90;
  const time = shown ? (chosen ? `${weekday(shown, place.zone)} ${clockTime(shown, place.zone)}` : clockTime(shown, place.zone)) : '';
  // Say which clock it is when it isn't the one on her phone.
  const zoneLabel = shown ? zoneNote(shown, place.zone) : '';
  const results = useMemo(() => search(query), [query]);

  /** Choose something to find: name it, and swing the view to it unless the phone is doing the steering. */
  const choose = (f: Found) => {
    play('tap');
    setPicked(f.pick);
    setPanel(null);
    setQuery('');
    if (shown && modeRef.current === 'drag') {
      const h = horizontalOf(f.pick, shown, place.lat, place.lon);
      glide.current = { az: h.az, alt: Math.max(-20, Math.min(80, h.alt)) };
    }
    dirty.current = true;
  };

  // When she changes the time, follow what she found (the phone does its own steering).
  const chosenKey = chosen ? `${chosen.night}-${chosen.minutes}` : 'now';
  useEffect(() => {
    const pk = pickedRef.current;
    if (!pk || !shown || modeRef.current !== 'drag') return;
    const h = horizontalOf(pk, shown, place.lat, place.lon);
    glide.current = { az: h.az, alt: Math.max(-20, Math.min(80, h.alt)) };
    // Only when the chosen time changes, not every 30-second tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenKey]);

  /** Up now, for the Find panel before she types. */
  const upNow = useMemo(() => {
    if (!shown) return [];
    const alt = (f: Found) => horizontalOf(f.pick, shown, place.lat, place.lon).alt;
    const bodies = SEARCHABLE.filter((f) => f.pick.kind === 'body' && alt(f) > 0);
    const cons = SEARCHABLE.filter((f) => f.pick.kind === 'con')
      .map((f) => ({ f, up: alt(f) }))
      .filter((x) => x.up > 20)
      .sort((a, b) => b.up - a.up)
      .slice(0, 6)
      .map((x) => x.f);
    return [...bodies, ...cons];
  }, [shown, place]);

  const night0 = now ? nightStart(now, place.zone) : null;

  return (
    <div className="fixed inset-0 z-[70] select-none overflow-hidden bg-ink-900 text-white">
      <video ref={videoRef} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${camera ? '' : 'hidden'}`} />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onWheel={onWheel}
        role="img"
        aria-label={`Star map of the sky from ${place.label}, looking ${compassWord(aim.az)}, ${Math.round(aim.alt)}° up.`}
      />

      <header className="absolute inset-x-0 top-0 flex items-start gap-2 bg-gradient-to-b from-ink-900/90 to-transparent px-3 pb-6 pt-[calc(var(--safe-top)+10px)]">
        <Link href="/" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink-700/80 text-white" aria-label="Leave the star map">
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl leading-tight">{chosen ? 'Sky at' : 'Sky now'}</h1>
          <p className="truncate text-xs text-haze">
            {place.label} · <span className={chosen ? 'font-semibold text-gold' : ''}>{time}{zoneLabel && ` ${zoneLabel}`}</span> · looking {compassWord(aim.az)}, {Math.round(aim.alt)}° up
          </p>
        </div>
        <button
          type="button"
          aria-pressed={panel === 'time'}
          aria-label="Change the time"
          onClick={() => {
            play('toggle');
            setPanel((p) => (p === 'time' ? null : 'time'));
          }}
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${panel === 'time' || chosen ? 'bg-gold text-ink' : 'bg-ink-700/80 text-white'}`}
        >
          <Clock className="h-5 w-5" aria-hidden />
        </button>
        <button
          type="button"
          aria-pressed={panel === 'find'}
          aria-label="Find a star, planet or constellation"
          onClick={() => {
            play('toggle');
            setPanel((p) => (p === 'find' ? null : 'find'));
          }}
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${panel === 'find' ? 'bg-gold text-ink' : 'bg-ink-700/80 text-white'}`}
        >
          <Search className="h-5 w-5" aria-hidden />
        </button>
      </header>

      {panel === 'find' && (
        <div className="absolute inset-x-3 top-[calc(var(--safe-top)+66px)] rounded-2xl border border-card-line bg-ink-700/95 p-3 shadow-xl">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jupiter, Orion, Polaris…"
            aria-label="Search the sky"
            className="min-h-11 w-full rounded-xl border border-card-line bg-ink-900 px-3 text-base text-white outline-none placeholder:text-haze focus:border-gold"
          />
          {!query.trim() && upNow.length > 0 && <p className="mt-3 text-[11px] font-bold uppercase tracking-wider text-haze">Up {chosen ? 'then' : 'now'}</p>}
          <ul className="mt-1 max-h-[45dvh] overflow-y-auto">
            {(query.trim() ? results : upNow).map((f) => (
              <li key={`${f.pick.kind}-${'id' in f.pick ? f.pick.id : f.pick.index}`}>
                <button type="button" onClick={() => choose(f)} className="flex min-h-11 w-full flex-col justify-center rounded-lg px-2 py-1.5 text-left hover:bg-white/5">
                  <span className="text-sm font-semibold text-white">{f.label}</span>
                  {f.sub && <span className="text-xs text-haze">{f.sub}</span>}
                </button>
              </li>
            ))}
            {query.trim() && results.length === 0 && <li className="px-2 py-2 text-sm text-haze">Nothing by that name. Try a planet, a bright star or a constellation.</li>}
          </ul>
        </div>
      )}

      {panel === 'time' && night0 && (
        <div className="absolute inset-x-3 top-[calc(var(--safe-top)+66px)] rounded-2xl border border-card-line bg-ink-700/95 p-3 shadow-xl">
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Night">
            {Array.from({ length: 7 }, (_, n) => {
              const day = nightStart(now!, place.zone, n);
              const on = (chosen?.night ?? 0) === n && !!chosen;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    play('toggle');
                    const nowMin = Math.round((now!.getTime() - night0.getTime()) / 60_000 / 15) * 15;
                    // Default to 9 PM on other nights, or keep the time already picked.
                    setChosen((c) => ({ night: n, minutes: c?.minutes ?? (n === 0 ? Math.min(Math.max(nowMin, 0), 1425) : 540) }));
                  }}
                  className={`min-h-10 shrink-0 rounded-xl px-3 text-xs font-bold ${on ? 'bg-gold text-ink' : 'border border-card-line text-slate-200'}`}
                >
                  {n === 0 ? 'Tonight' : n === 1 ? 'Tomorrow' : weekday(day, place.zone)}
                </button>
              );
            })}
          </div>
          <label className="mt-2 block text-sm font-semibold text-white">
            {shown ? `${weekday(shown, place.zone, 'long')} ${clockTime(shown, place.zone)} ${zoneLabel}` : ''}
            <input
              type="range"
              min={0}
              max={1425}
              step={15}
              value={chosen?.minutes ?? Math.min(Math.max(Math.round((now!.getTime() - night0.getTime()) / 60_000 / 15) * 15, 0), 1425)}
              onChange={(e) => setChosen((c) => ({ night: c?.night ?? 0, minutes: Number(e.target.value) }))}
              aria-label="Time of night"
              className="mt-1 block w-full accent-gold"
            />
          </label>
          <div className="flex justify-between text-[11px] text-haze">
            <span>Noon</span>
            <span>6 PM</span>
            <span>Midnight</span>
            <span>6 AM</span>
            <span>Noon</span>
          </div>
          <button
            type="button"
            disabled={!chosen}
            onClick={() => {
              play('tap');
              setChosen(null);
            }}
            className="mt-2 min-h-10 rounded-xl border border-slate-500 px-4 text-sm font-semibold text-slate-200 disabled:opacity-40"
          >
            Back to now
          </button>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-ink-900/95 via-ink-900/70 to-transparent px-3 pb-[calc(var(--safe-bottom)+12px)] pt-10">
        {sunAlt > -6 && !info && !notice && (
          <p className="rounded-2xl bg-ink-700/85 px-3 py-2 text-xs leading-relaxed text-slate-300">
            {sunAlt > 0 ? `The Sun is up${chosen ? ' then' : ''}, so daylight hides the stars, but this shows where they are.` : `It’s twilight${chosen ? ' then' : ''}: only the brightest stars and planets show.`}
          </p>
        )}
        {mode === 'sensor' && !info && !notice && (
          <p className="rounded-2xl bg-ink-700/85 px-3 py-2 text-xs leading-relaxed text-slate-300">
            Hold your phone up to the sky. If the map doesn’t line up, drag sideways to turn it. Tap a star to name it.
          </p>
        )}
        {notice && (
          <div className="flex items-start gap-2 rounded-2xl border border-gold/40 bg-ink-700/90 px-3 py-2 text-xs leading-relaxed text-gold-soft">
            <span className="flex-1">{notice}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="-m-1 p-1">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
        {info && (
          <div className="flex items-start gap-2 rounded-2xl border border-card-line bg-ink-700/95 p-3" aria-live="polite">
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg leading-tight">{info.title}</p>
              {info.sub && <p className="text-xs text-haze">{info.sub}</p>}
              <p className="mt-1 text-sm text-slate-300">
                {info.h.alt >= 0
                  ? `${Math.round(info.h.alt)}° above the horizon, toward the ${compassWord(info.h.az)}.`
                  : `Below the horizon ${chosen ? 'then' : 'right now'}, ${Math.round(-info.h.alt)}° down, toward the ${compassWord(info.h.az)}.`}
              </p>
              <p className="mt-0.5 text-xs text-gold-soft">{riseSetWords(info.times, place.zone)}{zoneLabel && !info.times.always && ` (${zoneLabel})`}</p>
              {info.fact && <p className="mt-1 text-sm text-slate-300">{info.fact}</p>}
            </div>
            <button type="button" onClick={() => setPicked(null)} aria-label="Close" className="-m-1 p-1 text-haze">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            aria-pressed={mode === 'sensor'}
            onClick={() => {
              play('toggle');
              setNotice(null);
              if (mode === 'sensor') {
                if (camera) stopCamera();
                stopSensors();
              } else void startSensors();
            }}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold ${mode === 'sensor' ? 'bg-gold text-ink' : 'bg-ink-700/90 text-slate-200'}`}
          >
            {mode === 'sensor' ? <Hand className="h-5 w-5" aria-hidden /> : <Compass className="h-5 w-5" aria-hidden />}
            {mode === 'sensor' ? 'Drag instead' : 'Point phone'}
          </button>
          <button
            type="button"
            aria-pressed={camera}
            onClick={() => {
              play('toggle');
              setNotice(null);
              if (camera) stopCamera();
              else void startCamera();
            }}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold ${camera ? 'bg-gold text-ink' : 'bg-ink-700/90 text-slate-200'}`}
          >
            {camera ? <CameraOff className="h-5 w-5" aria-hidden /> : <Camera className="h-5 w-5" aria-hidden />}
            {camera ? 'Camera off' : 'Camera'}
          </button>
          <button
            type="button"
            onClick={() => {
              play('tap');
              locateMe();
            }}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold ${place !== DEFAULT_PLACE ? 'bg-mint/20 text-mint-soft' : 'bg-ink-700/90 text-slate-200'}`}
          >
            <MapPin className="h-5 w-5" aria-hidden />
            {place !== DEFAULT_PLACE ? 'Located' : 'My location'}
          </button>
        </div>
        <p className="text-center text-[10px] text-haze/70">
          Stars from the Yale Bright Star Catalogue via{' '}
          <a href="https://github.com/ofrohn/d3-celestial" target="_blank" rel="noopener noreferrer" className="underline">
            d3-celestial
          </a>{' '}
          © Olaf Frohn, BSD license. Your location stays on your phone.
        </p>
      </div>
    </div>
  );
}
