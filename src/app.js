import {
  CHARACTERS,
  VEHICLES,
  getCharacterById,
  getVehicleById,
  getSpriteKey,
} from './config.js';
import { createStorage } from './storage.js';
import { createGameEngine, STATES } from './physics.js';
import { createAudioEngine } from './audio.js';
import { createRenderer } from './renderer.js';
import { generateResultPosterDataUrl } from './poster.js';
import { SPRITE_DATA_URIS } from './sprites.js';

function boot() {
  const storage = createStorage();
  let save = storage.load();

  const audio = createAudioEngine(save.muted);
  const canvas = document.getElementById('gameCanvas');
  const renderer = createRenderer(canvas);

  const titleLayer = document.getElementById('titleLayer');
  const playLayer = document.getElementById('playLayer');
  const resultLayer = document.getElementById('resultLayer');
  const garageModal = document.getElementById('garageModal');
  const posterModal = document.getElementById('posterModal');

  const titleBestPill = document.getElementById('titleBestPill');
  const titleMuteBtn = document.getElementById('titleMuteBtn');
  const playMuteBtn = document.getElementById('playMuteBtn');
  const titleLoadoutLabel = document.getElementById('titleLoadoutLabel');

  const playTimerEl = document.getElementById('playTimerEl');
  const playTapPill = document.getElementById('playTapPill');
  const speedTrackEl = document.getElementById('speedTrackEl');
  const speedFillEl = document.getElementById('speedFillEl');
  const flightDistWrap = document.getElementById('flightDistWrap');
  const flightDistVal = document.getElementById('flightDistVal');
  const flightAltBadge = document.getElementById('flightAltBadge');
  const playTapDock = document.getElementById('playTapDock');
  const playTapBtn = document.getElementById('playTapBtn');

  const resNewRec = document.getElementById('resNewRec');
  const resDist = document.getElementById('resDist');
  const resTitle = document.getElementById('resTitle');
  const resLoadout = document.getElementById('resLoadout');
  const resRating = document.getElementById('resRating');
  const resTaps = document.getElementById('resTaps');
  const resPct = document.getElementById('resPct');
  const resUnlockBox = document.getElementById('resUnlockBox');
  const posterImg = document.getElementById('posterImg');
  const posterDownloadLink = document.getElementById('posterDownloadLink');

  let lastResultMeta = null;

  function ratingLabel(r) {
    if (r === 'PERFECT') return '完美起跳 PERFECT';
    if (r === 'GREAT') return '优秀起跳 GREAT';
    if (r === 'EARLY') return '抬头太早 · 翻车';
    if (r === 'LATE') return '起跳太晚 · 翻车';
    return '忘起跳 · 脸刹';
  }

  const engine = createGameEngine({
    onEvent(ev) {
      if (ev.type === 'tap') {
        audio.playTap(ev.speedRatio, ev.vehicleId);
        const charInfo = getCharacterById(ev.characterId);
        const word = charInfo.tapWords[Math.floor(Math.random() * charInfo.tapWords.length)];
        renderer.spawnTapFx(175, 295, word);
      } else if (ev.type === 'countdown') {
        audio.playCountdownTick(ev.urgent);
      } else if (ev.type === 'ramp_approach') {
        audio.playSlowMoEnter();
      } else if (ev.type === 'launch') {
        audio.playLaunch(ev.rating);
        if (ev.rating === 'PERFECT') {
          renderer.spawnBurstFx(260, 310, '#FFE135', 26, '起飞成仙!! ×1.45');
        } else if (ev.rating === 'GREAT') {
          renderer.spawnBurstFx(260, 310, '#22C55E', 18, '起飞啦!! ×1.15');
        } else {
          renderer.spawnBurstFx(260, 310, '#FF3D5A', 22, '翻车啦!! 💥');
        }
      } else if (ev.type === 'rocket_boost') {
        audio.playRocketBoost();
        renderer.spawnBurstFx(175, 320, '#00F5FF', 28, '🚀 煤气罐二段点火!!');
      } else if (ev.type === 'air_boost') {
        audio.playRocketBoost();
        const boostWords = ['噗——!! 续一口!', '氮气屁起飞!!', '再蹬一脚!!', '还能再飞!!'];
        const bw = boostWords[Math.floor(Math.random() * boostWords.length)];
        renderer.spawnBurstFx(185, 340, '#FFE135', 18, bw);
      } else if (ev.type === 'pickup') {
        audio.playLandmark(ev.kind === 'ufo');
        if (ev.kind === 'boba') {
          renderer.spawnBurstFx(185, 310, '#FDE68A', 22, '🧋 续命奶茶 +1次氮气!');
        } else if (ev.kind === 'goose') {
          renderer.spawnBurstFx(185, 310, '#FFFFFF', 24, '🦢 被大鹅一脚踹飞↑');
        } else if (ev.kind === 'ufo') {
          renderer.spawnBurstFx(185, 310, '#00F5FF', 28, '🛸 UFO强行打包带走!!');
        }
      } else if (ev.type === 'bounce') {
        audio.playBounce(ev.intensity);
        renderer.triggerBounceSquash();
        const words = ['咚!!', '梆!!', '屁股开花!', '嘎吱!!', '麻了麻了!'];
        const w = words[Math.floor(Math.random() * words.length)];
        renderer.spawnBurstFx(185, 620, ev.isLunar ? '#E2E8F0' : '#FFE135', 14, w);
      } else if (ev.type === 'landmark') {
        audio.playLandmark(ev.landmark.distance >= 1800);
        renderer.triggerLandmarkBanner(ev.landmark);
      } else if (ev.type === 'result') {
        audio.stopContinuous();
        const record = storage.recordRun({
          distance: ev.summary.distance,
          vehicleId: ev.summary.vehicleId,
        });
        save = record.save;
        lastResultMeta = {
          summary: ev.summary,
          isNewRecord: record.isNewRecord,
          newlyUnlocked: record.newlyUnlocked,
        };
        if (record.newlyUnlocked.length > 0) {
          audio.playUnlock();
        }
        renderResultCard(lastResultMeta);
        syncUiVisibility(STATES.RESULT);
      }
    },
  });

  engine.selectCharacter(save.selectedCharacterId);
  engine.selectVehicle(save.selectedVehicleId);

  function syncMuteButtons() {
    const icon = audio.isMuted() ? '🔇' : '🔊';
    titleMuteBtn.textContent = icon;
    playMuteBtn.textContent = icon;
  }

  function syncTitleMeta() {
    const c = getCharacterById(save.selectedCharacterId);
    const v = getVehicleById(save.selectedVehicleId);
    titleBestPill.textContent = `🏆 最高 ${save.bestDistance.toFixed(1)}m`;
    titleLoadoutLabel.textContent = `${c.icon} ${c.name} · ${v.name}`;
  }

  function syncUiVisibility(state) {
    titleLayer.classList.toggle('hidden', state !== STATES.TITLE);
    playLayer.classList.toggle(
      'hidden',
      state === STATES.TITLE || state === STATES.RESULT
    );
    resultLayer.classList.toggle('hidden', state !== STATES.RESULT);
  }

  function renderResultCard(meta) {
    const { summary, isNewRecord, newlyUnlocked } = meta;
    resDist.textContent = `${summary.distance.toFixed(1)} 米`;
    resNewRec.classList.toggle('hidden', !isNewRecord);
    resTitle.textContent = `「${summary.title}」`;
    resLoadout.textContent = `${summary.characterName} · ${summary.vehicleName}`;
    resRating.textContent = ratingLabel(summary.launchRating);
    resTaps.textContent = `${summary.tapCount} 次`;
    resPct.textContent = `超越 ${summary.percentile}% 腿王`;

    if (newlyUnlocked.length > 0) {
      const unlockedVeh = getVehicleById(newlyUnlocked[newlyUnlocked.length - 1]);
      resUnlockBox.className = 'unlock-box celebrate';
      resUnlockBox.innerHTML = `
        <span>🎉 解锁新车【${unlockedVeh.name}】！</span>
        <button type="button" id="tryNewVehBtn" class="comic-btn-sub" style="min-height:34px;padding:4px 10px;background:#ffe135;">立刻试驾</button>
      `;
      const tryBtn = document.getElementById('tryNewVehBtn');
      if (tryBtn) {
        tryBtn.addEventListener('click', () => {
          save = storage.selectVehicle(unlockedVeh.id);
          engine.selectVehicle(unlockedVeh.id);
          syncTitleMeta();
          beginRun();
        });
      }
    } else {
      const next = storage.getNextUnlockInfo(save);
      resUnlockBox.className = 'unlock-box';
      if (next) {
        const pct = Math.round(next.progress * 100);
        resUnlockBox.innerHTML = `
          <div>🔓 ${next.hint}</div>
          <div class="unlock-bar"><div class="unlock-bar-fill" style="width:${pct}%"></div></div>
        `;
      } else {
        resUnlockBox.innerHTML = `<div>👑 全部 5 辆沙雕神车已集齐！冲刺月球纪录吧！</div>`;
      }
    }
    syncTitleMeta();
  }

  function renderGarageModal() {
    const charGrid = document.getElementById('charGrid');
    const vehicleList = document.getElementById('vehicleList');
    charGrid.innerHTML = '';
    vehicleList.innerHTML = '';

    CHARACTERS.forEach((c) => {
      const selected = save.selectedCharacterId === c.id;
      const thumbSrc = SPRITE_DATA_URIS[getSpriteKey(c.id, save.selectedVehicleId)];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `char-card${selected ? ' selected' : ''}`;
      btn.innerHTML = `
        <img class="char-thumb" src="${thumbSrc}" alt="${c.name}" />
        <div>
          <div style="font-size:13px;font-weight:900;color:#1a1a2e;">${c.icon} ${c.name}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">${c.tagline}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        audio.unlock();
        save = storage.selectCharacter(c.id);
        engine.selectCharacter(c.id);
        syncTitleMeta();
        renderGarageModal();
      });
      charGrid.appendChild(btn);
    });

    VEHICLES.forEach((v) => {
      const unlocked = save.unlockedVehicles.includes(v.id);
      const selected = save.selectedVehicleId === v.id;
      const thumbSrc = SPRITE_DATA_URIS[getSpriteKey(save.selectedCharacterId, v.id)];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `veh-card${selected ? ' selected' : ''}${unlocked ? '' : ' locked'}`;
      btn.disabled = !unlocked;
      btn.innerHTML = `
        <img class="veh-thumb" src="${thumbSrc}" alt="${v.name}" />
        <div class="veh-meta">
          <div class="veh-name-row">
            <span>${v.name}</span>
            <span class="garage-tag">${selected ? '使用中' : unlocked ? v.quirkName : '🔒 ' + v.badge}</span>
          </div>
          <div class="veh-quirk">${unlocked ? v.quirkDesc : v.desc}</div>
        </div>
      `;
      if (unlocked) {
        btn.addEventListener('click', () => {
          audio.unlock();
          save = storage.selectVehicle(v.id);
          engine.selectVehicle(v.id);
          syncTitleMeta();
          renderGarageModal();
        });
      }
      vehicleList.appendChild(btn);
    });
  }

  let crossedBestThisRun = false;

  function beginRun() {
    audio.unlock();
    audio.stopContinuous();
    crossedBestThisRun = false;
    garageModal.classList.add('hidden');
    posterModal.classList.add('hidden');
    renderer.clearFx();
    engine.selectCharacter(save.selectedCharacterId);
    engine.selectVehicle(save.selectedVehicleId);
    engine.startRun();
    syncUiVisibility(STATES.PEDAL);
  }

  function onGameActionTap(ev) {
    if (ev && ev.cancelable) ev.preventDefault();
    audio.unlock();
    engine.handleTap();
  }

  // Event wiring
  document.getElementById('startBtn').addEventListener('click', beginRun);
  document.getElementById('retryBtn').addEventListener('click', beginRun);

  playTapBtn.addEventListener('pointerdown', onGameActionTap);
  canvas.addEventListener('pointerdown', (ev) => {
    const st = engine.getState().state;
    if (st === STATES.PEDAL || st === STATES.RAMP_APPROACH) {
      onGameActionTap(ev);
    }
  });

  // Keyboard support for desktop testing (Space / Enter)
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space' || ev.code === 'ArrowUp') {
      const st = engine.getState().state;
      if (st === STATES.PEDAL || st === STATES.RAMP_APPROACH) {
        ev.preventDefault();
        audio.unlock();
        engine.handleTap();
      }
    }
  });

  function toggleMute() {
    audio.setMuted(!audio.isMuted());
    save = storage.setMuted(audio.isMuted());
    syncMuteButtons();
  }
  titleMuteBtn.addEventListener('click', toggleMute);
  playMuteBtn.addEventListener('click', toggleMute);

  function openGarage() {
    audio.unlock();
    renderGarageModal();
    garageModal.classList.remove('hidden');
  }
  document.getElementById('titleGarageBtn').addEventListener('click', openGarage);
  document.getElementById('resGarageBtn').addEventListener('click', openGarage);
  document.getElementById('closeGarageBtn').addEventListener('click', () => {
    garageModal.classList.add('hidden');
  });

  document.getElementById('savePosterBtn').addEventListener('click', () => {
    if (!lastResultMeta) return;
    const dataUrl = generateResultPosterDataUrl(lastResultMeta.summary, {
      isNewRecord: lastResultMeta.isNewRecord,
    });
    posterImg.src = dataUrl;
    posterDownloadLink.href = dataUrl;
    posterModal.classList.remove('hidden');
  });

  document.getElementById('closePosterBtn').addEventListener('click', () => {
    posterModal.classList.add('hidden');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.stopContinuous();
    }
  });

  window.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  syncMuteButtons();
  syncTitleMeta();
  syncUiVisibility(STATES.TITLE);

  // Main 60fps loop
  let lastTs = performance.now();
  function frame(now) {
    const rawDt = (now - lastTs) / 1000;
    lastTs = now;

    engine.step(rawDt);
    const st = engine.getState();

    // Update live HUD
    if (st.state === STATES.PEDAL) {
      playTimerEl.textContent = `${st.pedalTimeLeft.toFixed(1)}s`;
      playTimerEl.classList.toggle('urgent', st.pedalTimeLeft <= 1.5);
      playTapPill.textContent = `👆 ${st.tapCount} 次`;
      speedTrackEl.classList.remove('hidden');
      speedFillEl.style.width = `${Math.min(100, Math.round(st.speedRatio * 100))}%`;
      flightDistWrap.classList.add('hidden');
      playTapDock.classList.remove('hidden');
      playTapBtn.className = 'tap-btn';
      playTapBtn.textContent = '🔥 疯狂狂点猛蹬！！';
      audio.updateWind(st.speedRatio * 0.6, true);
    } else if (st.state === STATES.RAMP_APPROACH) {
      playTimerEl.textContent = '冲坡!';
      playTimerEl.classList.remove('urgent');
      playTapPill.textContent = `👆 ${st.tapCount} 次`;
      speedTrackEl.classList.add('hidden');
      flightDistWrap.classList.add('hidden');
      playTapDock.classList.remove('hidden');
      if (st.inputLocked) {
        playTapBtn.className = 'tap-btn locked';
        playTapBtn.textContent = '✋ 停手！看准绿/黄区！';
      } else {
        const [g0, g1] = st.greatRange;
        const [p0, p1] = st.perfectRange;
        if (st.rampProgress >= p0 && st.rampProgress <= p1) {
          playTapBtn.className = 'tap-btn jump-ready';
          playTapBtn.textContent = '🔥 现在拍！完美起跳！';
        } else if (st.rampProgress >= g0 && st.rampProgress <= g1) {
          playTapBtn.className = 'tap-btn jump-ready';
          playTapBtn.textContent = '✅ 拍！优秀起跳！';
        } else {
          playTapBtn.className = 'tap-btn locked';
          playTapBtn.textContent = '👀 等指针进绿/黄区再拍';
        }
      }
      audio.updateWind(0.3, true);
    } else if (st.state === STATES.LAUNCH_FREEZE || st.state === STATES.FLIGHT || st.state === STATES.BOUNCE_ROLL) {
      playTimerEl.textContent = st.isLunar ? '🌙 月球' : '🚀 飞行';
      playTimerEl.classList.remove('urgent');
      speedTrackEl.classList.add('hidden');
      flightDistWrap.classList.remove('hidden');
      flightDistVal.textContent = `${st.distance.toFixed(1)} 米`;
      flightAltBadge.textContent = st.isLunar
        ? '🌙 已登陆月球表面！'
        : st.altitude > 10
          ? `海拔 ${Math.round(st.visualAltitude)}m`
          : '落地翻滚滑行中...';

      if (st.state === STATES.FLIGHT && st.airBoosts > 0) {
        playTapDock.classList.remove('hidden');
        playTapBtn.className = 'tap-btn jump-ready';
        playTapBtn.textContent = `💨 空中氮气蹬! (剩 ${st.airBoosts} 次)`;
      } else {
        playTapDock.classList.add('hidden');
      }

      if (
        !crossedBestThisRun &&
        save.bestDistance > 0 &&
        st.distance >= save.bestDistance
      ) {
        crossedBestThisRun = true;
        audio.playUnlock();
        renderer.spawnBurstFx(185, 260, '#FFE135', 30, '🎉 破个人纪录啦!!');
      }

      audio.updateWind(Math.min(1.2, st.vx / 120), st.state === STATES.FLIGHT);
    } else {
      audio.updateWind(0, false);
    }

    renderer.render(st, Math.min(rawDt, 0.05), save.bestDistance);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
