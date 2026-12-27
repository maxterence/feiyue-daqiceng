import { CHARACTERS, VEHICLES } from './config.js';

export const STORAGE_KEY = 'feiyue_daqiceng_save_v1';

export function evaluateUnlockedVehicles(bestDistance, totalPlays) {
  const d = Math.max(0, Number(bestDistance) || 0);
  const p = Math.max(0, Number(totalPlays) || 0);
  return VEHICLES.filter(
    (v) => d >= v.unlock.minDistance || p >= v.unlock.minPlays
  ).map((v) => v.id);
}

function defaultSave() {
  return {
    bestDistance: 0,
    totalPlays: 0,
    selectedVehicleId: VEHICLES[0].id,
    selectedCharacterId: CHARACTERS[0].id,
    unlockedVehicles: [VEHICLES[0].id],
    muted: false,
  };
}

function normalizeSave(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const bestDistance = Math.max(0, Number(raw.bestDistance) || 0);
  const totalPlays = Math.max(0, Math.floor(Number(raw.totalPlays) || 0));
  const computedUnlocks = evaluateUnlockedVehicles(bestDistance, totalPlays);
  const priorUnlocks = Array.isArray(raw.unlockedVehicles) ? raw.unlockedVehicles : [];
  const validVehicleIds = new Set(VEHICLES.map((v) => v.id));
  const merged = new Set([VEHICLES[0].id]);
  for (const id of [...priorUnlocks, ...computedUnlocks]) {
    if (validVehicleIds.has(id)) merged.add(id);
  }
  const unlockedVehicles = VEHICLES.map((v) => v.id).filter((id) => merged.has(id));
  const selectedVehicleId = unlockedVehicles.includes(raw.selectedVehicleId)
    ? raw.selectedVehicleId
    : VEHICLES[0].id;
  const validCharIds = new Set(CHARACTERS.map((c) => c.id));
  const selectedCharacterId = validCharIds.has(raw.selectedCharacterId)
    ? raw.selectedCharacterId
    : CHARACTERS[0].id;

  return {
    bestDistance: Number(bestDistance.toFixed(1)),
    totalPlays,
    selectedVehicleId,
    selectedCharacterId,
    unlockedVehicles,
    muted: Boolean(raw.muted),
  };
}

export function createStorage(backend) {
  const storeBackend =
    backend ||
    (typeof globalThis !== 'undefined' && globalThis.localStorage
      ? globalThis.localStorage
      : null);

  let memSave = null;
  let readFailed = false;

  function readFromBackend() {
    if (memSave) return memSave;
    if (!storeBackend) {
      memSave = defaultSave();
      return memSave;
    }
    try {
      const rawStr = storeBackend.getItem(STORAGE_KEY);
      if (!rawStr) {
        memSave = defaultSave();
        return memSave;
      }
      const parsed = JSON.parse(rawStr);
      memSave = normalizeSave(parsed);
      return memSave;
    } catch {
      readFailed = true;
      memSave = defaultSave();
      return memSave;
    }
  }

  function writeToBackend(nextSave) {
    memSave = nextSave;
    if (!storeBackend) return;
    try {
      storeBackend.setItem(STORAGE_KEY, JSON.stringify(nextSave));
      readFailed = false;
    } catch {
      // Gracefully degrade to in-memory persistence
    }
  }

  function load() {
    const s = readFromBackend();
    return { ...s, unlockedVehicles: [...s.unlockedVehicles] };
  }

  function recordRun({ distance, vehicleId }) {
    const prev = readFromBackend();
    const safeDist = Math.max(0, Number(Number(distance).toFixed(1)) || 0);
    const isNewRecord = safeDist > prev.bestDistance;
    const bestDistance = isNewRecord ? safeDist : prev.bestDistance;
    const totalPlays = prev.totalPlays + 1;

    const computed = evaluateUnlockedVehicles(bestDistance, totalPlays);
    const mergedSet = new Set([...prev.unlockedVehicles, ...computed]);
    const unlockedVehicles = VEHICLES.map((v) => v.id).filter((id) => mergedSet.has(id));
    const newlyUnlocked = unlockedVehicles.filter((id) => !prev.unlockedVehicles.includes(id));

    const next = {
      ...prev,
      bestDistance,
      totalPlays,
      selectedVehicleId: unlockedVehicles.includes(vehicleId) ? vehicleId : prev.selectedVehicleId,
      unlockedVehicles,
    };

    if (!readFailed || totalPlays > 0) {
      writeToBackend(next);
    }
    return {
      save: load(),
      isNewRecord,
      newlyUnlocked,
    };
  }

  function selectVehicle(vehicleId) {
    const prev = readFromBackend();
    if (!prev.unlockedVehicles.includes(vehicleId)) return load();
    writeToBackend({ ...prev, selectedVehicleId: vehicleId });
    return load();
  }

  function selectCharacter(characterId) {
    const prev = readFromBackend();
    if (!CHARACTERS.some((c) => c.id === characterId)) return load();
    writeToBackend({ ...prev, selectedCharacterId: characterId });
    return load();
  }

  function setMuted(muted) {
    const prev = readFromBackend();
    writeToBackend({ ...prev, muted: Boolean(muted) });
    return load();
  }

  function getNextUnlockInfo(saveInput) {
    const s = saveInput || load();
    const nextVeh = VEHICLES.find((v) => !s.unlockedVehicles.includes(v.id));
    if (!nextVeh) return null;

    const distRatio = Number.isFinite(nextVeh.unlock.minDistance) && nextVeh.unlock.minDistance > 0
      ? Math.min(1, s.bestDistance / nextVeh.unlock.minDistance)
      : 0;
    const playsRatio = nextVeh.unlock.minPlays > 0
      ? Math.min(1, s.totalPlays / nextVeh.unlock.minPlays)
      : 0;

    const playsLeft = Math.max(0, nextVeh.unlock.minPlays - s.totalPlays);
    const distLeft = Number.isFinite(nextVeh.unlock.minDistance)
      ? Math.max(0, Math.ceil(nextVeh.unlock.minDistance - s.bestDistance))
      : null;

    let hint = '';
    if (distLeft !== null && playsLeft > 0) {
      hint = `再飞 ${distLeft}m 或再玩 ${playsLeft} 局解锁【${nextVeh.name}】`;
    } else if (playsLeft > 0) {
      hint = `再玩 ${playsLeft} 局即可解锁【${nextVeh.name}】`;
    } else if (distLeft !== null) {
      hint = `单局飞过 ${nextVeh.unlock.minDistance}m 解锁【${nextVeh.name}】`;
    }

    return {
      vehicle: nextVeh,
      progress: Math.max(distRatio, playsRatio),
      hint,
    };
  }

  return {
    load,
    recordRun,
    selectVehicle,
    selectCharacter,
    setMuted,
    getNextUnlockInfo,
  };
}
