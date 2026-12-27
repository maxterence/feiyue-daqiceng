import {
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  LANDMARKS,
  getVehicleById,
  getSpriteKey,
} from './config.js';
import { STATES } from './physics.js';
import { SPRITE_DATA_URIS } from './sprites.js';

const INK = '#1A1A2E';

// Preload all 10 transparent PNG sprites
const spriteCache = {};
if (typeof Image !== 'undefined') {
  for (const [key, src] of Object.entries(SPRITE_DATA_URIS)) {
    const img = new Image();
    img.src = src;
    spriteCache[key] = img;
  }
}

export function getLoadedSprite(characterId, vehicleId) {
  const key = getSpriteKey(characterId, vehicleId);
  const img = spriteCache[key];
  if (img && img.complete && img.naturalWidth > 0) return img;
  return null;
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpHex(hexA, hexB, t) {
  const k = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const rr = Math.round(lerp(ar, br, k));
  const rg = Math.round(lerp(ag, bg, k));
  const rb = Math.round(lerp(ab, bb, k));
  return `rgb(${rr}, ${rg}, ${rb})`;
}

export function drawSkyAndBackdrop(ctx, w, h, visualAltitude, isLunar, scrollX, time) {
  const alt = isLunar ? 2600 : Math.max(0, visualAltitude || 0);
  let topCol;
  let midCol;
  let botCol;

  if (alt < 600) {
    const t = alt / 600;
    topCol = lerpHex('#1B76FF', '#FF5E5B', t);
    midCol = lerpHex('#4CC9F0', '#FFA93A', t);
    botCol = lerpHex('#B9F3FC', '#FFE97F', t);
  } else if (alt < 1500) {
    const t = (alt - 600) / 900;
    topCol = lerpHex('#FF5E5B', '#1B1448', t);
    midCol = lerpHex('#FFA93A', '#59287A', t);
    botCol = lerpHex('#FFE97F', '#FF7E5F', t);
  } else {
    const t = Math.min(1, (alt - 1500) / 900);
    topCol = lerpHex('#1B1448', '#050816', t);
    midCol = lerpHex('#59287A', '#0D1B3E', t);
    botCol = lerpHex('#FF7E5F', '#1B2A59', t);
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, topCol);
  grad.addColorStop(0.55, midCol);
  grad.addColorStop(1, botCol);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle comic sunburst rays at low altitude
  if (alt < 1100) {
    const rayAlpha = (1 - alt / 1100) * 0.14;
    ctx.save();
    ctx.translate(w * 0.45, h * 0.44);
    ctx.rotate(time * 0.07);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = `rgba(255,255,255,${rayAlpha})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-w * 0.05, -h * 0.8);
      ctx.lineTo(w * 0.05, -h * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Twinkling stars in stratosphere & space
  if (alt > 950 || isLunar) {
    const starAlpha = isLunar ? 0.95 : Math.min(1, (alt - 950) / 900);
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 97.3 - scrollX * 0.04) % w + w) % w;
      const sy = ((i * 53.7) % (h * 0.72));
      const tw = 0.55 + 0.45 * Math.sin(time * 3.5 + i * 1.7);
      ctx.globalAlpha = starAlpha * tw;
      ctx.fillStyle = i % 5 === 0 ? '#FFE135' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 2.4 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Earth curvature glow when in deep space
  if (alt > 1750 && !isLunar) {
    const earthAlpha = Math.min(1, (alt - 1750) / 700);
    ctx.save();
    ctx.globalAlpha = earthAlpha * 0.85;
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 1.48, w * 1.12, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();
    ctx.restore();
  }

  // Drifting comic clouds below stratosphere
  if (alt < 1500 && !isLunar) {
    const cloudAlpha = alt < 1000 ? 1 : Math.max(0, 1 - (alt - 1000) / 500);
    ctx.save();
    ctx.globalAlpha = cloudAlpha;
    for (let i = 0; i < 4; i++) {
      const cx = (((i * 155 + 60 - scrollX * (0.12 + i * 0.02)) % (w + 140)) + (w + 140)) % (w + 140) - 70;
      const cy = h * (0.24 + (i % 3) * 0.1) + Math.min(180, alt * 0.12);
      drawComicCloud(ctx, cx, cy, 0.72 + (i % 2) * 0.2);
    }
    ctx.restore();
  }
}

function drawComicCloud(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-24, 6, 18, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(-4, -8, 22, Math.PI, Math.PI * 1.95);
  ctx.arc(22, -2, 18, Math.PI * 1.2, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// All 9 comic vector landmarks (shared by live flight world & Guinness result poster!)
export function drawLandmark(ctx, landmarkId, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (landmarkId === 'grass') {
    // Tuft + comic wooden milestone sign
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(0, 0, 26, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-5, -34, 10, 34);
    ctx.strokeRect(-5, -34, 10, 34);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.roundRect(-28, -56, 56, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('坡底草坪', 0, -39);
  } else if (landmarkId === 'goose') {
    // Iconic village goose waving wings
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, -14, 24, 15, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.quadraticCurveTo(-22, -42, -12, -56);
    ctx.quadraticCurveTo(-2, -64, 5, -54);
    ctx.quadraticCurveTo(3, -34, 6, -18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF7A00';
    ctx.beginPath();
    ctx.ellipse(-22, -53, 12, 5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-10, -55, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Red caution flag
    ctx.fillStyle = '#FF3D5A';
    ctx.beginPath();
    ctx.roundRect(14, -54, 42, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('鹅警戒!', 35, -42);
  } else if (landmarkId === 'guard_booth') {
    // Community security booth + barrier arm
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(-30, -64, 56, 64);
    ctx.strokeRect(-30, -64, 56, 64);
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.moveTo(-36, -64);
    ctx.lineTo(32, -64);
    ctx.lineTo(24, -78);
    ctx.lineTo(-28, -78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#93C5FD';
    ctx.fillRect(-22, -52, 40, 22);
    ctx.strokeRect(-22, -52, 40, 22);
    // Barrier pole lifted halfway
    ctx.save();
    ctx.translate(28, -22);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#FF3D5A';
    ctx.fillRect(0, -4, 48, 8);
    ctx.strokeRect(0, -4, 48, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(12, -4, 10, 8);
    ctx.fillRect(32, -4, 10, 8);
    ctx.restore();
  } else if (landmarkId === 'etc_gate') {
    // Highway ETC gantry
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-44, -84, 12, 84);
    ctx.strokeRect(-44, -84, 12, 84);
    ctx.fillRect(32, -84, 12, 84);
    ctx.strokeRect(32, -84, 12, 84);
    ctx.fillStyle = '#16A34A';
    ctx.beginPath();
    ctx.roundRect(-52, -96, 104, 30, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ETC 免停', 0, -75);
  } else if (landmarkId === 'sea_bridge') {
    // Red suspension bridge tower + cables
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-70, -18);
    ctx.quadraticCurveTo(-30, -52, -14, -108);
    ctx.moveTo(14, -108);
    ctx.quadraticCurveTo(30, -52, 70, -18);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-22, -112, 12, 112);
    ctx.strokeRect(-22, -112, 12, 112);
    ctx.fillRect(10, -112, 12, 112);
    ctx.strokeRect(10, -112, 12, 112);
    ctx.fillRect(-22, -86, 44, 10);
    ctx.strokeRect(-22, -86, 44, 10);
    ctx.fillRect(-22, -48, 44, 10);
    ctx.strokeRect(-22, -48, 44, 10);
  } else if (landmarkId === 'skyscraper') {
    // Tall glass skyscraper + lightning spire
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-28, -118, 56, 118);
    ctx.strokeRect(-28, -118, 56, 118);
    ctx.fillStyle = '#E0F2FE';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillRect(-20 + c * 15, -108 + r * 20, 10, 12);
      }
    }
    ctx.beginPath();
    ctx.moveTo(0, -118);
    ctx.lineTo(0, -152);
    ctx.stroke();
    ctx.fillStyle = '#FF3D5A';
    ctx.beginPath();
    ctx.arc(0, -154, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (landmarkId === 'airliner') {
    // Commercial jetliner flying across sky
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail fin
    ctx.fillStyle = '#FF3D5A';
    ctx.beginPath();
    ctx.moveTo(-40, -8);
    ctx.lineTo(-58, -36);
    ctx.lineTo(-26, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wing
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.lineTo(-14, 28);
    ctx.lineTo(24, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Windows
    ctx.fillStyle = '#38BDF8';
    for (let wx = -24; wx <= 28; wx += 11) {
      ctx.beginPath();
      ctx.arc(wx, -2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (landmarkId === 'iss') {
    // Space station with golden solar arrays
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-68, -26, 36, 18);
    ctx.strokeRect(-68, -26, 36, 18);
    ctx.fillRect(-68, 8, 36, 18);
    ctx.strokeRect(-68, 8, 36, 18);
    ctx.fillRect(32, -26, 36, 18);
    ctx.strokeRect(32, -26, 36, 18);
    ctx.fillRect(32, 8, 36, 18);
    ctx.strokeRect(32, 8, 36, 18);
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(-30, -12, 60, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (landmarkId === 'moon_crater') {
    // Moon crater + red flag
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.ellipse(0, -6, 48, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.ellipse(0, -6, 32, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -12);
    ctx.lineTo(14, -68);
    ctx.stroke();
    ctx.fillStyle = '#FF3D5A';
    ctx.beginPath();
    ctx.moveTo(14, -68);
    ctx.lineTo(54, -56);
    ctx.lineTo(14, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFE135';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('月球打卡', 32, -52);
  }

  ctx.restore();
}

export function drawVehicleAndRider(ctx, characterId, vehicleId, pose = {}) {
  const {
    x = 0,
    y = 0,
    scale = 1,
    angle = 0,
    energy = 0,
    time = 0,
    isCrashed = false,
    rocketFlame = false,
  } = pose;

  const vehicle = getVehicleById(vehicleId);
  const sprite = getLoadedSprite(characterId, vehicleId);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Squash & stretch during high-energy pedaling
  const squash = isCrashed ? 1 : 1 + Math.sin(time * (12 + energy * 30)) * (0.015 + energy * 0.06);
  ctx.scale(scale * squash, scale * (2 - squash));

  // Aura glow at peak speed
  if (energy > 0.35 && !isCrashed) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, (energy - 0.35) * 0.8);
    ctx.fillStyle = '#FFE135';
    ctx.beginPath();
    ctx.ellipse(0, 6, vehicle.drawW * 0.45, vehicle.drawW * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Extra blazing cyan-orange 2nd-stage rocket jet flame!
  if (rocketFlame) {
    const fl = 65 + Math.sin(time * 55) * 18;
    ctx.save();
    ctx.translate(-vehicle.drawW * 0.4, 18);
    ctx.fillStyle = '#FF6B00';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-fl, 0);
    ctx.lineTo(0, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#00F5FF';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(-fl * 0.62, 0);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (sprite) {
    const drawW = vehicle.drawW;
    const drawH = drawW * (sprite.naturalHeight / sprite.naturalWidth);
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
  } else {
    // Clean bold-outline vector fallback if image is still decoding
    ctx.fillStyle = vehicle.primary;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-45, -35, 90, 50, 14);
    ctx.fill();
    ctx.stroke();
  }

  // Comic dizzy stars when crashed
  if (isCrashed) {
    ctx.save();
    ctx.fillStyle = '#FFE135';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = time * 8 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 58;
      const sy = -44 + Math.sin(a) * 18;
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let time = 0;
  let particles = [];
  let popups = [];
  let shockwaves = [];
  let banner = null;
  let shake = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clearFx() {
    particles = [];
    popups = [];
    shockwaves = [];
    banner = null;
    shake = 0;
  }

  function spawnTapFx(x, y, text) {
    shake = Math.min(10, shake + 4.5);
    popups.push({
      x: x + (Math.random() - 0.5) * 70,
      y: y + (Math.random() - 0.5) * 30,
      vy: -85,
      text,
      color: '#FFE135',
      size: 28,
      life: 0.72,
      maxLife: 0.72,
      rot: (Math.random() - 0.5) * 0.3,
    });
    for (let i = 0; i < 10; i++) {
      particles.push({
        x: x - 35 + (Math.random() - 0.5) * 20,
        y: y + 70 + (Math.random() - 0.5) * 18,
        vx: -110 - Math.random() * 140,
        vy: 25 + (Math.random() - 0.5) * 90,
        r: 4 + Math.random() * 6.5,
        color: i % 2 === 0 ? '#FFE135' : '#FF4D4D',
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.7,
      });
    }
  }

  function spawnBurstFx(x, y, color = '#FFE135', count = 20, bigText = null) {
    shake = 12;
    shockwaves.push({ x, y, r: 16, maxR: 210, color, life: 0.45, maxLife: 0.45 });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 90 + Math.random() * 210;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        r: 5 + Math.random() * 8,
        color: i % 2 === 0 ? color : '#FFFFFF',
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
      });
    }
    if (bigText) {
      popups.push({
        x,
        y: y - 40,
        vy: -45,
        text: bigText,
        color,
        size: 36,
        life: 1.05,
        maxLife: 1.05,
        rot: -0.08,
      });
    }
  }

  function triggerLandmarkBanner(landmark) {
    banner = {
      title: `飞跃 ${landmark.distance}m！`,
      subtitle: landmark.name,
      life: 1.9,
      maxLife: 1.9,
    };
  }

  function drawTitleOrPedalRamp(st) {
    const isPedal = st.state === STATES.PEDAL || st.state === STATES.RAMP_APPROACH || st.state === STATES.LAUNCH_FREEZE;
    const scroll = isPedal ? st.wheelAngle * 18 : 0;

    // Far skyline
    ctx.save();
    ctx.fillStyle = '#7AD7F0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    const buildings = [
      [14, 415, 42, 120],
      [62, 392, 38, 143],
      [106, 428, 44, 107],
      [278, 382, 42, 153],
      [325, 410, 40, 125],
      [372, 398, 44, 137],
    ];
    for (const [bx, by, bw, bh] of buildings) {
      const x = (((bx - scroll * 0.08) % (LOGICAL_WIDTH + 60)) + (LOGICAL_WIDTH + 60)) % (LOGICAL_WIDTH + 60) - 40;
      ctx.fillRect(x, by, bw, bh);
      ctx.strokeRect(x, by, bw, bh);
    }

    // Green comic hillside
    ctx.fillStyle = '#52D669';
    ctx.beginPath();
    ctx.moveTo(0, 494);
    ctx.quadraticCurveTo(210, 468, LOGICAL_WIDTH, 500);
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.lineTo(0, LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Cheeky goose at ramp base
    if (st.state === STATES.TITLE) {
      drawLandmark(ctx, 'goose', 320, 492 + Math.sin(time * 5) * 2.5, 0.72);
    }

    // Mega ramp
    ctx.beginPath();
    ctx.moveTo(-20, 514);
    ctx.quadraticCurveTo(168, 456, 314, 318);
    ctx.lineTo(328, 328);
    ctx.lineTo(328, 515);
    ctx.lineTo(-20, 535);
    ctx.closePath();
    ctx.fillStyle = '#FF9F1C';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    for (let x = 52; x <= 295; x += 60) {
      const yTop = 504 - (x / 314) * 176;
      ctx.beginPath();
      ctx.moveTo(x, yTop + 14);
      ctx.lineTo(x, 518);
      ctx.stroke();
    }

    // Dark track surface
    ctx.beginPath();
    ctx.moveTo(-15, 502);
    ctx.quadraticCurveTo(165, 444, 310, 310);
    ctx.lineTo(322, 322);
    ctx.quadraticCurveTo(171, 458, -10, 516);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.stroke();

    // Glowing takeoff lip zone
    const glow = 0.65 + 0.35 * Math.sin(time * 9);
    ctx.save();
    ctx.strokeStyle = st.state === STATES.RAMP_APPROACH && !st.inputLocked
      ? `rgba(0, 255, 163, ${glow})`
      : `rgba(255, 225, 53, ${glow})`;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(260, 360);
    ctx.lineTo(312, 314);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(264, 356);
    ctx.lineTo(308, 317);
    ctx.stroke();

    // Takeoff sign
    ctx.translate(302, 290);
    ctx.rotate(-0.16);
    ctx.fillStyle = '#FFE135';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-40, -14, 80, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('起跳区 ▲', 0, 2);
    ctx.restore();
    ctx.restore();

    // Rider + vehicle position along ramp
    let rx = 166;
    let ry = 372;
    let angle = -0.42;
    if (st.state === STATES.PEDAL) {
      const surge = Math.min(1, st.speedRatio) * 32;
      rx = 148 + surge;
      ry = 384 - surge * 0.52;
      angle = -0.44 - Math.min(0.14, st.speedRatio * 0.12);
    } else if (st.state === STATES.RAMP_APPROACH || st.state === STATES.LAUNCH_FREEZE) {
      const p = st.rampProgress;
      rx = lerp(175, 298, p);
      ry = lerp(368, 286, p);
      angle = lerp(-0.46, -0.72, p);
    }

    drawVehicleAndRider(ctx, st.characterId, st.vehicleId, {
      x: rx,
      y: ry,
      scale: 0.96,
      angle,
      energy: st.state === STATES.TITLE ? 0.08 : st.speedRatio,
      time,
      isCrashed: st.isCrashed,
      rocketFlame: st.vehicleId === 'rocket_bike' && st.speedRatio > 0.45,
    });

    // Timing gauge during RAMP_APPROACH!
    if (st.state === STATES.RAMP_APPROACH) {
      drawTakeoffGauge(ctx, st);
    }
  }

  function drawTakeoffGauge(ctx, st) {
    const barW = 280;
    const barH = 26;
    const bx = (LOGICAL_WIDTH - 60 - barW) / 2 + 12;
    const by = 528;

    ctx.save();
    // Base bar
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 13);
    ctx.fill();
    ctx.stroke();

    // GREAT zone (green)
    const [g0, g1] = st.greatRange;
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(bx + Math.max(0, g0) * barW, by + 3, (Math.min(1, g1) - Math.max(0, g0)) * barW, barH - 6);

    // PERFECT zone (gold)
    const [p0, p1] = st.perfectRange;
    ctx.fillStyle = '#FFE135';
    ctx.fillRect(bx + Math.max(0, p0) * barW, by + 3, (Math.min(1, p1) - Math.max(0, p0)) * barW, barH - 6);

    // Cursor needle
    const cx = bx + st.rampProgress * barW;
    ctx.fillStyle = '#FF3D5A';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 6, by - 8, 12, barH + 16, 5);
    ctx.fill();
    ctx.stroke();

    // Prompt text above gauge
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    const promptText = st.inputLocked ? '准备起跳...' : '⚡ 猛拍屏幕起跳！';
    ctx.strokeText(promptText, bx + barW / 2, by - 20);
    ctx.fillStyle = st.inputLocked ? '#E2E8F0' : '#FFE135';
    ctx.fillText(promptText, bx + barW / 2, by - 20);
    ctx.restore();
  }

  function drawFlightWorld(st) {
    const groundY = 640;
    // Compressed portrait altitude scale so player stays nicely framed while sky/landmarks scroll
    const riderX = 165;
    const altDisplay = Math.min(340, Math.pow(Math.max(0, st.altitude), 0.78) * 3.4);
    const riderY = groundY - 58 - altDisplay;

    // Ground band (Earth grass -> Moon cratered surface at >= 3000m)
    ctx.save();
    ctx.fillStyle = st.isLunar ? '#CBD5E1' : '#52D669';
    ctx.fillRect(0, groundY, LOGICAL_WIDTH, LOGICAL_HEIGHT - groundY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(LOGICAL_WIDTH, groundY);
    ctx.stroke();

    // Scrolling ground ticks & distance markers every 100m
    const pxPerMeter = 2.4;
    const startMark = Math.max(0, Math.floor((st.distance - 120) / 100) * 100);
    const endMark = startMark + 400;
    for (let m = startMark; m <= endMark; m += 100) {
      const sx = riderX + (m - st.distance) * pxPerMeter;
      if (sx < -40 || sx > LOGICAL_WIDTH + 40) continue;
      if (st.isLunar) {
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.ellipse(sx, groundY + 34, 24, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#16A34A';
        ctx.fillRect(sx - 2, groundY + 2, 4, 16);
      }
      ctx.fillStyle = INK;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}m`, sx, groundY + 34);
    }

    // Live vector comic landmarks scrolling past!
    for (const lm of LANDMARKS) {
      if (lm.distance === 0) continue;
      const sx = riderX + (lm.distance - st.distance) * pxPerMeter;
      if (sx < -130 || sx > LOGICAL_WIDTH + 130) continue;
      if (lm.aerial) {
        const sy = lm.id === 'airliner' ? 245 : 195;
        drawLandmark(ctx, lm.id, sx, sy, 0.95);
      } else {
        drawLandmark(ctx, lm.id, sx, groundY, 0.92);
      }
    }
    ctx.restore();

    // Trajectory contrail behind vehicle
    ctx.save();
    ctx.strokeStyle = st.rocketFxTimer > 0 ? 'rgba(0, 245, 255, 0.7)' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = st.rocketFxTimer > 0 ? 10 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(riderX - 24, riderY + 6);
    ctx.quadraticCurveTo(riderX - 95, riderY + 28 + st.vy * 0.2, riderX - 165, riderY + 52 + st.vy * 0.45);
    ctx.stroke();
    ctx.restore();

    // Vehicle & rider sprite
    const scale = st.altitude > 40 ? 0.78 : 0.88;
    drawVehicleAndRider(ctx, st.characterId, st.vehicleId, {
      x: riderX,
      y: riderY,
      scale,
      angle: st.pitch,
      energy: Math.min(1, st.vx / 110),
      time,
      isCrashed: st.isCrashed,
      rocketFlame: st.rocketFxTimer > 0,
    });
  }

  function drawSpeedLines(intensity) {
    if (intensity <= 0.2) return;
    ctx.save();
    ctx.translate(LOGICAL_WIDTH * 0.44, LOGICAL_HEIGHT * 0.45);
    ctx.strokeStyle = `rgba(26, 26, 46, ${Math.min(0.45, (intensity - 0.2) * 0.45)})`;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + time * 2.4;
      const r1 = 148 + (i % 3) * 20;
      const r2 = 360;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFxAndBanner(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - s.life / s.maxLife;
      const r = lerp(s.r, s.maxR, p);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 10 * (1 - p) + 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 150 * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      ctx.save();
      ctx.translate(pop.x, pop.y);
      ctx.rotate(pop.rot);
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.5);
      ctx.font = `900 ${pop.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }

    if (banner) {
      banner.life -= dt;
      if (banner.life <= 0) {
        banner = null;
      } else {
        const enter = Math.min(1, (banner.maxLife - banner.life) * 6);
        const exit = Math.min(1, banner.life * 4);
        const alpha = Math.min(enter, exit);
        const bx = (LOGICAL_WIDTH - 68) / 2 + 8;
        const by = 152 - (1 - enter) * 24;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(bx, by);
        ctx.rotate(-0.03);
        ctx.fillStyle = '#FFE135';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-135, -30, 270, 56, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FF3D5A';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(banner.title, 0, -6);
        ctx.fillStyle = INK;
        ctx.font = '900 15px system-ui, sans-serif';
        ctx.fillText(banner.subtitle, 0, 16);
        ctx.restore();
      }
    }
  }

  function render(st, dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    time += safeDt;
    shake = Math.max(0, shake - safeDt * 24);

    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    const inFlight =
      st.state === STATES.FLIGHT ||
      st.state === STATES.BOUNCE_ROLL ||
      st.state === STATES.RESULT;

    drawSkyAndBackdrop(
      ctx,
      LOGICAL_WIDTH,
      LOGICAL_HEIGHT,
      inFlight ? st.visualAltitude : 0,
      inFlight ? st.isLunar : false,
      inFlight ? st.distance * 2.4 : time * 14,
      time
    );

    if (!inFlight) {
      // Teaser moon & plane on title/pedal sky
      ctx.save();
      ctx.translate(335, 218);
      ctx.fillStyle = '#FFF7D6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawTitleOrPedalRamp(st);
      if (st.state === STATES.PEDAL) {
        drawSpeedLines(st.speedRatio);
      }
    } else {
      drawFlightWorld(st);
      drawSpeedLines(st.rocketFxTimer > 0 ? 1.1 : Math.min(0.95, st.vx / 135));
    }

    drawFxAndBanner(safeDt);
    ctx.restore();
  }

  return {
    resize,
    render,
    spawnTapFx,
    spawnBurstFx,
    triggerLandmarkBanner,
    clearFx,
  };
}
