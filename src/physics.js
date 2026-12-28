import {
  TIMING,
  LANDMARKS,
  LUNAR_TRANSITION_DISTANCE,
  getVehicleById,
  getCharacterById,
  getLandmarkForDistance,
  computePercentile,
} from './config.js';

export const STATES = {
  TITLE: 'TITLE',
  PEDAL: 'PEDAL',
  RAMP_APPROACH: 'RAMP_APPROACH',
  LAUNCH_FREEZE: 'LAUNCH_FREEZE',
  FLIGHT: 'FLIGHT',
  BOUNCE_ROLL: 'BOUNCE_ROLL',
  RESULT: 'RESULT',
};

const BASE_MAX_SPEED = 100;
const SWEET_CENTER = 0.72;
const BASE_PERFECT_HALF = 0.10;
const BASE_GREAT_HALF = 0.21;
const EARTH_GRAVITY = 48;
const LUNAR_GRAVITY = 22;

export function createGameEngine({ onEvent } = {}) {
  const emit = typeof onEvent === 'function' ? onEvent : () => {};

  let state = STATES.TITLE;
  let vehicleId = 'yellow_bike';
  let characterId = 'naiwa';

  let pedalTimeLeft = TIMING.pedalDuration;
  let tapCount = 0;
  let speed = 0;
  let rampTimer = 0;
  let freezeTimer = 0;
  let stopTimer = 0;

  let launchRating = null;
  let isCrashed = false;
  let distance = 0;
  let landingDistance = 0;
  let rollDistance = 0;
  let maxAirborneDistance = 0;
  let altitude = 0;
  let maxAltitude = 0;
  let visualAltitude = 0;
  let vx = 0;
  let vy = 0;
  let pitch = -0.42;
  let spinRate = 0;
  let bounceCount = 0;
  let isLunar = false;
  let rocketFired = false;
  let rocketFxTimer = 0;
  let riderRagdoll = null;
  let triggeredLandmarks = [];
  let triggeredSet = new Set();
  let lastCountdownSecond = 5;
  let resultSummary = null;
  let wheelAngle = 0;
  let runTime = 0;
  let airBoosts = 3;
  let skyEvents = [];
  let nextSkyDist = 140;

  function buildSkyEvents() {
    const list = [];
    let d = 160;
    const kinds = ['boba', 'goose', 'boba', 'ufo', 'goose', 'boba'];
    for (let i = 0; i < 24; i++) {
      const kind = i < 2 ? kinds[i] : kinds[(i + Math.floor(Math.random() * 2)) % kinds.length];
      // Deterministic-feeling heights along typical flight arcs
      const alt = kind === 'ufo' ? 95 + (i % 3) * 32 : kind === 'goose' ? 28 + (i % 4) * 26 : 42 + (i % 3) * 28;
      list.push({
        id: `sky_${i}`,
        kind,
        distance: d,
        altitude: alt,
        collected: false,
      });
      d += 155 + (i % 3) * 45;
    }
    return list;
  }

  function getVehicle() {
    return getVehicleById(vehicleId);
  }

  function getCharacter() {
    return getCharacterById(characterId);
  }

  function resetPerRunState() {
    const v = getVehicle();
    pedalTimeLeft = TIMING.pedalDuration;
    tapCount = 0;
    speed = BASE_MAX_SPEED * v.stats.maxSpeedMult * v.stats.startSpeedRatio;
    rampTimer = 0;
    freezeTimer = 0;
    stopTimer = 0;
    launchRating = null;
    isCrashed = false;
    distance = 0;
    landingDistance = 0;
    rollDistance = 0;
    maxAirborneDistance = 0;
    altitude = 0;
    maxAltitude = 0;
    visualAltitude = 0;
    vx = 0;
    vy = 0;
    pitch = -0.42;
    spinRate = 0;
    bounceCount = 0;
    isLunar = false;
    rocketFired = false;
    rocketFxTimer = 0;
    riderRagdoll = null;
    triggeredLandmarks = [];
    triggeredSet = new Set();
    lastCountdownSecond = Math.ceil(TIMING.pedalDuration);
    resultSummary = null;
    runTime = 0;
    airBoosts = 3;
    skyEvents = buildSkyEvents();
    nextSkyDist = 160;
  }

  function selectVehicle(id) {
    vehicleId = getVehicleById(id).id;
    if (state === STATES.TITLE) {
      resetPerRunState();
    }
  }

  function selectCharacter(id) {
    characterId = getCharacterById(id).id;
  }

  function startRun() {
    resetPerRunState();
    state = STATES.PEDAL;
    emit({ type: 'start', vehicleId, characterId });
  }

  function resetToTitle() {
    resetPerRunState();
    state = STATES.TITLE;
    emit({ type: 'title' });
  }

  function lockLaunch(rating) {
    const v = getVehicle();
    launchRating = rating;
    let angleDeg = 45;
    let mult = 1.45;
    isCrashed = false;

    if (rating === 'PERFECT') {
      angleDeg = 45;
      mult = 1.45;
    } else if (rating === 'GREAT') {
      angleDeg = 40;
      mult = 1.15;
    } else if (rating === 'EARLY') {
      angleDeg = 68;
      mult = 0.72;
      isCrashed = true;
    } else {
      // LATE or MISSED
      angleDeg = 16;
      mult = 0.72;
      isCrashed = true;
    }

    const baseVel = (speed * 0.84 + 10) * mult * v.stats.airLiftMult;
    const rad = (angleDeg * Math.PI) / 180;
    vx = Math.cos(rad) * baseVel;
    vy = Math.sin(rad) * baseVel;
    altitude = 8;
    maxAltitude = altitude;
    pitch = -rad;
    spinRate = isCrashed ? 7.5 : 0;

    if (isCrashed) {
      riderRagdoll = {
        dx: -14,
        dy: -18,
        dvx: -8,
        dvy: 24,
        angle: 0,
        spin: -11.5,
      };
    }

    freezeTimer = TIMING.launchFreezeDuration;
    state = STATES.LAUNCH_FREEZE;
    emit({ type: 'launch', rating, isCrashed, vx, vy });
  }

  function handleTap() {
    if (state === STATES.PEDAL) {
      const v = getVehicle();
      const maxCap = BASE_MAX_SPEED * v.stats.maxSpeedMult * 1.25;
      const ratio = speed / (BASE_MAX_SPEED * v.stats.maxSpeedMult);
      const gain = (6.8 * v.stats.tapGainMult) / (1 + ratio * 0.72);
      speed = Math.min(maxCap, speed + gain);
      tapCount += 1;
      emit({
        type: 'tap',
        tapCount,
        speedRatio: Math.min(1, speed / (BASE_MAX_SPEED * v.stats.maxSpeedMult)),
        vehicleId,
        characterId,
      });
      return true;
    }

    if (state === STATES.RAMP_APPROACH) {
      if (rampTimer < TIMING.inputLockDuration - 1e-6) {
        return false;
      }
      const v = getVehicle();
      const progress = Math.min(1, rampTimer / TIMING.rampApproachDuration);
      const diff = progress - SWEET_CENTER;
      const perfectHalf = BASE_PERFECT_HALF * v.stats.perfectZoneMult;
      const greatHalf = BASE_GREAT_HALF * v.stats.perfectZoneMult;

      let rating;
      if (Math.abs(diff) <= perfectHalf) {
        rating = 'PERFECT';
      } else if (Math.abs(diff) <= greatHalf) {
        rating = 'GREAT';
      } else if (diff < 0) {
        rating = 'EARLY';
      } else {
        rating = 'LATE';
      }
      lockLaunch(rating);
      return true;
    }

    if (state === STATES.FLIGHT) {
      if (airBoosts <= 0) return false;
      airBoosts -= 1;
      vy = Math.max(vy + 46, 52);
      vx += 24;
      rocketFxTimer = Math.max(rocketFxTimer, 0.38);
      if (isCrashed) {
        isCrashed = false;
        spinRate = 0;
      }
      emit({
        type: 'air_boost',
        remaining: airBoosts,
        distance,
        altitude,
        characterId,
      });
      return true;
    }

    return false;
  }

  function checkLandmarks(isAirborne) {
    for (const lm of LANDMARKS) {
      if (lm.distance <= 0 || triggeredSet.has(lm.id)) continue;
      if (distance < lm.distance) continue;
      if (lm.aerial && !isAirborne) continue;
      triggeredSet.add(lm.id);
      triggeredLandmarks.push(lm);
      emit({ type: 'landmark', landmark: lm });
    }
  }

  function finalizeResult() {
    const finalDist = Number(Math.max(0, distance).toFixed(1));
    distance = finalDist;
    const landmark = getLandmarkForDistance(finalDist, maxAirborneDistance);
    const title = isCrashed ? landmark.titleCrash : landmark.titleNormal;
    const vehicle = getVehicle();
    const character = getCharacter();
    resultSummary = {
      distance: finalDist,
      maxAltitude: Number(maxAltitude.toFixed(1)),
      tapCount,
      launchRating,
      isCrashed,
      isLunar,
      rocketFired,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      characterId: character.id,
      characterName: character.name,
      landmark,
      title,
      percentile: computePercentile(finalDist),
    };
    state = STATES.RESULT;
    emit({ type: 'result', summary: resultSummary });
  }

  function step(rawDt) {
    const dt = Math.min(Math.max(Number(rawDt) || 0, 0), TIMING.maxDt);
    if (dt <= 0) return;

    const v = getVehicle();
    runTime += dt;

    if (rocketFxTimer > 0) {
      rocketFxTimer = Math.max(0, rocketFxTimer - dt);
    }

    if (state === STATES.TITLE) {
      wheelAngle += dt * 4.5;
      return;
    }

    if (state === STATES.PEDAL) {
      pedalTimeLeft = Math.max(0, pedalTimeLeft - dt);
      const minFloor = BASE_MAX_SPEED * v.stats.startSpeedRatio * 0.65;
      speed = Math.max(minFloor, speed - dt * 11.5);
      wheelAngle += dt * (6 + speed * 0.45);

      const ceilSec = Math.ceil(pedalTimeLeft - 1e-6);
      if (ceilSec < lastCountdownSecond && ceilSec > 0) {
        lastCountdownSecond = ceilSec;
        emit({ type: 'countdown', secondsLeft: ceilSec, urgent: ceilSec <= 2 });
      }

      if (pedalTimeLeft <= 1e-6) {
        pedalTimeLeft = 0;
        rampTimer = 0;
        state = STATES.RAMP_APPROACH;
        emit({ type: 'ramp_approach' });
      }
      return;
    }

    if (state === STATES.RAMP_APPROACH) {
      rampTimer += dt;
      wheelAngle += dt * (4 + speed * 0.16);
      if (rampTimer >= TIMING.rampApproachDuration - 1e-6) {
        lockLaunch('MISSED');
      }
      return;
    }

    if (state === STATES.LAUNCH_FREEZE) {
      freezeTimer -= dt;
      if (freezeTimer <= 1e-6) {
        state = STATES.FLIGHT;
        emit({ type: 'flight_start' });
      }
      return;
    }

    if (state === STATES.FLIGHT) {
      const prevVy = vy;
      const g = isLunar ? LUNAR_GRAVITY : EARTH_GRAVITY;

      distance += vx * dt;
      altitude += vy * dt;
      vy -= g * dt;
      vx = Math.max(8, vx * (1 - 0.015 * dt));

      if (distance > maxAirborneDistance) maxAirborneDistance = distance;
      if (altitude > maxAltitude) maxAltitude = altitude;

      // Rocket 2nd-stage auto-ignition at apex!
      if (v.stats.hasRocketBoost && !rocketFired && !isCrashed && prevVy >= 0 && vy < 0) {
        rocketFired = true;
        rocketFxTimer = 1.6;
        vx += 132;
        vy = 148;
        emit({ type: 'rocket_boost', distance, altitude });
      }

      if (!isLunar && distance >= LUNAR_TRANSITION_DISTANCE) {
        isLunar = true;
        emit({ type: 'lunar_enter' });
      }

      visualAltitude = Math.max(
        altitude * 3.8,
        isLunar ? 2400 : Math.min(2600, altitude * 3.8 + Math.max(0, distance - 900) * 0.55)
      );

      wheelAngle += dt * (10 + vx * 0.15);
      if (isCrashed) {
        pitch += spinRate * dt;
        if (riderRagdoll) {
          riderRagdoll.dx += riderRagdoll.dvx * dt;
          riderRagdoll.dy += riderRagdoll.dvy * dt;
          riderRagdoll.dvy -= g * 0.55 * dt;
          riderRagdoll.angle += riderRagdoll.spin * dt;
        }
      } else {
        pitch = Math.atan2(-vy, Math.max(20, vx));
      }

      checkLandmarks(altitude > 18);

      // Interactive sky encounters: Boba tea, Angry Goose, Lost UFO!
      for (const se of skyEvents) {
        if (se.collected) continue;
        const dd = Math.abs(distance - se.distance);
        const da = Math.abs(altitude - se.altitude);
        if (dd < 20 && da < 20) {
          se.collected = true;
          if (se.kind === 'boba') {
            vx += 18;
            vy = Math.max(vy + 22, 36);
            airBoosts = Math.min(5, airBoosts + 1);
            rocketFxTimer = Math.max(rocketFxTimer, 0.35);
          } else if (se.kind === 'goose') {
            vx += 8;
            vy = Math.max(vy + 32, 42);
            isCrashed = false;
            spinRate = 0;
          } else if (se.kind === 'ufo') {
            vx += 52;
            vy = Math.max(vy + 46, 58);
            rocketFxTimer = Math.max(rocketFxTimer, 0.85);
          }
          emit({ type: 'pickup', kind: se.kind, distance, altitude });
        }
      }

      if (altitude <= 0) {
        altitude = 0;
        landingDistance = distance;
        state = STATES.BOUNCE_ROLL;
        const impactVy = Math.abs(vy);
        vy = impactVy * v.stats.bounceRestitution * (isLunar ? 1.25 : 1.0);
        vx *= 0.72 + v.stats.bounceRestitution * 0.2;
        bounceCount = 1;
        emit({ type: 'bounce', intensity: Math.min(1, impactVy / 140), isLunar });
      }
      return;
    }

    if (state === STATES.BOUNCE_ROLL) {
      const g = isLunar ? LUNAR_GRAVITY : EARTH_GRAVITY;
      distance += vx * dt;
      rollDistance = Math.max(0, distance - landingDistance);

      if (!isLunar && distance >= LUNAR_TRANSITION_DISTANCE) {
        isLunar = true;
        emit({ type: 'lunar_enter' });
      }

      if (altitude > 0 || vy > 0) {
        altitude += vy * dt;
        vy -= g * dt;
        if (altitude <= 0) {
          altitude = 0;
          const impactVy = Math.abs(vy);
          if (impactVy > 18 && bounceCount < 5) {
            const damp = Math.pow(0.86, bounceCount);
            vy = impactVy * v.stats.bounceRestitution * damp * (isLunar ? 1.15 : 1.0);
            vx *= 0.78 + v.stats.bounceRestitution * 0.16;
            bounceCount += 1;
            emit({ type: 'bounce', intensity: Math.min(1, impactVy / 120), isLunar });
          } else {
            vy = 0;
          }
        }
      } else {
        const friction = 52 * v.stats.groundFrictionMult * (isLunar ? 0.72 : 1.0);
        vx = Math.max(0, vx - friction * dt);
      }

      const targetVisAlt = isLunar ? 2400 : altitude * 3.8;
      visualAltitude += (targetVisAlt - visualAltitude) * Math.min(1, dt * 3.5);
      wheelAngle += dt * vx * 0.25;

      if (isCrashed) {
        pitch += vx * 0.08 * dt;
        if (riderRagdoll) {
          riderRagdoll.dx = Math.max(-75, Math.min(75, riderRagdoll.dx + (vx > 5 ? 18 : 0) * dt));
          riderRagdoll.dy = Math.min(0, riderRagdoll.dy + 90 * dt);
          riderRagdoll.angle += vx * 0.11 * dt;
        }
      } else {
        pitch = pitch * (1 - Math.min(1, dt * 8));
      }

      checkLandmarks(false);

      if (vx <= 0.4 && altitude <= 0 && vy <= 0.1) {
        vx = 0;
        vy = 0;
        stopTimer += dt;
        if (stopTimer >= TIMING.stopHoldDuration) {
          finalizeResult();
        }
      }
    }
  }

  function getState() {
    const v = getVehicle();
    const speedRatio = Math.min(1.25, speed / (BASE_MAX_SPEED * v.stats.maxSpeedMult));
    const rampProgress = Math.min(1, rampTimer / TIMING.rampApproachDuration);
    const perfectHalf = BASE_PERFECT_HALF * v.stats.perfectZoneMult;
    const greatHalf = BASE_GREAT_HALF * v.stats.perfectZoneMult;

    return {
      state,
      vehicleId,
      characterId,
      pedalTimeLeft,
      tapCount,
      speed,
      speedRatio,
      rampProgress,
      sweetCenter: SWEET_CENTER,
      perfectRange: [SWEET_CENTER - perfectHalf, SWEET_CENTER + perfectHalf],
      greatRange: [SWEET_CENTER - greatHalf, SWEET_CENTER + greatHalf],
      inputLocked: state === STATES.RAMP_APPROACH && rampTimer < TIMING.inputLockDuration,
      launchRating,
      isCrashed,
      distance,
      landingDistance,
      rollDistance,
      maxAirborneDistance,
      altitude,
      maxAltitude,
      visualAltitude,
      vx,
      vy,
      pitch,
      wheelAngle,
      bounceCount,
      isLunar,
      rocketFired,
      rocketFxTimer,
      riderRagdoll: riderRagdoll ? { ...riderRagdoll } : null,
      triggeredLandmarks: [...triggeredLandmarks],
      airBoosts,
      skyEvents: skyEvents.filter((se) => !se.collected && se.distance >= distance - 60 && se.distance <= distance + 280),
      resultSummary,
      runTime,
    };
  }

  return {
    getState,
    selectVehicle,
    selectCharacter,
    startRun,
    resetToTitle,
    handleTap,
    step,
  };
}
