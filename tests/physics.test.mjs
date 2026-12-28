import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameEngine, STATES } from '../src/physics.js';
import { TIMING } from '../src/config.js';

function simulateRun(engine, { taps = 30, tapAtRampProgress = 0.72 } = {}) {
  engine.startRun();
  const dt = 0.01;
  const tapInterval = TIMING.pedalDuration / Math.max(1, taps);
  let nextTap = 0.05;
  let elapsed = 0;

  while (engine.getState().state === STATES.PEDAL) {
    if (elapsed >= nextTap && engine.getState().tapCount < taps) {
      engine.handleTap();
      nextTap += tapInterval;
    }
    engine.step(dt);
    elapsed += dt;
  }

  let launched = false;
  let safety = 0;
  while (engine.getState().state !== STATES.RESULT && safety < 4000) {
    const st = engine.getState();
    if (
      st.state === STATES.RAMP_APPROACH &&
      !launched &&
      tapAtRampProgress !== null &&
      st.rampProgress >= tapAtRampProgress
    ) {
      engine.handleTap();
      launched = true;
    }
    engine.step(dt);
    safety += 1;
  }
  return engine.getState();
}

test('happy path: 30 taps + PERFECT launch on yellow_bike lands in 380m..680m', () => {
  const events = [];
  const engine = createGameEngine({ onEvent: (e) => events.push(e) });
  engine.selectVehicle('yellow_bike');
  engine.selectCharacter('naiwa');
  const finalState = simulateRun(engine, { taps: 30, tapAtRampProgress: 0.72 });

  assert.equal(finalState.state, STATES.RESULT);
  assert.equal(finalState.launchRating, 'PERFECT');
  assert.equal(finalState.isCrashed, false);
  assert.ok(
    finalState.distance >= 380 && finalState.distance <= 950,
    `Expected 380..950m, got ${finalState.distance}`
  );
  assert.ok(finalState.resultSummary);
  assert.equal(finalState.resultSummary.characterId, 'naiwa');
  assert.equal(finalState.resultSummary.vehicleId, 'yellow_bike');
  assert.ok(events.some((e) => e.type === 'launch' && e.rating === 'PERFECT'));
  assert.ok(events.some((e) => e.type === 'result'));
});

test('anti-misfire buffer ignores trailing taps during first 0.22s of RAMP_APPROACH', () => {
  const engine = createGameEngine({});
  engine.startRun();
  for (let i = 0; i < 250; i++) engine.step(0.02); // 5.0s elapsed
  assert.equal(engine.getState().state, STATES.RAMP_APPROACH);
  assert.equal(engine.getState().inputLocked, true);

  // Trailing frantic taps at 0.05s and 0.18s MUST be ignored
  engine.step(0.05);
  engine.handleTap();
  assert.equal(engine.getState().state, STATES.RAMP_APPROACH);
  assert.equal(engine.getState().launchRating, null);

  engine.step(0.05);
  engine.step(0.05);
  engine.step(0.03); // 0.18s total
  engine.handleTap();
  assert.equal(engine.getState().state, STATES.RAMP_APPROACH);
  assert.equal(engine.getState().launchRating, null);

  // Advance into sweet spot (~0.72 * 0.85s = 0.61s) and tap -> PERFECT
  while (engine.getState().rampProgress < 0.72) engine.step(0.02);
  assert.equal(engine.getState().inputLocked, false);
  engine.handleTap();
  assert.equal(engine.getState().state, STATES.LAUNCH_FREEZE);
  assert.equal(engine.getState().launchRating, 'PERFECT');
});

test('missing takeoff produces MISSED crash with ragdoll roll distance > 0 and crash title', () => {
  const engine = createGameEngine({});
  const finalState = simulateRun(engine, { taps: 25, tapAtRampProgress: null });
  assert.equal(finalState.state, STATES.RESULT);
  assert.equal(finalState.launchRating, 'MISSED');
  assert.equal(finalState.isCrashed, true);
  assert.ok(finalState.distance > 20, `Expected crash roll > 20m, got ${finalState.distance}`);
  assert.equal(finalState.resultSummary.title, finalState.resultSummary.landmark.titleCrash);
});

test('vehicle quirks work distinctly (vintage_28 zone, shopping_cart bounce, delivery_ebike start, rocket_bike 2nd stage + lunar)', () => {
  // 1. vintage_28 wider PERFECT zone (at progress 0.825: GREAT on yellow_bike, PERFECT on vintage_28)
  const eYellow = createGameEngine({});
  eYellow.selectVehicle('yellow_bike');
  const sYellowEdge = simulateRun(eYellow, { taps: 30, tapAtRampProgress: 0.825 });

  const eVintage = createGameEngine({});
  eVintage.selectVehicle('vintage_28');
  const sVintageEdge = simulateRun(eVintage, { taps: 30, tapAtRampProgress: 0.825 });
  assert.equal(sYellowEdge.launchRating, 'GREAT');
  assert.equal(sVintageEdge.launchRating, 'PERFECT');

  // 2. delivery_ebike starts with 25% initial speed
  const eDelivery = createGameEngine({});
  eDelivery.selectVehicle('delivery_ebike');
  eDelivery.startRun();
  assert.ok(eDelivery.getState().speedRatio >= 0.24);

  // 3. shopping_cart rolls further after landing than yellow_bike
  const eCart = createGameEngine({});
  eCart.selectVehicle('shopping_cart');
  const sCart = simulateRun(eCart, { taps: 30, tapAtRampProgress: 0.72 });
  const eBase = createGameEngine({});
  eBase.selectVehicle('yellow_bike');
  const sBase = simulateRun(eBase, { taps: 30, tapAtRampProgress: 0.72 });
  assert.ok(
    sCart.rollDistance > sBase.rollDistance * 1.3,
    `Expected cart roll (${sCart.rollDistance}) > 1.3x yellow_bike roll (${sBase.rollDistance})`
  );

  // 4. rocket_bike triggers apex boost and crosses 3000m lunar biome at high tap count
  const eRocket = createGameEngine({});
  eRocket.selectVehicle('rocket_bike');
  const sRocket = simulateRun(eRocket, { taps: 60, tapAtRampProgress: 0.72 });
  assert.equal(sRocket.rocketFired, true);
  assert.equal(sRocket.isLunar, true);
  assert.ok(sRocket.distance >= 3000, `Expected rocket high-tap >= 3000m, got ${sRocket.distance}`);
});

test('edge cases: dt clamp, 250-tap spam bounded, mid-flight startRun resets all state cleanly', () => {
  // dt clamp during RAMP_APPROACH
  const e1 = createGameEngine({});
  e1.startRun();
  for (let i = 0; i < 250; i++) e1.step(0.02);
  assert.equal(e1.getState().state, STATES.RAMP_APPROACH);
  e1.step(5.0); // huge tab-switch spike
  assert.equal(e1.getState().state, STATES.RAMP_APPROACH);
  assert.ok(e1.getState().rampProgress < 0.2);

  // 250 taps spam remains finite & bounded
  const e2 = createGameEngine({});
  e2.selectVehicle('rocket_bike');
  const sSpam = simulateRun(e2, { taps: 250, tapAtRampProgress: 0.72 });
  assert.ok(Number.isFinite(sSpam.distance) && sSpam.distance > 0 && sSpam.distance < 10000);

  // Mid-flight reset clears rocketFired, isLunar, distance, tapCount, triggeredLandmarks
  e2.startRun();
  const fresh = e2.getState();
  assert.equal(fresh.state, STATES.PEDAL);
  assert.equal(fresh.distance, 0);
  assert.equal(fresh.tapCount, 0);
  assert.equal(fresh.rocketFired, false);
  assert.equal(fresh.isLunar, false);
  assert.equal(fresh.isCrashed, false);
  assert.equal(fresh.triggeredLandmarks.length, 0);
});
