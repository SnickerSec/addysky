'use client';

import { useEffect, useState } from 'react';
import {
  Atom, Dices, Earth, Eclipse, Moon, Orbit, Pencil, Radar, Rocket, Satellite, Sparkles, Star, Sun, Telescope, UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useStore } from './StoreProvider';
import { MAX_NICKNAME, PROFILE_ICON_IDS, cleanNickname, randomNickname, type ProfileIconId } from '@/lib/profile';
import { computeObservatorySummary } from '@/lib/observatory';
import { SPIRE_SYNC_EVENT, loadSpireCareer } from '@/lib/spire/engine';
import { play } from '@/lib/audio';

const ICONS: Record<ProfileIconId, { Icon: LucideIcon; tint: string }> = {
  rocket: { Icon: Rocket, tint: 'bg-coral/15 text-coral-soft' },
  moon: { Icon: Moon, tint: 'bg-nebula/15 text-nebula-soft' },
  sun: { Icon: Sun, tint: 'bg-gold/15 text-gold' },
  star: { Icon: Star, tint: 'bg-gold/15 text-gold-soft' },
  orbit: { Icon: Orbit, tint: 'bg-mint/15 text-mint' },
  telescope: { Icon: Telescope, tint: 'bg-nebula/15 text-nebula-soft' },
  satellite: { Icon: Satellite, tint: 'bg-sky-400/15 text-sky-300' },
  earth: { Icon: Earth, tint: 'bg-mint/15 text-mint-soft' },
  eclipse: { Icon: Eclipse, tint: 'bg-gold/15 text-gold' },
  atom: { Icon: Atom, tint: 'bg-sky-400/15 text-sky-200' },
  radar: { Icon: Radar, tint: 'bg-mint/15 text-mint' },
  sparkles: { Icon: Sparkles, tint: 'bg-coral/15 text-coral-soft' },
};

export function ProfileIcon({ id, className = 'h-12 w-12' }: { id: ProfileIconId; className?: string }) {
  const { Icon, tint } = ICONS[id];
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-2xl ${tint} ${className}`}>
      <Icon className="h-1/2 w-1/2" />
    </span>
  );
}

export function ProfileCard() {
  const { state, onlineSave } = useStore();
  const [editing, setEditing] = useState(false);
  const [career, setCareer] = useState(loadSpireCareer);
  useEffect(() => {
    const sync = () => setCareer(loadSpireCareer());
    window.addEventListener(SPIRE_SYNC_EVENT, sync);
    return () => window.removeEventListener(SPIRE_SYNC_EVENT, sync);
  }, []);

  if (editing) return <ProfileEditor onDone={() => setEditing(false)} />;

  const { profile } = state;
  if (!profile) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="mb-4 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-dashed border-card-line p-3 text-left hover:border-gold/50"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5">
          <UserRound className="h-6 w-6 text-haze" aria-hidden />
        </span>
        <span>
          <span className="block text-sm font-semibold text-white">Create your profile</span>
          <span className="block text-xs text-haze">Pick a nickname and a space icon. Optional, and only you see it.</span>
        </span>
      </button>
    );
  }

  const summary = computeObservatorySummary(state, career);
  const saved = onlineSave.status === 'saved' ? 'Saved online' : onlineSave.status === 'saving' ? 'Saving…' : 'Saved on this device';
  const stats = [
    { label: 'Solved', value: `${summary.solvedCount}/${summary.totalNodes}` },
    { label: 'Badges', value: `${summary.earnedBadgeCount}/${summary.badges.length}` },
    { label: 'Best streak', value: `${state.bestStreak}d` },
    { label: 'Spire wins', value: String(summary.spire.wins) },
  ];
  return (
    <section aria-label="Your profile" className="mb-4 rounded-2xl border border-card-line bg-ink-700/60 p-3">
      <div className="flex items-center gap-3">
        <ProfileIcon id={profile.icon} />
        <div className="min-w-0 flex-1">
          <p className="break-words font-display text-xl leading-tight text-white">{profile.nickname}</p>
          <p className="text-xs text-haze">
            <span className="text-gold-soft">{summary.rank.title}</span> · {saved}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Edit profile"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-haze hover:bg-white/5 hover:text-white"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-4 gap-1.5 text-center">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse justify-end rounded-xl bg-white/5 px-1 py-2">
            <dt className="text-[11px] leading-tight text-haze">{s.label}</dt>
            <dd className="text-sm font-bold tabular-nums text-white">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ProfileEditor({ onDone }: { onDone: () => void }) {
  const { state, setProfile } = useStore();
  const [nickname, setNickname] = useState(() => state.profile?.nickname ?? randomNickname());
  const [icon, setIcon] = useState<ProfileIconId>(
    () => state.profile?.icon ?? PROFILE_ICON_IDS[Math.floor(Math.random() * PROFILE_ICON_IDS.length)],
  );
  const clean = cleanNickname(nickname);

  return (
    <form
      aria-label="Edit profile"
      className="mb-4 space-y-3 rounded-2xl border border-gold/35 bg-ink-700/60 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!clean) return;
        play('chime');
        setProfile({ nickname: clean, icon });
        onDone();
      }}
    >
      <div>
        <label htmlFor="profile-nickname" className="text-sm font-medium text-white">
          Nickname
        </label>
        <div className="mt-1.5 flex gap-2">
          {/* 16px text stops iPhones zooming in on focus. */}
          <input
            id="profile-nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={MAX_NICKNAME}
            autoComplete="off"
            enterKeyHint="done"
            aria-describedby="profile-hint"
            className="min-h-11 w-full min-w-0 rounded-xl border border-card-line bg-ink-700 px-3 text-base text-white focus:border-gold focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              play('tap');
              setNickname(randomNickname());
            }}
            aria-label="Suggest another nickname"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-gold hover:bg-white/10"
          >
            <Dices className="h-5 w-5" />
          </button>
        </div>
        <p id="profile-hint" className="mt-1.5 text-xs text-haze">
          Only you see this. Use a nickname, not your full name.
        </p>
      </div>
      <div role="group" aria-label="Icon" className="grid grid-cols-4 justify-items-center gap-1.5 min-[400px]:grid-cols-6">
        {PROFILE_ICON_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-label={id}
            aria-pressed={icon === id}
            onClick={() => setIcon(id)}
            className={`rounded-2xl border-2 ${icon === id ? 'border-gold' : 'border-transparent hover:border-white/20'}`}
          >
            <ProfileIcon id={id} className="h-11 w-11" />
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onDone} className="min-h-11 flex-1 rounded-xl bg-white/5 text-sm text-white">
          Cancel
        </button>
        <button
          type="submit"
          disabled={!clean}
          className="min-h-11 flex-1 rounded-xl bg-gold text-sm font-semibold text-ink disabled:opacity-50"
        >
          Save
        </button>
      </div>
      {state.profile && (
        <button
          type="button"
          onClick={() => {
            setProfile(null);
            onDone();
          }}
          className="min-h-11 w-full text-xs text-haze hover:text-coral"
        >
          Remove profile (keeps your progress)
        </button>
      )}
    </form>
  );
}
