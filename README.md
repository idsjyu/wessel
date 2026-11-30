# Wessel

A hand-drawn, picture-book 3D life-sim for the browser. Wessel's girlfriend is away for a selectable 14-day or 30-day run.
Keep him happy (coffee, food, climbing, music, the occasional shower) until she comes home.

Everything runs offline in the browser. All geometry, textures, sound and music are procedural
and original; saves and the leaderboard live in `localStorage` on your device.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build        # type-check + production build into dist/
pnpm test         # rule tests + headless behaviour-controller tests (vitest)
node scripts/smoke.mjs http://127.0.0.1:3000   # HTTP smoke check of a running server
```

## Controls

| Input | What it does |
| --- | --- |
| Click an object | Opens its action menu next to the object (time stops while the menu is open). |
| Choose an action | Wessel walks there, plays the animation and the clock fast-forwards through the action. |
| Double-click the floor / **Follow** button | Zoom into Wessel's room; the camera then follows him from room to room. In **Overview**, drag empty space to pan and scroll to zoom. |
| Pause / 1x / 2x / 4x | Clock controls in the upper right (Space also toggles pause). |
| Calendar | Always-expanded calendar for the selected run; weekdays and weekends use distinct colors. |
| Gear (lower right) | Save, Resume last save, Restart run, Share result, Local leaderboard, How to play, Credits, Sound, Low walls. |
| Esc | Closes menus. |

The fridge opens a food picker: choose one or two dishes, then press **Serve on the table** to begin. The dining table is no longer a separate serving step. The front door holds
the outings: work, a run, climbing alone or with friends, and buying coffee. If an outing overlaps
weekday work hours, Wessel hesitates. You can still send him, but he misses work, and that
penalty applies once per day.

When you leave him alone he follows his own routine: wandering, toilet visits, the sofa and his
phone, typing or snacking at the table, an office fart, looking out of the window. These idle
habits never fix his needs.

## Rules at a glance

- Every day runs from 07:00 to midnight. Weekday work is 09:00 to 18:00. A day whose average
  Happiness is 90 or more earns a stamp, and consecutive stamps form a combo.
- Six stats are tracked: Happiness, Stress, Fullness, Muscle (can exceed 100), Wessel Cleanliness and Home
  Cleanliness. Every stat change from an action or event shows its cause and a signed number.
  Passive decay is silent.
- Weekly goals: 3 climbing trips and at least one social activity. Each social activity after the
  first in a week adds stress.
- On the final day of the selected 14- or 30-day run his girlfriend comes home. You get one of 10 illustrated endings, chosen with
  deterministic tie-breaking. Then a split-screen recap shows the local leaderboard alongside the
  couple's quiet moments, with up to 15 snapshots from the run.

## Where the tuning lives

**All numbers are in [`src/sim/config.ts`](src/sim/config.ts)**, which is documented inline:
the clock, starting stats, passive decay, visual thresholds, scoring, beans, meals, every action,
instrument gauges, weekly and daily rules, shower refusal, random events, hints, idle routine
weights, movement speeds, snapshots and endings.

## Code layout

| Path | Responsibility |
| --- | --- |
| `src/sim/config.ts` | Single documented tuning module. |
| `src/sim/engine.ts` | Pure, deterministic rules (seeded PRNG): time, stats, actions, days, weeks, events and endings. No rendering. |
| `src/store/brain.ts` | Behaviour controller: turns commands, the clock and the idle routine into step scripts (walk, pose and fast-forward, call, away). Each action resolves exactly once. |
| `src/store/gameStore.ts` | Zustand UI store: screen, menus, messages, stat flashes and the HUD view. |
| `src/persist/storage.ts` | Save, resume, run history and leaderboard, recap snapshots and preferences (localStorage). |
| `src/world/*` | Three.js scene with React Three Fiber: apartment layout from the floor plan, furniture, the Wessel rig, FX and the camera. |
| `src/ui/*` | HUD, action menu, cards and modals, title, ending illustrations (`vignette.ts`) and recap. |
| `src/audio/sfx.ts` | WebAudio synth for sound effects and the original piano phrase. |
| `tests/` | `sim.test.ts` (rules) and `brain.test.ts` (headless frame-by-frame controller). |

## Credits

The Patrick Hand font is by Patrick Wagesreiter, under the SIL Open Font License 1.1 (`public/fonts/PatrickHand-OFL.txt`).
The game is built with React, three.js, React Three Fiber, Drei and Zustand (MIT).

## Versions and GitHub

Every change is shipped as a numbered version:

```sh
export GAME_RUNTIME=<Manus game runtime directory>
pnpm release --message "Short summary of the change" [--bump patch|minor|major]
```

The script integrates the latest `origin/main`, bumps `package.json`, adds a `CHANGELOG.md` entry, runs the typecheck and tests, commits, tags `vX.Y.Z`, records the Manus checkpoint (push to `origin main`) and mirrors `main` plus the tag to GitHub (`idsjyu/wessel`, remote `github`). The Manus-managed repository stays the source of truth; GitHub is a mirror, so make changes here rather than on GitHub. Generated share images (`assets/share/*.png`) are restored from `assets.lock.json` and are not stored in Git.
