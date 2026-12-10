# Blades of Steel Remake (Android)

Personal standalone remake of NES *Blades of Steel* (Konami, 1988) for Android. New code and original/simple assets. No ROM, no emulator, no NHL logos.

## Features
- 1 player vs CPU (Junior / College / Pro)
- Exhibition + 32-team playoff tournament (5 rounds)
- 32 current NHL teams (2025/26) with embedded current player last names shown above players
- Fights, penalty shots, shootout, intermission mini-game, retro SFX cues
- Touch controls (landscape) + keyboard for desktop testing

## Project layout
- `game/` - HTML5 Canvas game (source)
- `android/` - Capacitor/Gradle Android project
- `.github/workflows/android-apk.yml` - builds debug APK
- `scripts/` - build/data scripts
- `tests/` - Node test runner tests

## Local build (APK)
Prereqs: Node.js 20+, JDK 17, Android SDK.

```bash
npm install
npm run build
npx cap add android   # first time
npx cap sync android
cd android
./gradlew assembleDebug
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## GitHub Actions
Push to GitHub and run the **Build Android APK** workflow (or push to trigger). Download the `blades-of-steel-remake-debug-apk` artifact.

## Controls
- Left: joystick / WASD or arrows
- A: shoot/check (Z / Space)
- B: pass/switch (X)
- Fight: high/low punch/block buttons shown on screen
