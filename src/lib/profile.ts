/** Optional and private: only the player ever sees this. It must never appear on share cards. */
export interface PlayerProfile {
  nickname: string;
  icon: ProfileIconId;
}

export const PROFILE_ICON_IDS = [
  'rocket',
  'moon',
  'sun',
  'star',
  'orbit',
  'telescope',
  'satellite',
  'earth',
  'eclipse',
  'atom',
  'radar',
  'sparkles',
] as const;
export type ProfileIconId = (typeof PROFILE_ICON_IDS)[number];

export const MAX_NICKNAME = 20;

const FIRST = [
  'Comet', 'Lunar', 'Solar', 'Nebula', 'Cosmic', 'Stellar', 'Orbit', 'Galaxy',
  'Aurora', 'Meteor', 'Saturn', 'Nova', 'Quasar', 'Pulsar', 'Eclipse', 'Twilight',
];
const SECOND = [
  'Fox', 'Otter', 'Owl', 'Panda', 'Falcon', 'Lynx', 'Turtle', 'Wolf',
  'Koala', 'Raven', 'Dolphin', 'Tiger', 'Badger', 'Heron', 'Gecko', 'Moose',
];

const pick = <T,>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)];

export function randomNickname(rng: () => number = Math.random): string {
  return `${pick(FIRST, rng)} ${pick(SECOND, rng)}`;
}

/** Tidies a typed or loaded nickname. Returns '' when nothing usable is left. */
export function cleanNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const text = raw
    .slice(0, 200)
    .replace(/\s+/g, ' ')
    // Control characters and text-direction overrides can garble the screen around them.
    .replace(/[\p{Cc}\p{Cs}​‎‏‪-‮⁦-⁩﻿]/gu, '')
    .trim();
  return Array.from(text).slice(0, MAX_NICKNAME).join('').trim();
}

export function sanitizeProfile(raw: unknown): PlayerProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<PlayerProfile>;
  const nickname = cleanNickname(p.nickname);
  if (!nickname) return null;
  return { nickname, icon: PROFILE_ICON_IDS.find((id) => id === p.icon) ?? 'rocket' };
}
