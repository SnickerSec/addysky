# Working on AddySky

`main` deploys automatically to https://addysky.com. Never push to it directly, even if
asked to "push to main": open a pull request and merge that instead. GitHub does not
enforce this on the current plan, so it depends on you.

## Making a change

1. Branch from the latest `origin/main`.
2. Before pushing, run `npm test`, `npm run typecheck` and `npm run build`.
3. Push the branch and open a pull request with `gh pr create`.
4. Wait for the `checks` job: `gh pr checks --watch`. If `main` has moved, merge it into
   your branch and let the checks run again.
5. Merge with `gh pr merge --squash` once checks pass. Ask the user first if the change
   removes a feature or alters how the app works. Never merge with failing checks.
6. Railway deploys after the checks pass on `main`. Confirm the live site works.

Several agents work here at once. Never force-push `main`, and leave other worktrees'
uncommitted changes alone.

## Things that break easily

- Player progress lives in `localStorage`. Saves and backups made under the old AstraCase
  name must keep loading, so keep the legacy names in `src/lib/retentionStore.ts`.
- Progress is also saved online: `src/lib/progressSync.ts` mirrors `localStorage` to
  `/api/progress`, which needs `DATABASE_URL` (Postgres). Without it the game still works
  and saves on the device only. New progress must go through `saveState`, `saveSpireRun` or
  `saveSpireCareer`, and new `RetentionState` fields need a default in `createInitialState`
  or the server drops them.
- Passkeys ("Protect with Face ID") belong to the `addysky.com` domain. Moving the site to
  another domain makes every player's passkey stop working.
- Several devices can share one online save. Anything that deliberately lowers progress, like a
  reset, must call `replaceOnline()` first or a merge with another device will undo it.
- Automatic changes to saved progress, like the new-day rollover, must go through
  `commitQuietly`. If they count as play, an idle device overwrites newer progress.
- `src/lib/spire/validRun.ts` drops runs it doesn't recognise. Removing a card, relic, enemy or
  loadout from the game ends any saved run that uses it.
- Fonts come from `@fontsource-variable` packages. Don't use `next/font/google`: it
  downloads fonts during the build, which has failed deploys.
- Increase the `CACHE` version in `public/sw.js` when changing its page list or the icons.
- Astral Clash is a standalone page, `public/astral-clash.html`, that runs in a frame at `/clash`.
  It can't save anything itself: it messages `src/components/ClashFrame.tsx`, which goes through the
  store. Card IDs in `src/lib/clash.ts` (booster packs) must match `CARDS` in the page, and players
  own cards by ID, so don't rename or remove them.
- Course-guide practice answers are saved by question ID, and the IDs in `src/data/uaPractice.ts`
  count each reading's questions in order. Add questions after a reading's existing ones; don't
  reorder or remove them.
