# Blades of Steel Remake (Android) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal Android APK remake of NES Blades of Steel with 1P-vs-CPU gameplay, 32 current NHL teams/rosters, and GitHub Actions APK build.

**Architecture:** A static HTML5 Canvas/JS game in `game/` (no framework) holds all gameplay/UI. Node scripts generate embedded team/roster data and run unit tests (Node built-in test runner). Capacitor wraps `game/` into a real Gradle Android project (`android/`) and GitHub Actions builds a debug APK artifact.

**Tech Stack:** Plain JS (ES modules), HTML5 Canvas, Node.js (tests + data scripts), Capacitor 6 + Android/Gradle, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-04-10-blades-of-steel-remake-design.md`

## Global Constraints

- Project files live only on `D:\Projects\BladesOfSteel-Remake` (no project saves on C).
- Deliverable is a real Gradle Android project that builds a debug APK (`assembleDebug`) locally and in GitHub Actions.
- Standalone remake: no ROM, no emulator, no NHL logos/licensed marks, no copyrighted assets.
- 1 player vs CPU only. 3 difficulties: Junior / College / Pro.
- 32 NHL teams (2025/26 names) with distinct colors. Current 2025/26 player last names per team shown above players on ice.
- NES-faithful feel: 3 skaters + goalie per side on ice; Exhibition + 32-team Tournament (5 rounds); fights (3 bumps -> fight, loser 2-min penalty), penalty shot when fight near net; shootout on tie (5 shots then sudden death); intermission mini-game; voice/SFX cues.
- Landscape touch controls (virtual joystick + A shoot/check + B pass/switch) and keyboard support for desktop testing.
- Tournament: 32-team bracket, loss = eliminated (restart tournament), bracket saved in localStorage between games, no mid-match resume.

## Review Focus

- Touch controls on a phone: joystick + A/B must move/shoot/pass reliably without scrolling/zooming the page (expected: page fixed, multi-touch works).
- Fight/penalty-shot state transitions: fight near net awards penalty shot (not power play); loser otherwise gets 2-min power play; scoreboard/manpower updates (expected: no stuck state).
- Tournament persistence: close/reopen mid-tournament keeps bracket/progress, but a finished loss shows eliminated/restart (expected: no corrupt bracket).
- 32-team roster data completeness: every team has >= 5 skaters + 1 goalie with non-empty last names (expected: no undefined names over players).
- APK build in CI: workflow produces `app-debug.apk` artifact from clean checkout (expected: no missing generated/android files).

---

### Task 1: Project scaffold and CI

**Files:**
- Create: `package.json`, `.gitignore`, `README.md`, `capacitor.config.json`
- Create: `game/index.html`, `game/styles.css`, `game/src/main.js`
- Create: `.github/workflows/android-apk.yml`
- Create: `scripts/smoke-check.mjs`

**Interfaces:**
- Produces: runnable static game entry (`game/index.html` loads `game/src/main.js` as ES module); npm scripts `test`, `build`, `sync:android`.

- [ ] **Step 1: Init git repo and base folders**
Run: `git init` in `D:\Projects\BladesOfSteel-Remake`; create `game/src`, `game/assets`, `scripts`, `tests`.

- [ ] **Step 2: Create `package.json`**
```json
{ "name":"blades-of-steel-remake","private":true,"type":"module",
  "scripts":{
    "test":"node --test tests/*.test.mjs",
    "build":"node scripts/build-web.mjs",
    "sync:android":"npx cap sync android"
  },
  "dependencies":{"@capacitor/core":"^6.2.0"},
  "devDependencies":{"@capacitor/cli":"^6.2.0","@capacitor/android":"^6.2.0"}
}
```

- [ ] **Step 3: Create `capacitor.config.json`** with `appId: "com.bladesofsteel.remake"`, `appName: "Blades of Steel Remake"`, `webDir: "dist"`.
- [ ] **Step 4: Create `.gitignore`** (node_modules, dist, android local files as appropriate; keep android project tracked except build/.gradle/local.properties).
- [ ] **Step 5: Create `game/index.html`** landscape meta/viewport (`width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no`), loads `./src/main.js`, canvas + HUD containers.
- [ ] **Step 6: Create `game/styles.css`** full-screen black background, no scroll/touch-callout, canvas centered, landscape layout.
- [ ] **Step 7: Create `game/src/main.js`** draws "Blades of Steel Remake" placeholder and exports nothing; confirms module loads.
- [ ] **Step 8: Create `scripts/build-web.mjs`** copies `game/` to `dist/` (Node fs cp recursive).
- [ ] **Step 9: Create `.github/workflows/android-apk.yml`** (push + workflow_dispatch): checkout, setup-node 20, setup-java 17 (temurin), setup Android SDK, `npm ci`, `npm run build`, `npx cap add android || true`, `npx cap sync android`, `cd android && ./gradlew assembleDebug`, upload `android/app/build/outputs/apk/debug/app-debug.apk`.
- [ ] **Step 10: Run `node --test tests/*.test.mjs`** (no tests yet) and `node scripts/build-web.mjs` to verify build script.
- [ ] **Step 11: Commit**
`git add -A && git commit -m "chore: scaffold web game and android ci"`

### Task 2: Team and roster data (32 NHL teams, current last names)

**Files:**
- Create: `scripts/fetch-rosters.mjs`
- Create: `game/src/data/teams.js`
- Create: `tests/teams.test.mjs`

**Interfaces:**
- Produces: `TEAMS` (array of 32) and `getTeamById(id)`, `getRoster(teamId)` from `game/src/data/teams.js`.
- Team shape: `{ id, city, name, abbr, colors: { primary, secondary, accent }, roster: { forwards:[lastName...], defense:[lastName...], goalies:[lastName...] } }`

- [ ] **Step 1: Write failing test `tests/teams.test.mjs`**
```js
import test from 'node:test'; import assert from 'node:assert/strict';
import { TEAMS, getTeamById } from '../game/src/data/teams.js';
test('has 32 teams with unique ids', () => { assert.equal(TEAMS.length, 32); assert.equal(new Set(TEAMS.map(t=>t.id)).size, 32); });
test('each team has roster names', () => { for (const t of TEAMS) { assert.ok(t.roster.forwards.length>=3); assert.ok(t.roster.defense.length>=2); assert.ok(t.roster.goalies.length>=1); for (const n of [...t.roster.forwards,...t.roster.defense,...t.roster.goalies]) assert.match(n, /\S/); }});
test('includes known teams', () => { assert.ok(getTeamById('TOR')); assert.ok(getTeamById('MTL')); assert.ok(getTeamById('UTA')); });
```
- [ ] **Step 2: Run test to verify it fails**
Run: `node --test tests/teams.test.mjs` — Expected: FAIL (module not found).
- [ ] **Step 3: Create `scripts/fetch-rosters.mjs`** that fetches `https://api-web.nhle.com/v1/roster/{ABBR}/current` for all 32 team abbrs (TOR,MTL,EDM,VAN,NYR,CHI,LAK,MIN,BOS,BUF,CGY,CAR,COL,CBJ,DAL,DET,FLA,NSH,NJD,NYI,OTT,PHI,PIT,SJS,SEA,STL,TBL,UTA,VGK,WSH,WPG,ANA) and emits `game/src/data/teams.js` with embedded roster last names (fallback to manual list if fetch fails). Run it to generate data.
- [ ] **Step 4: Implement `game/src/data/teams.js`** (generated/hand-checked) exporting `TEAMS`, `getTeamById`, `getRoster`.
- [ ] **Step 5: Run test**
Run: `node --test tests/teams.test.mjs` — Expected: PASS.
- [ ] **Step 6: Commit**
`git add -A && git commit -m "feat: add 32 NHL teams and current rosters"`

### Task 3: Game rules/state engine

**Files:**
- Create: `game/src/engine/rules.js`
- Create: `tests/rules.test.mjs`

**Interfaces:**
- Produces: pure functions/constants used by gameplay.
- `createMatchState({homeId, awayId, difficulty, periodLengthSec})` -> state object.
- `tickClock(state, dtSec)` -> mutates/returns state; handles period end.
- `scoreGoal(state, team)` -> increments score.
- `registerBump(state, aId, bId, nearNet)` -> returns `{ fight:false } | { fight:true, nearNet, winner:null }`.
- `resolveFight(state, { loserTeam, nearNet })` -> applies penalty (2:00) or returns `penaltyShot`.
- `createShootoutState()` / `recordShootoutShot(state, scored)` -> determines winner after 5 each then sudden death.
- Difficulty constants: `DIFFICULTY = { junior, college, pro }` with `cpuSpeed`, `shotAccuracy`, `aggression`.

- [ ] **Step 1: Write failing tests `tests/rules.test.mjs`** covering: clock ticks down and advances period; goal increments; 3 bumps triggers fight; fight near net => penaltyShot; fight not near net => 2-min penalty + manpower; shootout winner after 5; sudden death.
- [ ] **Step 2: Run test to verify fail** (`node --test tests/rules.test.mjs`).
- [ ] **Step 3: Implement `rules.js`** minimal pure logic to satisfy tests (no DOM/canvas).
- [ ] **Step 4: Run test to verify pass**.
- [ ] **Step 5: Commit**

### Task 4: Tournament bracket + persistence

**Files:**
- Create: `game/src/engine/tournament.js`
- Create: `tests/tournament.test.mjs`

**Interfaces:**
- `createTournament({ teamIds, playerTeamId, rngSeed? })` -> 32-team bracket (16/8/4/2/1 rounds).
- `advanceTournament(t, matchResult)` -> records winner, returns next match or champion.
- `serializeTournament(t)` / `loadTournament(json)` -> localStorage persistence.
- `pickMatchupForPlayer(t)` -> next unplayed match involving player.

- [ ] **Step 1: Write failing tests** (32 teams -> 5 rounds; player advances on win; loss marks eliminated; serialize/load roundtrip; next matchup correct).
- [ ] **Step 2: Run fail**.
- [ ] **Step 3: Implement `tournament.js`**.
- [ ] **Step 4: Run pass**.
- [ ] **Step 5: Commit**

### Task 5: Canvas renderer, rink, HUD

**Files:**
- Create: `game/src/render/renderer.js`, `game/src/render/hud.js`
- Modify: `game/index.html`, `game/styles.css`, `game/src/main.js`

**Interfaces:**
- `createRenderer(canvas)` -> `{ resize(), clear(), drawRink(), drawPlayer(p), drawPuck(p), drawLabel(text,x,y), drawOverlay(text) }`.
- `drawHUD(ctx,state,teams)` shows score, period, clock, penalty indicators.

- [ ] **Step 1: Implement renderer/rink/HUD (visual, no unit test; smoke by opening `game/index.html`).**
- [ ] **Step 2: Run `node scripts/build-web.mjs`**.
- [ ] **Step 3: Commit**

### Task 6: Input (touch + keyboard)

**Files:**
- Create: `game/src/input/controls.js`
- Modify: `game/src/main.js`, `game/styles.css`

**Interfaces:**
- `createControls(rootEl)` -> `{ getMoveVector(), isShoot(), isPass(), consumeAction(name), setMode('play'|'fight'|'shootout') }`
- Touch: left virtual joystick, right A/B buttons; fight mode shows high/low punch/block; preventDefault to stop scroll/zoom.

- [ ] **Step 1: Implement controls and on-screen buttons; keyboard arrows/WASD + Z/X/Space.**
- [ ] **Step 2: Manual smoke in browser (desktop keys).**
- [ ] **Step 3: Commit**

### Task 7: Core gameplay (skating, puck, AI, match loop)

**Files:**
- Create: `game/src/engine/match.js`, `game/src/engine/ai.js`, `game/src/engine/entities.js`
- Modify: `game/src/main.js`

**Interfaces:**
- `createMatch(config)` -> `{ state, update(dt,input), render(renderer), isFinished() }`
- Entities: player skater `{x,y,vx,vy,teamId,name,role,active}`, puck `{x,y,vx,vy,ownerId}`.
- AI: `updateAI(match, difficulty)` moves CPU skaters/goalie, decides shoot/pass.

- [ ] **Step 1: Implement entities/physics (move, collide, puck pickup/pass/shoot, boards).**
- [ ] **Step 2: Implement AI per difficulty.**
- [ ] **Step 3: Wire match loop in `main.js` (requestAnimationFrame, dt).**
- [ ] **Step 4: Manual smoke: exhibition starts, can skate/pass/shoot/score.**
- [ ] **Step 5: Commit**

### Task 8: Fights, penalty shot, shootout, intermission

**Files:**
- Create: `game/src/engine/fight.js`, `game/src/engine/minigame.js`
- Modify: `game/src/engine/match.js`, `game/src/render/hud.js`, `game/src/input/controls.js`

**Interfaces:**
- Fight overlay state machine: `idle -> preface -> fight -> result` using `rules.resolveFight`.
- Penalty shot mode: shooter aims/power, defender controls goalie.
- Shootout mode: uses `createShootoutState/recordShootoutShot`.
- Intermission mini-game: simple Gradius-style dodge/shoot, skippable.

- [ ] **Step 1: Implement fight trigger + fight mini-game UI/logic.**
- [ ] **Step 2: Implement penalty shot mode.**
- [ ] **Step 3: Implement tie shootout.**
- [ ] **Step 4: Implement intermission + mini-game.**
- [ ] **Step 5: Manual smoke full flow.**
- [ ] **Step 6: Commit**

### Task 9: Menus, team select, tournament flow, audio

**Files:**
- Create: `game/src/ui/menu.js`, `game/src/ui/audio.js`
- Modify: `game/src/main.js`, `game/index.html`, `game/styles.css`

**Interfaces:**
- Menu screens: main, exhibition team select (32 teams), tournament (pick team + show bracket), settings, game over/cup.
- `audio.play(name)` for cues: `blades`, `faceoff`, `fight`, `pass`, `goal`, `hit`, `horn` (synthesized with WebAudio, no binary assets required).

- [ ] **Step 1: Implement menu flow and team selection (all 32).**
- [ ] **Step 2: Wire tournament bracket progression + persistence.**
- [ ] **Step 3: Add WebAudio cues + mute toggle.**
- [ ] **Step 4: Manual smoke: exhibition + tournament win/loss/save.**
- [ ] **Step 5: Commit**

### Task 10: Android/Capacitor packaging + final verification

**Files:**
- Create/Modify: `android/` (generated), `README.md`, `.github/workflows/android-apk.yml`
- Modify: `capacitor.config.json`

**Interfaces:**
- `npm run build && npx cap sync android` produces synced Android project.
- GH Actions builds debug APK artifact.

- [ ] **Step 1: Install deps and generate android project**
Run in project: `npm install`; `npm run build`; `npx cap add android`; `npx cap sync android`.
- [ ] **Step 2: Set Android manifest to landscape, app name/icon basics, minSdk 24.**
- [ ] **Step 3: Ensure `android/` is committed (except ignored local files) so CI builds.**
- [ ] **Step 4: Run tests**
Run: `node --test tests/*.test.mjs` — Expected: PASS.
- [ ] **Step 5: Run build**
Run: `npm run build` — Expected: dist created.
- [ ] **Step 6: Update README** with local build + GitHub Actions APK download instructions.
- [ ] **Step 7: Commit**
`git add -A && git commit -m "feat: android packaging and apk ci"`
