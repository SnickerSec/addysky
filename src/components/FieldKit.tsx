'use client';

import { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, Copy, Download, Gem, Music, RotateCcw, Shield, Upload, Volume2, VolumeX, Zap } from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import { formatCountdown, useNow, useStore } from './StoreProvider';
import { MathDial } from './HUD';
import { InstallSettings } from './InstallCard';
import { PasskeyControls } from './PasskeyControls';
import { ProfileCard } from './ProfileCard';
import { QuestList } from './QuestList';
import { RangeSlider } from './RangeSlider';
import { BOOST_COST, MAX_SHIELDS, SHIELD_COST, exportStateJson, isBoostActive } from '@/lib/retentionStore';
import { loadSpireCareer, loadSpireRun } from '@/lib/spire/engine';
import { getSfxVolume, haptic, play, setSfxVolume, unlockAudio } from '@/lib/audio';
import { spireMusic } from '@/lib/spireMusic';

export function FieldKit() {
  const { state, ui, setUi, buyShield, buyBoost, claimQuest, toggleSound, importBackup, resetAll, onlineSave } = useStore();
  const now = useNow(1000);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [sfxPct, setSfxPct] = useState(85);
  const [musicPct, setMusicPct] = useState(75);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastPreviewAtRef = useRef(0);
  const boost = isBoostActive(state, now);

  useEffect(() => {
    const syncAudio = () => {
      setSfxPct(Math.round(getSfxVolume() * 100));
      setMusicPct(Math.round(spireMusic.getMusicVolume() * 100));
      setMusicEnabled(spireMusic.isMusicEnabled());
    };
    syncAudio();
    return spireMusic.subscribe(syncAudio);
  }, [ui.fieldKitOpen]);
  const close = () => {
    setUi({ fieldKitOpen: false });
    setMsg(null);
    setConfirmReset(false);
    setImportOpen(false);
    setImportText('');
  };
  const shieldFull = state.nebulaShields >= MAX_SHIELDS;

  const currentBackupJson = () =>
    exportStateJson(state, {
      career: loadSpireCareer(),
      activeRun: loadSpireRun(),
    });

  const downloadBackup = () => {
    const json = currentBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `addysky-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    play('tap');
    setMsg('Backup file downloaded.');
  };

  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(currentBackupJson());
      play('tap');
      setMsg('Backup JSON copied to clipboard.');
    } catch {
      setMsg('Clipboard unavailable — use Download Backup instead.');
    }
  };

  const handleImport = (raw: string) => {
    const res = importBackup(raw);
    if (res.ok) {
      play('chime');
      setImportOpen(false);
      setImportText('');
      setMsg('Progress restored from backup!');
    } else {
      play('wrong');
      haptic(30);
      setMsg(res.error);
    }
  };

  return (
    <BottomSheet open={ui.fieldKitOpen} onClose={close} title="Field Kit">
      <ProfileCard />
      <div className="mb-4 flex items-center justify-between rounded-2xl bg-sky-400/10 px-4 py-3">
        <span className="text-sm text-slate-300">Starlight Gems</span>
        <span className="flex items-center gap-1.5 text-lg font-bold text-sky-200">
          <Gem className="h-5 w-5 text-sky-300" /> {state.gems}
        </span>
      </div>

      <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-haze">Daily Quests</h3>
      <QuestList quests={state.dailyQuests} onClaim={claimQuest} />

      <h3 className="mb-2 mt-6 text-xs font-bold uppercase tracking-widest text-haze">Supply Shop</h3>
      <div className="space-y-2.5">
        <ShopItem
          Icon={Shield}
          tint="text-nebula"
          title="Nebula Shield"
          desc={`Protects your streak for one missed day. You hold ${state.nebulaShields}/${MAX_SHIELDS}.`}
          cost={SHIELD_COST}
          disabled={shieldFull || state.gems < SHIELD_COST}
          cta={shieldFull ? 'Full' : 'Buy'}
          onBuy={() => {
            if (buyShield()) setMsg('Shield equipped — your streak is safer tonight.');
            else {
              haptic(30);
              setMsg(shieldFull ? 'You already carry the maximum shields.' : 'Not enough gems yet — claim quests to earn more.');
            }
          }}
        />
        <ShopItem
          Icon={Zap}
          tint="text-gold"
          title="2× XP Boost · 10 min"
          desc={boost ? `Active — ${formatCountdown((state.xpBoostExpiresAt ?? now) - now)} left. Buying adds 10 more minutes.` : 'Double every XP reward for the next 10 minutes.'}
          cost={BOOST_COST}
          disabled={state.gems < BOOST_COST}
          cta={boost ? 'Extend' : 'Activate'}
          onBuy={() => {
            if (buyBoost()) setMsg('2× XP Boost activated — go crack a case!');
            else {
              haptic(30);
              setMsg('Not enough gems yet — claim quests to earn more.');
            }
          }}
        />
      </div>
      <div aria-live="polite" aria-atomic="true">
        {msg && <p className="mt-3 animate-fade rounded-xl bg-white/5 p-3 text-center text-sm text-slate-200">{msg}</p>}
      </div>

      <h3 className="mb-2 mt-6 text-xs font-bold uppercase tracking-widest text-haze">Settings</h3>
      <div className="space-y-2.5">
        <div className="space-y-3 rounded-2xl border border-card-line p-3">
          <div>
            <p className="text-sm font-medium text-white">Math level</p>
            <p className="text-xs text-haze">Class is intro college level. Intuition skips the math, and Deep Dive adds more.</p>
          </div>
          <MathDial />
        </div>
        <div className="space-y-3.5 rounded-2xl border border-card-line p-3">
          <button
            type="button"
            onClick={toggleSound}
            className="flex min-h-10 w-full items-center justify-between text-left"
          >
            <div>
              <p className="text-sm font-medium text-white">Sound &amp; Music</p>
              <p className="text-xs text-haze">Master toggle and independent volume mix.</p>
            </div>
            <span className="flex items-center gap-2 text-sm text-haze">
              {state.soundEnabled ? <Volume2 className="h-5 w-5 text-gold" /> : <VolumeX className="h-5 w-5" />}
              {state.soundEnabled ? 'On' : 'Muted'}
            </span>
          </button>

          <div className={`space-y-3 border-t border-card-line pt-3 transition-opacity ${state.soundEnabled ? '' : 'opacity-45'}`}>
            <RangeSlider
              label="SFX volume"
              value={sfxPct}
              min={0}
              max={100}
              step={5}
              unit="%"
              accent="#FBBF24"
              locked={!state.soundEnabled}
              onChange={(v) => {
                unlockAudio();
                setSfxPct(v);
                setSfxVolume(v / 100);
                const nowMs = Date.now();
                if (v > 0 && nowMs - lastPreviewAtRef.current > 140) {
                  lastPreviewAtRef.current = nowMs;
                  play('card_draw');
                }
              }}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-nebula-soft">
                  <Music className="h-3.5 w-3.5" /> Starspire soundtrack
                </span>
                <button
                  type="button"
                  disabled={!state.soundEnabled}
                  aria-pressed={musicEnabled && state.soundEnabled}
                  onClick={() => {
                    unlockAudio();
                    const next = !musicEnabled;
                    setMusicEnabled(next);
                    spireMusic.setMusicEnabled(next);
                    play('toggle');
                  }}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                    musicEnabled && state.soundEnabled
                      ? 'border-nebula/50 bg-nebula/15 text-nebula-soft'
                      : 'border-card-line bg-ink-700 text-haze'
                  }`}
                >
                  {musicEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <RangeSlider
                label="Music volume"
                value={musicPct}
                min={0}
                max={100}
                step={5}
                unit="%"
                accent="#818CF8"
                locked={!state.soundEnabled || !musicEnabled}
                onChange={(v) => {
                  unlockAudio();
                  setMusicPct(v);
                  spireMusic.setMusicVolume(v / 100);
                }}
              />
            </div>
          </div>
        </div>

        <OnlineSave now={now} />
        <InstallSettings />

        {/* Backup & Restore */}
        <div className="rounded-2xl border border-card-line p-3">
          <p className="text-sm font-medium text-white">Save backup</p>
          <p className="text-xs text-haze">Export or restore your streak, XP, solved cases, and Starspire records across devices.</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={downloadBackup}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-white/5 px-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Download className="h-3.5 w-3.5 text-gold" /> Export
            </button>
            <button
              type="button"
              onClick={copyBackup}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-white/5 px-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Copy className="h-3.5 w-3.5 text-nebula-soft" /> Copy
            </button>
            <button
              type="button"
              onClick={() => setImportOpen((o) => !o)}
              className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-white/5 px-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <Upload className="h-3.5 w-3.5 text-mint" /> Restore
            </button>
          </div>
          {importOpen && (
            <div className="mt-3 space-y-2 border-t border-card-line pt-3">
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  f.text().then(handleImport).catch(() => setMsg('Could not read file.'));
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-10 w-full rounded-xl border border-dashed border-card-line bg-ink-700 text-xs font-semibold text-slate-200 hover:border-gold/50"
              >
                Choose backup .json file
              </button>
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={3}
                placeholder="Or paste backup JSON here…"
                aria-label="Paste backup JSON"
                className="w-full rounded-xl border border-card-line bg-ink-700 p-2.5 font-mono text-xs text-white placeholder:text-slate-400 focus:border-gold focus:outline-none"
              />
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => handleImport(importText)}
                className="min-h-10 w-full rounded-xl bg-gold text-xs font-bold text-ink disabled:opacity-50"
              >
                Restore from pasted JSON
              </button>
            </div>
          )}
        </div>
        {!confirmReset ? (
          <button
            onClick={() => setConfirmReset(true)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-xs text-haze hover:text-coral"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset all progress
          </button>
        ) : (
          <div className="rounded-2xl border border-coral/40 bg-coral/5 p-3 text-sm">
            <p className="mb-2 text-coral-soft">Erase XP, streak, gems, solved cases, Starspire records, and Astral Clash cards{onlineSave.status === 'off' ? ' on this device' : ', including your online copy'}?{state.profile && ' Your profile stays.'}</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmReset(false)} className="min-h-11 flex-1 rounded-xl bg-white/5 text-white">
                Keep
              </button>
              <button
                onClick={() => {
                  resetAll();
                  close();
                  window.location.href = '/';
                }}
                className="min-h-11 flex-1 rounded-xl bg-coral font-semibold text-ink"
              >
                Erase
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

function savedAgo(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

function OnlineSave({ now }: { now: number }) {
  const { onlineSave, deleteOnlineSave, turnOnOnlineSave } = useStore();
  const { status, savedAt } = onlineSave;
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const off = status === 'off';
  const text = {
    checking: 'Checking your online copy…',
    empty: 'Your progress will save automatically once you start playing.',
    saving: 'Saving…',
    saved: savedAt ? `Saved online ${savedAgo(now - savedAt)}.` : 'Saved online.',
    local: 'Saved on this device. It will save online when the connection is back.',
    off: 'Off. Your progress is only saved on this device.',
  }[status];
  const Icon = off || status === 'local' ? CloudOff : Cloud;

  return (
    <div className="rounded-2xl border border-card-line p-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white">Online saving</p>
          <p className="text-xs text-haze">{text}</p>
          {!off && <p className="mt-1 text-xs text-haze">Only your game progress and nickname are saved, never an email.</p>}
        </div>
        <Icon className={`h-5 w-5 shrink-0 ${status === 'saved' ? 'text-mint' : 'text-haze'}`} aria-hidden />
      </div>
      {off ? (
        <button
          type="button"
          onClick={turnOnOnlineSave}
          className="mt-2.5 min-h-11 w-full rounded-xl bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10"
        >
          Turn on online saving
        </button>
      ) : confirming ? (
        <div className="mt-2.5 rounded-xl border border-coral/40 bg-coral/5 p-3 text-sm">
          <p className="mb-2 text-coral-soft">
            Delete your online copy? Your progress stays on this device, and online saving turns off.
            {onlineSave.protected && ' This also removes protection and turns off online saving on your other devices.'}
          </p>
          {failed && (
            <p role="alert" className="mb-2 text-xs text-white">
              Couldn&apos;t confirm that your data was deleted. Check your connection and try again.
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 flex-1 rounded-xl bg-white/5 text-white">
              Keep
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setFailed(false);
                const ok = await deleteOnlineSave();
                setBusy(false);
                setFailed(!ok);
                if (ok) setConfirming(false);
              }}
              className="min-h-11 flex-1 rounded-xl bg-coral font-semibold text-ink disabled:opacity-50"
            >
              {busy ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setConfirming(true);
          }}
          className="mt-1 min-h-11 text-xs text-haze underline underline-offset-2 hover:text-coral"
        >
          Delete my online data
        </button>
      )}
      <PasskeyControls />
    </div>
  );
}

function ShopItem(props: {
  Icon: typeof Shield;
  tint: string;
  title: string;
  desc: string;
  cost: number;
  cta: string;
  disabled: boolean;
  onBuy: () => void;
}) {
  const { Icon } = props;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-card-line bg-ink-700/60 p-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5">
        <Icon className={`h-6 w-6 ${props.tint}`} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white">{props.title}</p>
        <p className="text-xs leading-snug text-haze">{props.desc}</p>
      </div>
      <button
        onClick={props.onBuy}
        aria-disabled={props.disabled}
        className={`flex h-12 min-w-16 shrink-0 flex-col items-center justify-center rounded-xl px-3 text-xs font-bold ${
          props.disabled ? 'bg-white/5 text-slate-400' : 'bg-sky-400 text-ink active:scale-95'
        }`}
      >
        {props.cta}
        <span className="flex items-center gap-0.5 font-mono text-xs">
          <Gem className="h-3 w-3" />
          {props.cost}
        </span>
      </button>
    </div>
  );
}
