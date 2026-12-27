# 《飞跃大气层》 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build 《飞跃大气层》, a zero-dependency single-file HTML5 comic-style 9:16 vertical ramp-jump bicycle game with 5 quirky unlockable vehicles, 9 live vector landmarks, procedural Web Audio SFX, and a WebView-safe shareable Guinness poster card ready for Douyin Xiaozhan (`抖音小站`).

**Architecture:** Author clean ES modules under `src/` so core physics, vehicle quirks, unlock persistence, and bundling can be unit-tested directly with Node 22's built-in `node --test` (zero npm dependencies). A lightweight Node bundler (`scripts/build.mjs`) inlines CSS and JS modules into one self-contained `dist/index.html` and packages `dist/feiyue-daqiceng-douyin.zip` for Douyin Xiaozhan upload, verified end-to-end in a real headless/live browser.

**Tech Stack:** Vanilla ES2022 JavaScript, HTML5 Canvas 2D (high-DPI vector comic rendering), Web Audio API (procedural SFX), Node.js 22 (`node --test` + zero-dependency bundler).

**Spec:** [2026-12-27-feipo-bike-design.md](file:///home/antigravity/feipo-bike/docs/superpowers/specs/2026-12-27-feipo-bike-design.md)

## Global Constraints

- Game title: **《飞跃大气层》**; all player-facing copy in idiomatic Simplified Chinese.
- Visual style: **沙雕热血漫画风** — bold `#1A1A2E` 3–4px comic outlines, vibrant cel-shaded fills, speed lines, expressive chunky comic rider. **Strictly NO pixel art / pixel characters.**
- Logical portrait viewport: `450 × 800` (9:16), crisp vector rendering with `devicePixelRatio` capped at `2`.
- Douyin Xiaozhan safe zones: keep interactive buttons & core HUD inside top `>= 72px + env(safe-area-inset-top)`, right `>= 76px`, bottom `>= 148px + env(safe-area-inset-bottom)`. `TITLE` screen uses **single-tap entry only** (no rapid-tap/drag/long-press on initial feed screen).
- Zero external runtime dependencies: no external CDN scripts, fonts, images, or audio URLs anywhere in `dist/index.html`; ZIP package strictly `< 50MB` (target `< 200KB`).
- Touch safety: `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`, instant `pointerdown` response during gameplay.
- Result poster export: `720 × 1280` offscreen Canvas PNG rendered into a long-pressable `<img>` preview modal (for Douyin/WeChat WebViews) plus direct PNG download button.

## Review Focus

- **Trailing taps across `PEDAL` → `RAMP_APPROACH`:** Rapid taps arriving during the `0.22s` post-pedal lock buffer must be ignored so muscle-memory tapping never misfires an `EARLY` takeoff crash (pinned in Task 2).
- **Corrupted or blocked `localStorage`:** Corrupted JSON must fall back to defaults without throwing and must NOT overwrite the existing storage key on failed read; throwing `setItem` must degrade cleanly to in-memory state (pinned in Task 1).
- **Tab switch / `dt` spike & stuck audio:** Large `dt` deltas (e.g., `5.0s` after backgrounding) must clamp to `<= 0.05s` so the bike never teleports past the ramp, and hiding the page or restarting must stop all continuous audio nodes (pinned in Task 2 & Task 3).
- **Extreme tap spam (200+ taps in 5s):** Diminishing tap curve must remain finite, monotonic, and bounded with valid landmark/title/percentile outputs (pinned in Task 2).
- **Mid-flight restart / vehicle swap state bleed:** Starting a new run must reset tap count, ragdoll pieces, triggered landmarks, rocket second-stage flag, lunar surface flag, and freeze timers with zero carryover (pinned in Task 2).

---

## File Structure

- `src/config.js` — Immutable game constants: 5 vehicles with unlock criteria and quirks, 9 landmarks with thresholds and comic titles (normal + crash variants), timing windows, safe-area specs.
- `src/storage.js` — Safe `localStorage` wrapper, unlock evaluation (`distance >= req || plays >= req`), newly-unlocked diffing, and next-unlock progress calculation.
- `src/physics.js` — Pure deterministic `GameEngine` state machine (`TITLE` → `PEDAL` → `RAMP_APPROACH` → `LAUNCH_FREEZE` → `FLIGHT` → `BOUNCE_ROLL` → `RESULT`), tap velocity curve, `0.22s` lock buffer, takeoff rating, vehicle quirks (二八大杠 wider zone, 购物车 bouncy restitution, 电驴 start boost, 火箭单车 apex 2nd-stage jet), ragdoll crash physics, lunar surface switch at `>= 3000m`, and result summary builder.
- `src/audio.js` — Procedural Web Audio SFX synthesizer with lazy gesture unlock, mute toggle, continuous wind/engine lifecycle cleanup on `visibilitychange` and reset.
- `src/renderer.js` — High-DPI Canvas 2D comic renderer: sky/atmosphere/moon gradients, shared `drawLandmark(ctx, landmarkId, x, y, scale)` (all 9 landmarks), `drawVehicleAndRider(ctx, vehicleId, state)` (all 5 vehicles + expressive rider + ragdoll mode), ramp + glowing takeoff zone + timing gauge, speed lines, particles, comic onomatopoeia popups, and 9:16 portrait camera with compressed horizon ground strip.
- `src/poster.js` — Offscreen `720 × 1280` Guinness certificate comic poster generator reusing `drawLandmark` and `drawVehicleAndRider`, returning a PNG Data URL.
- `src/styles.css` — 9:16 responsive frame, Douyin safe-area inset layout, comic button/card/garage/poster-modal styling, touch-lock rules.
- `src/template.html` — Semantic HTML shell (`<canvas>`, safe-area HUD, single-tap Title overlay, Garage drawer, Result card overlay, Poster preview modal).
- `src/app.js` — Main browser loop, `pointerdown` input routing, DOM state bindings, `visibilitychange` hook, garage/poster modal interactions.
- `scripts/build.mjs` — Zero-dependency bundler that stitches `src/` into `dist/index.html` and creates `dist/feiyue-daqiceng-douyin.zip`.
- `tests/storage.test.mjs`, `tests/physics.test.mjs`, `tests/build.test.mjs` — Node built-in `node --test` suites verifying persistence, physics/quirks/edge cases, and single-file zero-external-URL bundle integrity.

---

### Task 1: Project Scaffold, Game Config & Safe Persistence (`config.js` + `storage.js`)

**Files:**
- Create: `/home/antigravity/feipo-bike/package.json` (minimal `{"type":"module","scripts":{"test":"node --test tests/*.test.mjs","build":"node scripts/build.mjs"}}`, zero dependencies)
- Create: `/home/antigravity/feipo-bike/src/config.js`
- Create: `/home/antigravity/feipo-bike/src/storage.js`
- Test: `/home/antigravity/feipo-bike/tests/storage.test.mjs`

**Interfaces:**
- Consumes: none
- Produces (`src/config.js`):
  - `GAME_TITLE = '飞跃大气层'`
  - `LOGICAL_WIDTH = 450`, `LOGICAL_HEIGHT = 800`
  - `TIMING = { pedalDuration: 5.0, inputLockDuration: 0.22, rampApproachDuration: 0.85, launchFreezeDuration: 0.22, stopHoldDuration: 0.45, maxDt: 0.05 }`
  - `VEHICLES`: ordered array of 5 objects `{ id, name, badge, desc, quirkName, quirkDesc, unlock: { minDistance, minPlays }, stats: { startSpeedRatio, tapGainMult, maxSpeedMult, perfectZoneMult, airLiftMult, bounceRestitution, groundFrictionMult, hasRocketBoost } }` with ids `['yellow_bike', 'vintage_28', 'shopping_cart', 'delivery_ebike', 'rocket_bike']`
  - `LANDMARKS`: ordered array of 9 objects `{ id, distance, name, aerial, titleNormal, titleCrash }` covering `0, 100, 250, 500, 800, 1200, 1800, 2500, 3500`
  - `LUNAR_TRANSITION_DISTANCE = 3000`
  - `getVehicleById(id)`, `getLandmarkForDistance(distance, reachedAirborneDistance)`, `computePercentile(distance)`
- Produces (`src/storage.js`):
  - `STORAGE_KEY = 'feiyue_daqiceng_save_v1'`
  - `createStorage(backend)` returning `{ load(), recordRun({ distance, vehicleId }), selectVehicle(vehicleId), setMuted(muted), getNextUnlockInfo(save) }`
  - `evaluateUnlockedVehicles(bestDistance, totalPlays)` → string[] of unlocked vehicle ids

- [ ] **Step 1: Initialize git repo and minimal `package.json`**

Run: `mkdir -p /home/antigravity/feipo-bike/src /home/antigravity/feipo-bike/tests /home/antigravity/feipo-bike/scripts /home/antigravity/feipo-bike/dist && git init /home/antigravity/feipo-bike`

Create `/home/antigravity/feipo-bike/package.json` with `"type": "module"` and scripts `test` and `build` (no `dependencies` or `devDependencies`).

- [ ] **Step 2: Write failing tests in `tests/storage.test.mjs`**

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, LANDMARKS, computePercentile } from '../src/config.js';
import { createStorage, evaluateUnlockedVehicles, STORAGE_KEY } from '../src/storage.js';

function makeMockBackend(initial = {}, opts = {}) {
  const map = new Map(Object.entries(initial));
  return {
    writes: 0,
    getItem(k) {
      if (opts.throwRead) throw new Error('read blocked');
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      this.writes += 1;
      if (opts.throwWrite) throw new Error('quota exceeded');
      map.set(k, String(v));
    },
    raw: map,
  };
}

test('config defines 5 vehicles and 9 landmarks in ascending order', () => {
  assert.equal(VEHICLES.length, 5);
  assert.equal(LANDMARKS.length, 9);
  assert.deepEqual(VEHICLES.map((v) => v.id), [
    'yellow_bike', 'vintage_28', 'shopping_cart', 'delivery_ebike', 'rocket_bike',
  ]);
  assert.deepEqual(LANDMARKS.map((l) => l.distance), [0, 100, 250, 500, 800, 1200, 1800, 2500, 3500]);
  assert.ok(computePercentile(0) >= 1 && computePercentile(3600) <= 99.9);
});

test('dual-channel unlock unlocks by plays OR distance', () => {
  assert.deepEqual(evaluateUnlockedVehicles(120, 1), ['yellow_bike']);
  assert.deepEqual(evaluateUnlockedVehicles(120, 2), ['yellow_bike', 'vintage_28']);
  assert.ok(evaluateUnlockedVehicles(450, 1).includes('shopping_cart'));
  assert.ok(evaluateUnlockedVehicles(100, 4).includes('shopping_cart'));
  assert.ok(evaluateUnlockedVehicles(900, 1).includes('delivery_ebike'));
  assert.ok(evaluateUnlockedVehicles(100, 7).includes('delivery_ebike'));
  assert.ok(evaluateUnlockedVehicles(1500, 1).includes('rocket_bike'));
  assert.ok(evaluateUnlockedVehicles(100, 11).includes('rocket_bike'));
});

test('corrupted storage JSON falls back without throwing and does not overwrite on read', () => {
  const backend = makeMockBackend({ [STORAGE_KEY]: '{broken-json' });
  const store = createStorage(backend);
  const save = store.load();
  assert.equal(save.totalPlays, 0);
  assert.equal(save.selectedVehicleId, 'yellow_bike');
  assert.equal(backend.writes, 0);
  assert.equal(backend.raw.get(STORAGE_KEY), '{broken-json');
});

test('throwing setItem degrades gracefully to in-memory state', () => {
  const backend = makeMockBackend({}, { throwWrite: true });
  const store = createStorage(backend);
  const res = store.recordRun({ distance: 520, vehicleId: 'yellow_bike' });
  assert.equal(res.isNewRecord, true);
  assert.ok(res.newlyUnlocked.includes('shopping_cart'));
  assert.equal(store.load().bestDistance, 520);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test` in `/home/antigravity/feipo-bike`
Expected: FAIL with module not found for `../src/config.js`.

- [ ] **Step 4: Implement `src/config.js` and `src/storage.js`**

Implement all constants, 5 vehicles with exact spec unlock rules and stat multipliers, 9 landmarks with exact thresholds and comic titles, percentile curve, and `createStorage` with read-only corruption fallback and in-memory write fallback.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test` in `/home/antigravity/feipo-bike`
Expected: PASS (4/4 tests passing).

- [ ] **Step 6: Commit**

```bash
git add package.json src/config.js src/storage.js tests/storage.test.mjs docs/
git commit -m "feat: add game config, vehicle roster, landmarks, and safe storage"
```

---

### Task 2: Deterministic Core Physics & State Machine (`src/physics.js`)

**Files:**
- Create: `/home/antigravity/feipo-bike/src/physics.js`
- Test: `/home/antigravity/feipo-bike/tests/physics.test.mjs`

**Interfaces:**
- Consumes: `TIMING`, `VEHICLES`, `LANDMARKS`, `LUNAR_TRANSITION_DISTANCE`, `getVehicleById`, `getLandmarkForDistance`, `computePercentile` from `src/config.js`
- Produces (`src/physics.js`):
  - `STATES = { TITLE: 'TITLE', PEDAL: 'PEDAL', RAMP_APPROACH: 'RAMP_APPROACH', LAUNCH_FREEZE: 'LAUNCH_FREEZE', FLIGHT: 'FLIGHT', BOUNCE_ROLL: 'BOUNCE_ROLL', RESULT: 'RESULT' }`
  - `createGameEngine({ onEvent })` returning controller with:
    - `getState()` → snapshot of current state, timers, speed, tapCount, rampProgress (`0..1`), inputLocked, launchRating (`'PERFECT' | 'GREAT' | 'EARLY' | 'LATE' | 'MISSED' | null`), distance, altitude, visualAltitude, vx, vy, isLunar, rocketFired, isCrashed, riderRagdoll, triggeredLandmarks, resultSummary
    - `selectVehicle(vehicleId)`
    - `startRun()` (resets all per-run state cleanly and enters `PEDAL`)
    - `handleTap()` (during `PEDAL`: adds velocity via diminishing curve + emits `'tap'`; during `RAMP_APPROACH`: ignored if `inputLocked`, otherwise locks takeoff rating and enters `LAUNCH_FREEZE` + emits `'launch'`)
    - `step(rawDt)` (clamps `dt = Math.min(Math.max(rawDt, 0), TIMING.maxDt)`, advances state machine, physics, rocket 2nd-stage apex boost, landmark triggers, lunar surface transition at `>= 3000m`, ground bounce/roll, and final `RESULT` summary emission)
    - `resetToTitle()`

- [ ] **Step 1: Write failing tests in `tests/physics.test.mjs`**

Write tests asserting:
1. Full happy path (`TITLE` → `startRun()` → 30 taps over 5s → wait `0.50s` into `RAMP_APPROACH` sweet spot → `handleTap()` → `PERFECT` → runs to `RESULT`) lands in `380m..650m` on `yellow_bike` with valid `resultSummary`.
2. **Anti-misfire buffer**: Tapping immediately `0.05s` and `0.18s` after `PEDAL` ends is ignored (`state === 'RAMP_APPROACH'`, `launchRating === null`); tapping at `0.50s` triggers `PERFECT`.
3. **Crash & ragdoll**: Missing takeoff (letting `RAMP_APPROACH` finish untouched) produces `launchRating === 'MISSED'`, `isCrashed === true`, finite roll distance `> 0`, and crash title variant.
4. **Vehicle quirks**:
   - `vintage_28` widens the PERFECT window by `+25%` relative to `yellow_bike`.
   - `shopping_cart` travels further during `BOUNCE_ROLL` than `yellow_bike` given identical launch velocity.
   - `delivery_ebike` starts `PEDAL` with positive initial speed (`startSpeedRatio = 0.25`).
   - `rocket_bike` triggers `rocketFired === true` at apex and significantly out-distances `yellow_bike` with identical taps (able to cross `3000m` lunar biome with high taps + PERFECT).
5. **Review Focus edge cases**:
   - `step(5.0)` during `RAMP_APPROACH` clamps `dt <= 0.05` so the player does not teleport past the ramp.
   - 250 taps in 5s produces finite bounded velocity and distance (no `NaN`/`Infinity`).
   - Calling `startRun()` mid-flight resets `distance`, `tapCount`, `rocketFired`, `isLunar`, `isCrashed`, and `triggeredLandmarks`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test` in `/home/antigravity/feipo-bike`
Expected: FAIL with module not found for `../src/physics.js`.

- [ ] **Step 3: Implement `src/physics.js`**

Implement `createGameEngine` with clean deterministic kinematics, diminishing tap gain (`gain = baseGain / (1 + speedRatio * 0.85)`), `0.22s` lock buffer on entering `RAMP_APPROACH`, takeoff sweet-spot centered around `rampProgress = 0.72` scaled by `vehicle.stats.perfectZoneMult`, hitstop freeze (`0.22s`), apex rocket boost when `vy` crosses `<= 0`, aerial vs ground landmark triggering (aerial landmarks only trigger while `altitude > 18`), lunar biome transition at `distance >= 3000` (lower bounce gravity + lunar bounce feel), and clean full state reset on `startRun()`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test` in `/home/antigravity/feipo-bike`
Expected: PASS (all storage + physics tests green).

- [ ] **Step 5: Commit**

```bash
git add src/physics.js tests/physics.test.mjs
git commit -m "feat: implement ramp-jump physics, anti-misfire launch, and vehicle quirks"
```

---

### Task 3: Procedural Web Audio SFX Engine (`src/audio.js`)

**Files:**
- Create: `/home/antigravity/feipo-bike/src/audio.js`

**Interfaces:**
- Consumes: browser `AudioContext` / `webkitAudioContext` (safely guarded if unavailable)
- Produces (`src/audio.js`):
  - `createAudioEngine(initialMuted)` returning `{ unlock(), setMuted(flag), isMuted(), playTap(speedRatio, vehicleId), playCountdownTick(urgent), playSlowMoEnter(), playLaunch(rating), playRocketBoost(), playBounce(intensity), playLandmark(isSpace), playUnlock(), updateWind(speedRatio, active), stopContinuous() }`

- [ ] **Step 1: Implement `src/audio.js`**

Synthesize punchy comic SFX purely with Web Audio oscillators & filtered noise buffers:
- Rising-pitch chain click / pedal punch on tap (plus classic bicycle bell overtone for `yellow_bike` and electric whine for `delivery_ebike`).
- Sharp countdown tick in final 1.5s of pedaling.
- Dramatic pitch-drop whoosh entering `RAMP_APPROACH`.
- `PERFECT` sonic boom chord + brassy hit; `GREAT` crisp chime; `EARLY/LATE/MISSED` comedic descending slide-whistle + metallic clatter.
- Rocket roar filtered noise burst on apex boost.
- Continuous wind gain node modulated during `FLIGHT` and unconditionally silenced by `stopContinuous()` (called on `RESULT`, `startRun()`, `resetToTitle()`, mute toggle, and `visibilitychange` hidden).

- [ ] **Step 2: Syntax-check `src/audio.js` with Node**

Run: `node --check /home/antigravity/feipo-bike/src/audio.js`
Expected: Exit code 0, no errors.

- [ ] **Step 3: Commit**

```bash
git add src/audio.js
git commit -m "feat: add procedural Web Audio comic SFX engine"
```

---

### Task 4: High-DPI Comic Vector Renderer & Poster Generator (`src/renderer.js` + `src/poster.js`)

**Files:**
- Create: `/home/antigravity/feipo-bike/src/renderer.js`
- Create: `/home/antigravity/feipo-bike/src/poster.js`

**Interfaces:**
- Consumes: `LOGICAL_WIDTH`, `LOGICAL_HEIGHT`, `VEHICLES`, `LANDMARKS`, `LUNAR_TRANSITION_DISTANCE`, `getVehicleById` from `src/config.js`; `STATES` from `src/physics.js`
- Produces (`src/renderer.js`):
  - `drawSkyAndBackdrop(ctx, w, h, visualAltitude, isLunar, scrollX, time)`
  - `drawLandmark(ctx, landmarkId, x, y, scale)` — crisp bold-outline vector comic illustrations for ALL 9 landmarks (`grass`, `goose`, `guard_booth`, `etc_gate`, `sea_bridge`, `skyscraper`, `airliner`, `iss`, `moon_crater`)
  - `drawVehicleAndRider(ctx, vehicleId, pose)` — bold-outline comic illustrations for ALL 5 vehicles + expressive cartoon rider (spinning blur legs, sweat drops, shocked eyes, ragdoll separation pose, rocket flames, milk tea in basket, bunny-ear delivery helmet, crouched shopping cart rider)
  - `createRenderer(canvas)` returning `{ resize(), render(engineState, uiState, dt), spawnTapFx(x, y, text), spawnBurstFx(x, y, color, count), triggerLandmarkBanner(landmark), clearFx() }`
- Produces (`src/poster.js`):
  - `generateResultPosterDataUrl(summary)` → `720 × 1280` PNG Data URL drawing the full-bleed comic "抖音飞坡吉尼斯认证" poster (reusing `drawSkyAndBackdrop`, `drawLandmark`, `drawVehicleAndRider`, huge meter typography, comic title plaque, vehicle badge, launch rating, tap count, percentile, and《飞跃大气层》stamp).

- [ ] **Step 1: Implement `src/renderer.js`**

Follow every visual rule from the spec:
- Bold `#1A1A2E` 3–4px comic ink outlines, cel-shaded vibrant fills, comic halftone/speed-line accents, strictly zero pixel art.
- Implement all 9 vector landmarks inside `drawLandmark` and all 5 vehicles + expressive rider states inside `drawVehicleAndRider`.
- Implement 9:16 portrait camera: close-up shaking ramp sprint during `PEDAL`, dramatic zoomed-in glowing ramp lip + arc/bar timing gauge during `RAMP_APPROACH`, hitstop starburst during `LAUNCH_FREEZE`, and smooth compressed-horizon portrait tracking during `FLIGHT` & `BOUNCE_ROLL` so ground landmarks remain large and legible while the sky climbs from sunny cyan → sunset orange → stratosphere violet → starry space (and ground switches to cratered Moon surface at `>= 3000m`).

- [ ] **Step 2: Implement `src/poster.js`**

Render the `720 × 1280` offscreen canvas comic Guinness certificate poster cleanly with zero UI button clutter, returning `canvas.toDataURL('image/png')`.

- [ ] **Step 3: Syntax-check both files**

Run: `node --check /home/antigravity/feipo-bike/src/renderer.js && node --check /home/antigravity/feipo-bike/src/poster.js`
Expected: Exit code 0, no errors.

- [ ] **Step 4: Commit**

```bash
git add src/renderer.js src/poster.js
git commit -m "feat: add comic vector canvas renderer, 9 landmarks, 5 vehicles, and poster generator"
```

---

### Task 5: 9:16 Safe-Area UI Shell, Main Loop & Single-File Bundler (`styles.css`, `template.html`, `app.js`, `scripts/build.mjs`)

**Files:**
- Create: `/home/antigravity/feipo-bike/src/styles.css`
- Create: `/home/antigravity/feipo-bike/src/template.html`
- Create: `/home/antigravity/feipo-bike/src/app.js`
- Create: `/home/antigravity/feipo-bike/scripts/build.mjs`
- Test: `/home/antigravity/feipo-bike/tests/build.test.mjs`

**Interfaces:**
- Consumes: all modules from Tasks 1–4
- Produces:
  - `/home/antigravity/feipo-bike/dist/index.html` — single zero-dependency self-contained HTML5 game
  - `/home/antigravity/feipo-bike/dist/feiyue-daqiceng-douyin.zip` — Douyin Xiaozhan uploadable ZIP (`< 50MB`, containing `index.html`)

- [ ] **Step 1: Write failing build verification test in `tests/build.test.mjs`**

Assert that after running `scripts/build.mjs`:
1. `dist/index.html` exists and is `< 250KB`.
2. `dist/index.html` contains `飞跃大气层`, zero `http://` or `https://` external resource links (`<script src=`, `<link href=`, `<img src="http`), and zero ES `import `/`export ` syntax errors (extract inline `<script>` and validate with `new Function(scriptBody)`).
3. `dist/feiyue-daqiceng-douyin.zip` exists, is `< 50MB`, and starts with valid ZIP magic bytes `PK\x03\x04`.

- [ ] **Step 2: Run build test to verify it fails**

Run: `node --test tests/build.test.mjs` in `/home/antigravity/feipo-bike`
Expected: FAIL (no `scripts/build.mjs` / `dist/index.html`).

- [ ] **Step 3: Implement `src/styles.css`, `src/template.html`, `src/app.js`, and `scripts/build.mjs`**

Key UX details to enforce verbatim from the spec:
- CSS safe-area container respecting Douyin Xiaozhan overlays (`padding-top: max(72px, env(safe-area-inset-top))`, `padding-right: 76px` on title/hud/result overlays, `padding-bottom: max(148px, env(safe-area-inset-bottom))`), desktop centered 9:16 phone frame.
- `TITLE` screen: animated live comic bike idling on the ramp behind a punchy comic logo **《飞跃大气层》**, single-tap primary CTA button **「点一下，冲坡狂蹬！」** (compatible with Douyin feed single-tap rule), best-record badge, and compact **「车库换车」** button.
- `PEDAL` / `RAMP_APPROACH` HUD: big comic countdown + speedometer bar + tap counter; clear **「准备起跳」→「起跳！」** visual prompt synced to the ramp lip; multi-touch `pointerdown` listener preventing default zoom/scroll.
- `RESULT` overlay: Guinness comic card inside safe zone with live snapshot mini-canvas, huge distance +「新纪录！」stamp, comic title, vehicle & launch badges, percentile, next-vehicle progress bar / new-vehicle celebration banner with「立刻试驾」, and 3 buttons: **再来一把** (primary), **换车**, **保存战绩图**.
- Poster preview modal: full-bleed `720×1280` `<img src="data:image/png;base64,...">` with「长按图片保存发抖音评论区」tip +「下载 PNG」button + close button.
- `visibilitychange` listener calling `audio.stopContinuous()`.
- `scripts/build.mjs`: deterministically strips `import`/`export` statements from `src/{config,storage,physics,audio,renderer,poster,app}.js` in dependency order, wraps in an IIFE inside `src/template.html` with inlined `src/styles.css`, writes `dist/index.html`, and builds `dist/feiyue-daqiceng-douyin.zip` via standard ZIP creation (using `zip` CLI or Node zlib fallback).

- [ ] **Step 4: Build and run all unit & bundle tests**

Run: `npm run build && npm test` in `/home/antigravity/feipo-bike`
Expected: Build succeeds, `dist/index.html` and `dist/feiyue-daqiceng-douyin.zip` created, ALL tests pass.

- [ ] **Step 5: Live browser end-to-end visual & interaction verification**

Verify `dist/index.html` in a real headless/live browser (`9:16` mobile viewport `390×844`):
- Check zero console errors and zero network requests to external hosts.
- Verify single-tap start → rapid tapping during 5s → anti-misfire + takeoff tap → flight animation → `RESULT` card displays non-zero distance, comic title, percentile.
- Verify Garage drawer opens, switches vehicles, and persists across reload.
- Verify「保存战绩图」opens the poster modal with a valid non-empty PNG `<img>` (`naturalWidth === 720`, `naturalHeight === 1280`).
- Inspect live screenshots to confirm crisp comic vector aesthetics (zero pixel art, zero overlapping text, safe-area clearance).

- [ ] **Step 6: Export interactive preview artifact & commit**

Copy `dist/index.html` to the conversation artifact directory as a standalone user-facing `.html` preview artifact so the user can play《飞跃大气层》immediately, and commit final source + build verification.

```bash
git add src/ scripts/ tests/ dist/
git commit -m "feat: complete 《飞跃大气层》 single-file build and Douyin Xiaozhan ZIP package"
```
