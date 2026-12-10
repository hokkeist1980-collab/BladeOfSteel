# Blades of Steel Remake (Android) — Design

## Intent
A personal Android remake of the NES game *Blades of Steel* (Konami, 1988). It is a standalone game (new code and new assets) that recreates the original’s fast arcade-hockey feel for one player on their own phone. The result is a real Android project that can be built into an APK (including via GitHub Actions).

## Goals
- Faithful arcade-hockey feel: exhibition + tournament, fights, penalty shots, shootout on tie, intermission mini-game, retro voice/SFX cues.
- Single-player vs CPU (3 difficulties: Junior, College, Pro), like the original.
- All 32 current NHL teams (2025/26 season names) selectable, with distinct colors; no official logos.
- Current (2025/26) player last names per team, shown above players on the ice.
- Touch controls designed for landscape phone play.
- A repository that builds a ready-to-install debug APK through GitHub Actions.

## Non-goals
- No online multiplayer, no leaderboards, no accounts.
- No Google Play publishing work (store listing/signing for Play is out of scope; debug APK is the deliverable).
- No real NHL logos, licensed marks, or copyrighted ROM assets.
- No emulation/ROM wrapping.

## Anti-goals
- Not a realistic hockey sim.
- Not a generic hockey game with Blades of Steel name only; core original mechanics must be recognizable.

## Constraints
- Personal use on the owner’s Android phone.
- Project files live on disk D (no project saves on C). Project folder: `D:\Projects\BladesOfSteel-Remake`.
- APK build must be principled: a real Gradle Android project, buildable locally and in GitHub Actions.

## Approaches considered
1. **Capacitor + Gradle Android project wrapping an HTML5 Canvas game (chosen).** Real Android/Gradle project (`android/`), standard `assembleDebug` build, easy GitHub Actions CI. Game logic is HTML5/JS so the gameplay can be iterated quickly. Tradeoff: WebView-based, not a native game engine.
2. **Godot 4 project exported to Android.** Good game-engine workflow, but APK export/toolchain is less direct in CI and requires Godot templates. Rejected for the “APK builds in GitHub repo” goal.
3. **Native Kotlin game.** Most native, but slowest to reach playable hockey gameplay and hardest to iterate. Rejected.

Chosen: option 1.

## Design

### Tech / repo structure
- `game/` — mobile web game (static): `index.html`, `styles.css`, `src/*.js`, `assets/` (sprites, audio). No heavy framework; plain JS modules + Canvas 2D.
- `android/` — Capacitor-generated Android Gradle project.
- `capacitor.config.*`, `package.json` — Node/Capacitor config (scripts: build/copy/sync).
- `.github/workflows/android-apk.yml` — builds debug APK on push and manual dispatch; uploads APK artifact.
- `docs/superpowers/specs/` — this design.

Build path (local/CI): install Node deps -> sync web assets into Capacitor Android project -> `gradlew assembleDebug`. CI uses `actions/setup-node`, `actions/setup-java`, Android SDK, Gradle cache.

### Game structure
- **Main menu:** Exhibition, Tournament, Settings (difficulty default, sound on/off), Credits/About.
- **Team select:** pick from 32 NHL teams (name + jersey colors). CPU picks an opponent (Exhibition) or bracket is generated (Tournament).
- **Modes:**
  - *Exhibition:* 1 game, user team vs CPU, chosen difficulty.
  - *Tournament:* 16-team playoff bracket (user’s team + 15 CPU teams sampled from the 32). Win 4 rounds to win the Cup. Bracket is saved locally (localStorage) so a phone close doesn’t lose progress. (My call: 16-team bracket keeps the original playoff feel while still using the full 32-team pool; all 32 remain selectable.)
- **Difficulty:** Junior / College / Pro (CPU speed, aggression, shot accuracy, reaction).

### Teams (32, NHL 2025/26)
Anaheim Ducks, Boston Bruins, Buffalo Sabres, Calgary Flames, Carolina Hurricanes, Chicago Blackhawks, Colorado Avalanche, Columbus Blue Jackets, Dallas Stars, Detroit Red Wings, Edmonton Oilers, Florida Panthers, Los Angeles Kings, Minnesota Wild, Montreal Canadiens, Nashville Predators, New Jersey Devils, New York Islanders, New York Rangers, Ottawa Senators, Philadelphia Flyers, Pittsburgh Penguins, San Jose Sharks, Seattle Kraken, St. Louis Blues, Tampa Bay Lightning, Toronto Maple Leafs, Utah Mammoth, Vancouver Canucks, Vegas Golden Knights, Washington Capitals, Winnipeg Jets. Each defined by id, city/name, primary/secondary jersey colors.

### Core gameplay (faithful)
- **Rink/match:** 3 periods (shortened for mobile, e.g. 3:00 each, configurable by constant), top-down rink view, scoreboard (score, period, timer), penalties.
- **Players:** 3 skaters + goalie per side on ice (NES-faithful on-ice count), drawn from the team roster (3F/2D/G). Each skater shows their last name above them on the ice. Rosters use current (2025/26 season) NHL player last names for each team (embedded data snapshot). Player controls the active skater (nearest to puck / last passer) and can switch active skater. Goalie is AI during regular play.
- **Skating/puck:** 8-direction movement, puck possession, loose puck, pass, shot, body check. Basic puck physics (friction, bounce off boards).
- **CPU AI:** per-difficulty behavior for offense/defense/goalie (chase puck, pass, shoot, clear, cover).
- **Faceoff:** “Faceoff” cue; puck drop; players contest.
- **Fights:** triggered by repeated collisions between same opponents (original rule spirit). Pre-fight shove; fight mini-game overlay: punch high/low, block high/low, 5-hit health. Loser gets a 2-minute penalty (power play, manpower advantage); winner not penalized. If fight breaks out near the net, referee awards a penalty shot instead. “Fight!” / hit reaction cues.
- **Penalty shot / shootout control:** when shooting, player aims and shoots; when defending, player controls the goalie (left/right/dive). Shootout: 5 shots per side, then sudden death.
- **Penalties:** fight-loser penalty only (faithful scope). Scoreboard shows penalty timer and manpower.
- **Icing/offside (light):** keep original’s simple feel (no strict offside like original; basic icing/reset to avoid degenerate play) — tuned for fun.
- **End of game:** if tied, 5-shot shootout then sudden death rounds.
- **Intermission:** score/stats screen + a small playable Gradius-style bonus mini-game (simple dodge/shoot) as a nod to the original; skippable.
- **Audio:** original-feel short cues (synthesized/generated, not ripped): “Blades of Steel!”, “Faceoff”, “Fight”, “Get the pass”, crowd/goal/hit sounds. Mute toggle.

### Controls (landscape, touch)
- Left: virtual D-pad/joystick (movement).
- Right: `A` = shoot/check (contextual), `B` = pass/switch.
- Top corners: pause/menu, score.
- Fight mode: on-screen high/low punch + block buttons.
- Keyboard support also mapped (for desktop testing).

### Visual style
- Pixel-art-inspired, clean 16-bit-ish look (not ROM rip). Readable on phone. Rink, players, HUD, menus all original assets drawn in code/sprites generated for the project.
- Landscape orientation locked.

### Persistence
- `localStorage`: settings (sound, difficulty), tournament progress.

### GitHub Actions
- Workflow `android-apk.yml`: trigger on `push` and `workflow_dispatch`; Ubuntu runner; setup Node + Java 17 + Android SDK; `npm ci`; `npm run build` (prepare web); `npx cap sync android`; build debug APK with Gradle; upload `app-debug.apk` as artifact. README documents local build steps.

## Testing / verification
- Game logic modules (bracket generation, rules, scoring/fight state) have unit tests (Node built-in test runner).
- Manual smoke checklist: menu -> exhibition -> play -> score -> fight -> penalty shot -> shootout; tournament bracket progression; touch controls; APK installs/launches.
- CI runs tests and builds APK.

## Risks / notes
- This is a large game for one pass; implementation should be staged (playable slice first, then full feature set) but the plan must cover the full scope.
- WebView performance is usually fine for 2D canvas; keep render simple.
- NHL names are used for personal-use team identification; no logos/marks included.
- Android baseline is a builder call (sensible default: minSdk 24+, target current SDK) unless your phone needs something specific.

## Builder calls (settled)
- On-ice count is NES-faithful: 3 skaters + goalie per side (roster is 3F/2D/G). The doc’s earlier 5-skater wording was corrected.
- Player controls goalie on penalty shot/shootout defense; goalie is AI in regular play.
- Tournament: 32-team bracket (all 32 teams), 5 rounds, loss = eliminated, restart tournament; bracket saved between games, no mid-match resume.
- Penalties limited to fight-loser 2-minute power play (faithful scope); no extra penalty system.
- Default Android build baseline: minSdk 24, target/compile current stable SDK.

## Out of scope / left to builder decisions
- Exact pixel dimensions/sprite art details (as long as readable and faithful in feel).
- Minor rule tuning (period length, AI coefficients) with constants in one config.
- Sound exact waveform design.

