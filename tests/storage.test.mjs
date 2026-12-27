import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, VEHICLES, LANDMARKS, computePercentile, getLandmarkForDistance } from '../src/config.js';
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

test('config defines 2 characters, 5 vehicles, and 9 landmarks in ascending order', () => {
  assert.deepEqual(CHARACTERS.map((c) => c.id), ['naiwa', 'boy']);
  assert.equal(VEHICLES.length, 5);
  assert.equal(LANDMARKS.length, 9);
  assert.deepEqual(VEHICLES.map((v) => v.id), [
    'yellow_bike', 'vintage_28', 'shopping_cart', 'delivery_ebike', 'rocket_bike',
  ]);
  assert.deepEqual(LANDMARKS.map((l) => l.distance), [0, 100, 250, 500, 800, 1200, 1800, 2500, 3500]);
  assert.ok(computePercentile(0) >= 1 && computePercentile(3600) <= 99.9);
  assert.equal(getLandmarkForDistance(550, 550).id, 'etc_gate');
  // Aerial landmark (1800m airliner) requires reaching it airborne; rolling on ground past 1800 falls back to ground landmark
  assert.equal(getLandmarkForDistance(1850, 1400).id, 'skyscraper');
  assert.equal(getLandmarkForDistance(1850, 1850).id, 'airliner');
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
  assert.equal(save.selectedCharacterId, 'naiwa');
  assert.equal(backend.writes, 0);
  assert.equal(backend.raw.get(STORAGE_KEY), '{broken-json');
});

test('throwing setItem degrades gracefully to in-memory state and persists character selection', () => {
  const backend = makeMockBackend({}, { throwWrite: true });
  const store = createStorage(backend);
  store.selectCharacter('boy');
  const res = store.recordRun({ distance: 520, vehicleId: 'yellow_bike' });
  assert.equal(res.isNewRecord, true);
  assert.ok(res.newlyUnlocked.includes('shopping_cart'));
  assert.equal(store.load().bestDistance, 520);
  assert.equal(store.load().selectedCharacterId, 'boy');
});
