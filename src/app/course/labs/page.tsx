'use client';

import Link from 'next/link';
import { ArrowLeft, BookOpen, Check, FlaskConical } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import { ParallaxLab } from '@/components/labs/ParallaxLab';
import { CraterLab } from '@/components/labs/CraterLab';
import { ClusterLab } from '@/components/labs/ClusterLab';
import { SunspotLab } from '@/components/labs/SunspotLab';
import { MilkyWayLab } from '@/components/labs/MilkyWayLab';
import { GalaxyLab } from '@/components/labs/GalaxyLab';
import { readingSection } from '@/data/units';
import { ReadingLink } from '@/components/ReadingLink';

const ACTIVITIES = [
  {
    id: 'craters',
    lab: 4,
    title: 'Count craters to date the Moon’s surface',
    reading: '9-3-impact-craters',
    Body: CraterLab,
  },
  {
    id: 'sunspots',
    lab: 5,
    title: 'Time the Sun’s spin with a sunspot',
    reading: '15-2-the-solar-cycle',
    Body: SunspotLab,
  },
  {
    id: 'parallax',
    lab: 6,
    title: 'Measure a star’s parallax',
    reading: '19-2-surveying-the-stars',
    Body: ParallaxLab,
  },
  {
    id: 'clusters',
    lab: 8,
    title: 'Find the galaxy’s center from globular clusters',
    reading: '25-1-the-architecture-of-the-galaxy',
    Body: ClusterLab,
  },
  {
    id: 'milkyway',
    lab: 9,
    title: 'Map the Milky Way and see through its dust',
    reading: '25-1-the-architecture-of-the-galaxy',
    Body: MilkyWayLab,
  },
  {
    id: 'galaxies',
    lab: 10,
    title: 'Sort galaxies by shape',
    reading: '26-2-types-of-galaxies',
    Body: GalaxyLab,
  },
] as const;

export default function LabsPage() {
  const { state, hydrated, recordLabDone } = useStore();
  const done = (id: string) => (hydrated ? state.labs[id] : undefined);
  return (
    <div className="mx-auto max-w-2xl px-4 pb-8 pt-5 md:pt-8">
      <Link href="/course" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-haze hover:text-white">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Course guide
      </Link>

      <section className="mt-1 rounded-3xl border border-mint/40 bg-gradient-to-b from-mint/15 via-card to-card p-5">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-mint-soft">
          <FlaskConical className="h-4 w-4" aria-hidden /> AY 102 lab activities
        </p>
        <h1 className="mt-1 font-display text-3xl text-white">Try the lab first</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Hands-on versions of six AY 102 labs: you measure, work it out and check your answer, like the lab’s own exercises. They’re practice, not
          the real lab, so follow your lab manual for what to hand in.
        </p>
        <nav aria-label="Activities" className="mt-3 flex flex-wrap gap-2">
          {ACTIVITIES.map((a) => (
            <a
              key={a.id}
              href={`#${a.id}`}
              className={`inline-flex min-h-10 items-center gap-1 rounded-xl border bg-ink-700 px-3 py-2 text-xs font-semibold hover:text-white ${
                done(a.id) ? 'border-mint/40 text-mint-soft' : 'border-card-line text-slate-200'
              }`}
            >
              {done(a.id) && <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-label="Done" />}
              Lab {a.lab}: {a.title}
            </a>
          ))}
        </nav>
      </section>

      {ACTIVITIES.map(({ id, lab, title, reading, Body }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="mt-4 scroll-mt-4 rounded-3xl border border-card-line bg-card p-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mint-soft">
            Lab {lab}
            {done(id) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-2 py-0.5 normal-case tracking-normal text-mint">
                <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden /> {done(id)!.allRight ? 'Done, all right' : 'Done'}
              </span>
            )}
          </p>
          <h2 id={`${id}-title`} className="mt-0.5 font-display text-xl text-white">
            {title}
          </h2>
          <div className="mt-3">
            <Body onDone={(allRight) => recordLabDone(id, allRight)} />
          </div>
          <ReadingLink
            reading={reading}
            className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-nebula-soft hover:text-white"
          >
            <BookOpen className="h-4 w-4" aria-hidden /> Read OpenStax {readingSection(reading)}
          </ReadingLink>
        </section>
      ))}
    </div>
  );
}
