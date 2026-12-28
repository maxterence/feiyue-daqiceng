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

// Preload all 10 high-DPI transparent PNG sprites (zero WebP!)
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
  return `rgb(${Math.round(lerp(ar, br, k))}, ${Math.round(lerp(ag, bg, k))}, ${Math.round(lerp(ab, bb, k))})`;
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
    botCol = lerpHex('#CCF4FF', '#FFF08A', t);
  } else if (alt < 1500) {
    const t = (alt - 600) / 900;
    topCol = lerpHex('#FF5E5B', '#1B1448', t);
    midCol = lerpHex('#FFA93A', '#59287A', t);
    botCol = lerpHex('#FFF08A', '#FF7E5F', t);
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
  ctx.fillRect(-600, -600, w + 1200, h + 1200);

  // Rotating comic sunburst rays at lower altitudes
  if (alt < 1200) {
    const rayAlpha = (1 - alt / 1200) * 0.14;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.42);
    ctx.rotate(time * 0.06);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = `rgba(255,255,255,${rayAlpha})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-w * 0.055, -h * 0.88);
      ctx.lineTo(w * 0.055, -h * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Twinkling stars + occasional shooting comet in stratosphere/space
  if (alt > 900 || isLunar) {
    const starAlpha = isLunar ? 0.96 : Math.min(1, (alt - 900) / 850);
    ctx.save();
    for (let i = 0; i < 48; i++) {
      const sx = (((i * 97.3 - scrollX * (0.14 + (i % 3) * 0.08)) % w) + w) % w;
      const sy = (i * 53.7) % (h * 0.72);
      const tw = 0.5 + 0.5 * Math.sin(time * 3.8 + i * 1.9);
      ctx.globalAlpha = starAlpha * tw;
      ctx.fillStyle = i % 5 === 0 ? '#FFE135' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 2.5 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Distant Earth curvature glow when soaring in space
  if (alt > 1700 && !isLunar) {
    const earthAlpha = Math.min(1, (alt - 1700) / 700);
    ctx.save();
    ctx.globalAlpha = earthAlpha * 0.88;
    const eGrad = ctx.createRadialGradient(w * 0.5, h * 1.5, w * 0.82, w * 0.5, h * 1.5, w * 1.18);
    eGrad.addColorStop(0, '#0284C7');
    eGrad.addColorStop(0.86, '#38BDF8');
    eGrad.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = eGrad;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 1.5, w * 1.18, Math.PI * 1.1, Math.PI * 1.9);
    ctx.fill();
    ctx.restore();
  }

  // Drifting comic clouds (back layer)
  if (alt < 1550 && !isLunar) {
    const cloudAlpha = alt < 1050 ? 0.96 : Math.max(0, 1 - (alt - 1050) / 500);
    ctx.save();
    ctx.globalAlpha = cloudAlpha;
    for (let i = 0; i < 6; i++) {
      const span = w + 180;
      const cx = ((((i * 135 + 40 - scrollX * (0.28 + (i % 2) * 0.16)) % span) + span) % span) - 90;
      const cy = h * (0.14 + (i % 3) * 0.11) + Math.min(180, alt * 0.12);
      drawComicCloud(ctx, cx, cy, 0.62 + (i % 2) * 0.25);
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
  ctx.arc(-26, 6, 17, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(-5, -8, 22, Math.PI, Math.PI * 1.95);
  ctx.arc(22, -2, 18, Math.PI * 1.2, Math.PI * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawParallaxWorldLayers(ctx, w, groundY, scrollX, alt, isLunar) {
  if (isLunar || alt > 1800) return;
  const fade = alt < 1100 ? 1 : Math.max(0, 1 - (alt - 1100) / 700);
  const sink = Math.min(180, alt * 0.14);

  ctx.save();
  ctx.globalAlpha = fade;

  // 1. Far misty blue mountains
  ctx.fillStyle = '#60C3F0';
  ctx.beginPath();
  ctx.moveTo(-600, groundY + sink);
  const mSpan = 190;
  const mOff = ((scrollX * 0.08) % mSpan + mSpan) % mSpan;
  for (let x = -mOff - 600; x <= w + 600; x += mSpan) {
    ctx.quadraticCurveTo(x + mSpan * 0.25, groundY - 112 + sink, x + mSpan * 0.5, groundY - 48 + sink);
    ctx.quadraticCurveTo(x + mSpan * 0.78, groundY - 138 + sink, x + mSpan, groundY - 36 + sink);
  }
  ctx.lineTo(w + 600, groundY + 600);
  ctx.lineTo(-600, groundY + 600);
  ctx.closePath();
  ctx.fill();

  // 2. Mid-ground comic city skyline with crisp ink outlines & glowing windows
  const citySpan = 360;
  const cOff = ((scrollX * 0.18) % citySpan + citySpan) % citySpan;
  const buildings = [
    [10, 88, 38, '#7DD3FC'],
    [54, 128, 34, '#38BDF8'],
    [94, 72, 44, '#93C5FD'],
    [146, 146, 36, '#60A5FA'],
    [190, 96, 42, '#7DD3FC'],
    [240, 118, 34, '#38BDF8'],
    [282, 82, 46, '#93C5FD'],
    [332, 108, 28, '#60A5FA'],
  ];
  for (let base = -cOff - citySpan * 2; base <= w + citySpan * 2; base += citySpan) {
    for (const [bx, bh, bw, col] of buildings) {
      const rx = base + bx;
      if (rx + bw < -520 || rx > w + 520) continue;
      const ry = groundY - bh + sink;
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillRect(rx, ry, bw, bh + 400);
      ctx.strokeRect(rx, ry, bw, bh + 400);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let wy = ry + 10; wy < groundY + sink - 8; wy += 18) {
        for (let wx = rx + 6; wx < rx + bw - 8; wx += 11) {
          ctx.fillRect(wx, wy, 5, 8);
        }
      }
    }
  }

  // 3. Foreground rolling bright green cartoon hills + little trees
  const hillSpan = 260;
  const hOff = ((scrollX * 0.34) % hillSpan + hillSpan) % hillSpan;
  ctx.fillStyle = '#34D399';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-600, groundY + sink);
  for (let x = -hOff - 600; x <= w + 600; x += hillSpan) {
    ctx.quadraticCurveTo(x + hillSpan * 0.5, groundY - 58 + sink, x + hillSpan, groundY + sink);
  }
  ctx.lineTo(w + 600, groundY + 600);
  ctx.lineTo(-600, groundY + 600);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Roadside comic trees passing fast for exhilarating speed perception!
  const treeSpan = 130;
  const tOff = ((scrollX * 0.62) % treeSpan + treeSpan) % treeSpan;
  for (let x = -tOff - 520; x <= w + 520; x += treeSpan) {
    const ty = groundY + sink;
    ctx.fillStyle = '#92400E';
    ctx.fillRect(x - 3, ty - 26, 6, 26);
    ctx.fillStyle = '#16A34A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, ty - 34, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// All 9 comic vector landmarks (shared by live 2.5D flight world & Guinness result poster!)
export function drawLandmark(ctx, landmarkId, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (landmarkId === 'grass') {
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
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF3D5A';
    ctx.beginPath();
    ctx.moveTo(-40, -8);
    ctx.lineTo(-58, -36);
    ctx.lineTo(-26, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.lineTo(-14, 28);
    ctx.lineTo(24, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    for (let wx = -24; wx <= 28; wx += 11) {
      ctx.beginPath();
      ctx.arc(wx, -2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (landmarkId === 'iss') {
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

  const squash = isCrashed ? 1 : 1 + Math.sin(time * (12 + energy * 30)) * (0.018 + energy * 0.065);
  ctx.scale(scale * squash, scale * (2 - squash));

  // Comic golden aura burst at high speed
  if (energy > 0.32 && !isCrashed) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, (energy - 0.32) * 0.85);
    ctx.fillStyle = '#FFE135';
    ctx.beginPath();
    ctx.ellipse(0, 6, vehicle.drawW * 0.48, vehicle.drawW * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fiery exhaust flame behind rocket bike!
  if (rocketFlame) {
    const fl = 68 + Math.sin(time * 55) * 20;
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
    ctx.fillStyle = vehicle.primary;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-45, -35, 90, 50, 14);
    ctx.fill();
    ctx.stroke();
  }

  // Comic spinning stars when crashed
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
  let trail = [];
  let banner = null;
  let shake = 0;

  // Continuous camera & ramp-transition anchors (zero frame snaps!)
  let lastPedalRx = 160;
  let lastPedalAngle = -0.05;
  let lastApproachScroll = 0;
  let takeoffRampOffset = 185 - 360;
  let takeoffRiderX = 185;
  let takeoffRiderY = 254;
  let takeoffAngle = -0.78;
  let takeoffScroll = 0;
  let bounceSquash = 0;
  let viewScale = 1;
  let viewOffX = 0;
  let viewOffY = 0;
  let viewDpr = 1;
  let currentBestDist = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || window.innerWidth || LOGICAL_WIDTH);
    const cssH = Math.max(1, rect.height || window.innerHeight || LOGICAL_HEIGHT);
    viewDpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * viewDpr);
    canvas.height = Math.round(cssH * viewDpr);
    viewScale = Math.min(cssW / LOGICAL_WIDTH, cssH / LOGICAL_HEIGHT);
    viewOffX = (cssW - LOGICAL_WIDTH * viewScale) / 2;
    viewOffY = (cssH - LOGICAL_HEIGHT * viewScale) / 2;
    ctx.setTransform(
      viewScale * viewDpr,
      0,
      0,
      viewScale * viewDpr,
      viewOffX * viewDpr,
      viewOffY * viewDpr
    );
  }

  function clearFx() {
    particles = [];
    popups = [];
    shockwaves = [];
    trail = [];
    banner = null;
    shake = 0;
    lastPedalRx = 160;
    lastPedalAngle = -0.05;
    lastApproachScroll = 0;
    takeoffRampOffset = 185 - 360;
    takeoffRiderX = 185;
    takeoffRiderY = 254;
    takeoffAngle = -0.78;
    takeoffScroll = 0;
    bounceSquash = 0;
  }

  function triggerBounceSquash() {
    bounceSquash = 1.0;
  }

  function spawnTapFx(x, y, text) {
    shake = Math.min(10, shake + 4.5);
    popups.push({
      x: x + (Math.random() - 0.5) * 76,
      y: y + (Math.random() - 0.5) * 32,
      vy: -88,
      text,
      color: '#FFE135',
      size: 28,
      life: 0.72,
      maxLife: 0.72,
      rot: (Math.random() - 0.5) * 0.3,
    });
    for (let i = 0; i < 12; i++) {
      particles.push({
        x: x - 40 + (Math.random() - 0.5) * 20,
        y: y + 72 + (Math.random() - 0.5) * 16,
        vx: -120 - Math.random() * 155,
        vy: 20 + (Math.random() - 0.5) * 90,
        r: 4 + Math.random() * 7,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#FFE135' : '#FF4D4D',
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.7,
      });
    }
  }

  function spawnBurstFx(x, y, color = '#FFE135', count = 22, bigText = null) {
    shake = 12;
    shockwaves.push({ x, y, r: 16, maxR: 220, color, life: 0.45, maxLife: 0.45 });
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

  function evalRampLocal(t) {
    const p0x = 0;
    const p0y = 512;
    const p1x = 205;
    const p1y = 480;
    const p2x = 360;
    const p2y = 312;
    const u = 1 - t;
    const x = u * u * p0x + 2 * u * t * p1x + t * t * p2x;
    const y = u * u * p0y + 2 * u * t * p1y + t * t * p2y;
    const dx = 2 * u * (p1x - p0x) + 2 * t * (p2x - p1x);
    const dy = 2 * u * (p1y - p0y) + 2 * t * (p2y - p1y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  function drawMegaRamp(offsetX, groundY, isApproaching, inputLocked) {
    ctx.save();
    ctx.translate(offsetX, 0);

    // Mega-ramp steel/timber body (world-anchored)
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.quadraticCurveTo(205, groundY - 32, 360, groundY - 200);
    ctx.lineTo(376, groundY - 190);
    ctx.lineTo(376, groundY + 18);
    ctx.lineTo(0, groundY + 18);
    ctx.closePath();
    ctx.fillStyle = '#FF9F1C';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Diagonal truss struts matching exact curve height
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    for (let x = 56; x <= 338; x += 56) {
      const approxT = x / 360;
      const pt = evalRampLocal(approxT);
      const yTop = pt.y + (groundY - 512) + 8;
      ctx.beginPath();
      ctx.moveTo(x, yTop);
      ctx.lineTo(x, groundY + 16);
      ctx.stroke();
      if (x + 56 <= 376) {
        ctx.beginPath();
        ctx.moveTo(x, yTop + 4);
        ctx.lineTo(x + 56, groundY + 16);
        ctx.stroke();
      }
    }

    // Dark asphalt ramp surface following exact Bezier curve
    ctx.beginPath();
    ctx.moveTo(-12, groundY);
    ctx.quadraticCurveTo(205, groundY - 32, 360, groundY - 200);
    ctx.lineTo(372, groundY - 188);
    ctx.quadraticCurveTo(212, groundY - 18, -4, groundY + 14);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.stroke();

    // Glowing takeoff lip highlight
    const glow = 0.65 + 0.35 * Math.sin(time * 9);
    const lipStart = evalRampLocal(0.78);
    const lipEnd = evalRampLocal(1.0);
    const dy = groundY - 512;
    ctx.save();
    ctx.strokeStyle =
      isApproaching && !inputLocked
        ? `rgba(0, 255, 163, ${glow})`
        : `rgba(255, 225, 53, ${glow})`;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lipStart.x, lipStart.y + dy);
    ctx.lineTo(lipEnd.x, lipEnd.y + dy);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lipStart.x, lipStart.y + dy);
    ctx.lineTo(lipEnd.x, lipEnd.y + dy);
    ctx.stroke();

    // Launch sign bolted above the lip
    ctx.translate(342, groundY - 228);
    ctx.rotate(-0.1);
    ctx.fillStyle = '#FFE135';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-42, -14, 84, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('起跳区 ▲', 0, 2);
    ctx.restore();

    ctx.restore();
  }

  function drawAsphaltRunway(groundY, scroll) {
    ctx.save();
    // Solid green foreground ground
    ctx.fillStyle = '#52D669';
    ctx.fillRect(-600, groundY, LOGICAL_WIDTH + 1200, LOGICAL_HEIGHT - groundY + 600);

    // Flat asphalt approach track
    ctx.fillStyle = '#334155';
    ctx.fillRect(-600, groundY, LOGICAL_WIDTH + 1200, 28);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-600, groundY);
    ctx.lineTo(LOGICAL_WIDTH + 600, groundY);
    ctx.moveTo(-600, groundY + 28);
    ctx.lineTo(LOGICAL_WIDTH + 600, groundY + 28);
    ctx.stroke();

    // Scrolling yellow lane dashes
    const dashW = 38;
    const gap = 34;
    const span = dashW + gap;
    const off = ((scroll % span) + span) % span;
    ctx.fillStyle = '#FFE135';
    for (let x = -off - 600; x < LOGICAL_WIDTH + 600; x += span) {
      ctx.fillRect(x, groundY + 12, dashW, 5);
    }
    ctx.restore();
  }

  function drawTitleOrPedalRamp(st) {
    const groundY = 512;
    const isTitle = st.state === STATES.TITLE;
    const isPedal = st.state === STATES.PEDAL;
    const isApproach =
      st.state === STATES.RAMP_APPROACH || st.state === STATES.LAUNCH_FREEZE;

    // On TITLE, keep world planted so the ramp never drifts over moving scenery!
    let worldScroll = 0;
    if (isPedal) {
      worldScroll = st.wheelAngle * 14;
    } else if (st.state === STATES.RAMP_APPROACH) {
      worldScroll = st.wheelAngle * 14 + st.rampProgress * 360;
      lastApproachScroll = worldScroll;
    } else if (st.state === STATES.LAUNCH_FREEZE) {
      worldScroll = takeoffScroll;
    }

    drawParallaxWorldLayers(ctx, LOGICAL_WIDTH, groundY, worldScroll, 0, false);
    drawAsphaltRunway(groundY, worldScroll);

    let rampOffsetX = 0;
    let rx = 188;
    let ry = 444;
    let angle = 0;

    if (isTitle) {
      // Static hero composition: ramp firmly anchored on the right, bike ready on the slope
      rampOffsetX = 12;
      const pt = evalRampLocal(0.46);
      rx = rampOffsetX + pt.x;
      ry = pt.y - 58;
      angle = pt.angle;
      // Playful village goose fully visible on the left grass watching!
      drawLandmark(ctx, 'goose', 72, groundY + 4 + Math.sin(time * 5) * 2.5, 0.72);
    } else if (isPedal) {
      // Bike sprints horizontally along the flat runway!
      const surge = Math.min(1, st.speedRatio);
      rx = 118 + surge * 58;
      ry = groundY - 62;
      angle = -0.02 - surge * 0.08;
      lastPedalRx = rx;
      lastPedalAngle = angle;

      // Countdown signpost rushes past during pedal phase
      const signSpan = 280;
      const sOff = ((worldScroll % signSpan) + signSpan) % signSpan;
      for (let x = -sOff + signSpan; x < LOGICAL_WIDTH + 60; x += signSpan) {
        ctx.save();
        ctx.fillStyle = '#FFE135';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.fillRect(x - 2, groundY - 46, 4, 46);
        ctx.beginPath();
        ctx.roundRect(x - 28, groundY - 66, 56, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '900 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('前方飞坡▶', x, groundY - 51);
        ctx.restore();
      }

      // Ramp physically rushes in from the right during final 1.1s, arriving EXACTLY at rx!
      const left = Math.max(0, st.pedalTimeLeft ?? 5);
      if (left <= 1.1) {
        const enterT = 1 - left / 1.1;
        rampOffsetX = lerp(LOGICAL_WIDTH + 40, rx, enterT * enterT);
      } else {
        rampOffsetX = LOGICAL_WIDTH + 200;
      }
    } else if (st.state === STATES.RAMP_APPROACH) {
      // Ramp scrolls seamlessly from lastPedalRx to (185 - 360) so bike matches FLIGHT x=185 exactly!
      const p = Math.max(0, Math.min(1, st.rampProgress));
      rampOffsetX = lerp(lastPedalRx, 185 - 360, p);
      const pt = evalRampLocal(p);
      rx = rampOffsetX + pt.x;
      const blendIn = Math.min(1, p / 0.14);
      ry = lerp(groundY - 62, pt.y - 58, blendIn);
      angle = lerp(lastPedalAngle, pt.angle, blendIn);
      takeoffRampOffset = rampOffsetX;
      takeoffRiderX = rx;
      takeoffRiderY = ry;
      takeoffAngle = angle;
      takeoffScroll = lastApproachScroll;
    } else if (st.state === STATES.LAUNCH_FREEZE) {
      // Hold exact frame where player launched for crisp hit-stop feel!
      rampOffsetX = takeoffRampOffset;
      rx = takeoffRiderX;
      ry = takeoffRiderY;
      angle = takeoffAngle;
    }

    if (rampOffsetX < LOGICAL_WIDTH + 60) {
      drawMegaRamp(rampOffsetX, groundY, isApproach, st.inputLocked);
    }

    // Grounded contact shadow directly beneath the tires
    ctx.save();
    ctx.translate(rx + 4, ry + 58);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(26, 26, 46, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawVehicleAndRider(ctx, st.characterId, st.vehicleId, {
      x: rx,
      y: ry,
      scale: 1.0,
      angle,
      energy: isTitle ? 0.06 : st.speedRatio,
      time,
      isCrashed: st.isCrashed,
      rocketFlame: st.vehicleId === 'rocket_bike' && st.speedRatio > 0.4,
    });

    if (st.state === STATES.RAMP_APPROACH) {
      drawTakeoffGauge(ctx, st);
    }
  }

  function drawTakeoffGauge(ctx, st) {
    const barW = 320;
    const barH = 34;
    const bx = (LOGICAL_WIDTH - barW) / 2;
    const by = 548;

    const [g0, g1] = st.greatRange;
    const [p0, p1] = st.perfectRange;
    const inPerfect = st.rampProgress >= p0 && st.rampProgress <= p1;
    const inGreat = !inPerfect && st.rampProgress >= g0 && st.rampProgress <= g1;

    ctx.save();
    // Outer track with dynamic glow when pointer is inside target zones
    if (!st.inputLocked && (inPerfect || inGreat)) {
      ctx.shadowColor = inPerfect ? '#FFE135' : '#22C55E';
      ctx.shadowBlur = 18;
    }
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = !st.inputLocked && inPerfect ? '#FFE135' : !st.inputLocked && inGreat ? '#22C55E' : INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 17);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Green GREAT zone
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(
      bx + Math.max(0, g0) * barW,
      by + 4,
      (Math.min(1, g1) - Math.max(0, g0)) * barW,
      barH - 8
    );

    // Yellow PERFECT zone
    ctx.fillStyle = '#FFE135';
    ctx.fillRect(
      bx + Math.max(0, p0) * barW,
      by + 4,
      (Math.min(1, p1) - Math.max(0, p0)) * barW,
      barH - 8
    );

    // Crisp zone hint labels directly under the bar
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const gMid = bx + ((g0 + g1) / 2) * barW;
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText('▲ 绿区起跳 / 黄区完美 ×1.45', gMid, by + barH + 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('▲ 绿区起跳 / 黄区完美 ×1.45', gMid, by + barH + 18);

    // Pointer cursor
    const cx = bx + st.rampProgress * barW;
    ctx.fillStyle = st.inputLocked ? '#94A3B8' : inPerfect ? '#FFE135' : inGreat ? '#22C55E' : '#FF3D5A';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 7, by - 9, 14, barH + 18, 6);
    ctx.fill();
    ctx.stroke();

    // Clear phase callout above the bar
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    let promptText = '👀 等指针进绿/黄区...';
    let promptColor = '#FFFFFF';
    if (st.inputLocked) {
      promptText = '✋ 停手！看准绿/黄区！';
      promptColor = '#FCA5A5';
    } else if (inPerfect) {
      promptText = '🔥 就是现在！！(完美)';
      promptColor = '#FFE135';
    } else if (inGreat) {
      promptText = '✅ 快拍！！(优秀)';
      promptColor = '#4ADE80';
    }
    ctx.strokeText(promptText, bx + barW / 2, by - 20);
    ctx.fillStyle = promptColor;
    ctx.fillText(promptText, bx + barW / 2, by - 20);
    ctx.restore();
  }

  function drawFlightWorld(st) {
    const pxPerMeter = 6.8;
    const camBlend = Math.min(1, st.distance / 150);
    const groundY = lerp(512, 640, camBlend);
    const riderX = lerp(takeoffRiderX, 185, Math.min(1, st.distance / 28));
    const worldScroll = takeoffScroll + st.distance * pxPerMeter;

    // Continuous vertical height: preserve launch-lip elevation during FLIGHT,
    // then switch to crisp linear bounce height during BOUNCE_ROLL/RESULT (0px seam at altitude=0!)
    let heightAboveGround;
    if (st.state === STATES.FLIGHT) {
      const baseLaunchAlt = 8;
      const launchHeightAboveGround = Math.max(62, 512 - takeoffRiderY);
      if (st.altitude >= baseLaunchAlt) {
        heightAboveGround = Math.min(
          groundY - 96,
          launchHeightAboveGround + Math.pow(st.altitude - baseLaunchAlt, 0.78) * 3.5
        );
      } else {
        const groundFrac = Math.max(0, st.altitude / baseLaunchAlt);
        heightAboveGround = lerp(62, launchHeightAboveGround, groundFrac);
      }
    } else {
      // Crisp, realistic ground bounce (no 10x trampoline magnification!)
      heightAboveGround = 62 + Math.min(180, Math.max(0, st.altitude) * 2.6);
    }
    const riderY = Math.max(96, groundY - heightAboveGround);
    const altDisplay = Math.max(0, heightAboveGround - 62);

    // Cinematic parallax mountains, city skyline & trees behind the ground!
    drawParallaxWorldLayers(ctx, LOGICAL_WIDTH, groundY, worldScroll, st.visualAltitude, st.isLunar);

    // Solid Ground Band (Earth grass -> Moon crater surface at >= 3000m)
    ctx.save();
    ctx.fillStyle = st.isLunar ? '#CBD5E1' : '#52D669';
    ctx.fillRect(-600, groundY, LOGICAL_WIDTH + 1200, LOGICAL_HEIGHT - groundY + 600);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-600, groundY);
    ctx.lineTo(LOGICAL_WIDTH + 600, groundY);
    ctx.stroke();

    // Asphalt racing lane top edge (matches PEDAL runway stripe styling!)
    if (!st.isLunar) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-600, groundY + 2, LOGICAL_WIDTH + 1200, 24);
      const dashW = 38;
      const gap = 34;
      const span = dashW + gap;
      const off = ((worldScroll % span) + span) % span;
      ctx.fillStyle = '#FFE135';
      for (let sx = -off - 600; sx < LOGICAL_WIDTH + 600; sx += span) {
        ctx.fillRect(sx, groundY + 12, dashW, 5);
      }
    }

    // Distance markers every 100m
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
        ctx.fillRect(sx - 2, groundY + 26, 4, 16);
      }
      ctx.fillStyle = INK;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}m`, sx, groundY + 56);
    }

    // Mega-ramp continues scrolling seamlessly off-screen from its exact launch offset!
    if (!st.isLunar && st.distance < 240) {
      const rampOff = takeoffRampOffset - st.distance * pxPerMeter;
      if (rampOff + 400 > -40) {
        drawMegaRamp(rampOff, groundY, false, true);
      }
    }

    // Live vector comic landmarks scrolling smoothly past!
    for (const lm of LANDMARKS) {
      if (lm.distance === 0) continue;
      const sx = riderX + (lm.distance - st.distance) * pxPerMeter;
      if (sx < -130 || sx > LOGICAL_WIDTH + 130) continue;
      if (lm.aerial) {
        const sy = lm.id === 'airliner' ? 240 : 185;
        drawLandmark(ctx, lm.id, sx, sy, 0.96);
      } else {
        drawLandmark(ctx, lm.id, sx, groundY, 0.95);
      }
    }

    // Glowing personal-best vertical line!
    if (currentBestDist > 0) {
      const bx = riderX + (currentBestDist - st.distance) * pxPerMeter;
      if (bx > -80 && bx < LOGICAL_WIDTH + 80) {
        ctx.save();
        ctx.strokeStyle = '#FFE135';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(bx, 64);
        ctx.lineTo(bx, groundY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFE135';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bx - 52, 92, 104, 26, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🏁 纪录 ${Math.round(currentBestDist)}m`, bx, 109);
        ctx.restore();
      }
    }

    // Interactive flying sky encounters (Boba tea / Angry Goose / Lost UFO)!
    if (Array.isArray(st.skyEvents) && st.state === STATES.FLIGHT) {
      for (const se of st.skyEvents) {
        const ex = riderX + (se.distance - st.distance) * pxPerMeter;
        if (ex < -80 || ex > LOGICAL_WIDTH + 100) continue;
        const eAlt = se.altitude >= 8
          ? Math.min(groundY - 108, Math.max(62, 512 - takeoffRiderY) + Math.pow(se.altitude - 8, 0.78) * 3.5)
          : lerp(62, Math.max(62, 512 - takeoffRiderY), Math.max(0, se.altitude / 8));
        const ey = Math.max(104, groundY - eAlt) + Math.sin(time * 5 + se.distance) * 8;
        drawSkyEvent(ctx, se.kind, ex, ey, time);
      }
    }
    ctx.restore();

    // Dynamic ground contact shadow shrinking as you climb skyward!
    const shadowScale = Math.max(0.25, 1.0 - altDisplay / 390);
    ctx.save();
    ctx.fillStyle = `rgba(26, 26, 46, ${0.28 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(riderX, groundY + 10, 62 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Ribbon trail history behind bike
    if (st.state === STATES.FLIGHT || st.state === STATES.BOUNCE_ROLL) {
      trail.push({ x: riderX - 24, y: riderY + 6, color: st.rocketFxTimer > 0 ? '#00F5FF' : '#FFFFFF' });
      if (trail.length > 16) trail.shift();
      for (let i = 0; i < trail.length; i++) {
        trail[i].x -= 8;
      }
      if (trail.length > 2) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const alpha = (i / trail.length) * 0.65;
          ctx.strokeStyle =
            trail[i].color === '#00F5FF'
              ? `rgba(0, 245, 255, ${alpha})`
              : `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = (i / trail.length) * (st.rocketFxTimer > 0 ? 14 : 8);
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Hero high-DPI PNG sprite with chunky bounce squash-and-stretch!
    const sq = bounceSquash > 0 ? Math.sin(bounceSquash * Math.PI) : 0;
    const scale = lerp(0.96, 0.72, Math.min(1, altDisplay / 320));
    ctx.save();
    if (sq > 0.02) {
      ctx.translate(riderX, riderY + 46);
      ctx.scale(1 + sq * 0.28, Math.max(0.68, 1 - sq * 0.26));
      ctx.translate(-riderX, -(riderY + 46));
    }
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
    ctx.restore();

    // Comic sonic boom shock cone when blasting past Mach speed!
    if (st.rocketFxTimer > 0 || (st.state === STATES.FLIGHT && st.vx > 118)) {
      ctx.save();
      ctx.translate(riderX + 46, riderY - 4);
      ctx.rotate(st.pitch);
      ctx.strokeStyle = st.rocketFxTimer > 0 ? 'rgba(0, 245, 255, 0.85)' : 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-42, -52);
      ctx.moveTo(16, 0);
      ctx.lineTo(-42, 52);
      ctx.stroke();
      ctx.restore();
    }

    // Hilarious meme inner-monologue speech bubble following the rider!
    let bubbleText = null;
    if (st.state === STATES.BOUNCE_ROLL) {
      bubbleText = st.isCrashed ? '痛痛痛! 魂还在天上!' : '屁股着陆! 麻了!';
    } else if (st.rocketFxTimer > 0) {
      bubbleText = '马斯克看了连夜删帖!';
    } else if (st.isCrashed && st.state === STATES.FLIGHT) {
      bubbleText = '糟了! 忘了带降落伞!';
    } else if (st.visualAltitude > 1200) {
      bubbleText = '缺氧了但好爽啊!!';
    } else if (st.vy < -32) {
      bubbleText = '等等地面怎么变大了?!';
    } else if (st.vy > 18) {
      bubbleText = st.characterId === 'naiwa' ? '妈妈我在天上呱!!' : '牛顿棺材板压不住了!';
    }
    if (bubbleText && st.state !== STATES.RESULT) {
      drawThoughtBubble(ctx, Math.min(LOGICAL_WIDTH - 102, Math.max(96, riderX + 38)), Math.max(122, riderY - 78), bubbleText);
    }
  }

  function drawSkyEvent(ctx, kind, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Glowing target ring so player can instantly spot interactive pickups!
    const pulse = 1 + Math.sin(t * 8) * 0.1;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = kind === 'ufo' ? '#00F5FF' : kind === 'goose' ? '#FF3D5A' : '#FFE135';
    ctx.beginPath();
    ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;

    if (kind === 'boba') {
      // Milk tea cup with straw & pearls!
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.moveTo(-14, -14);
      ctx.lineTo(14, -14);
      ctx.lineTo(10, 18);
      ctx.lineTo(-10, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF3D5A';
      ctx.fillRect(-3, -28, 6, 15);
      ctx.strokeRect(-3, -28, 6, 15);
      ctx.fillStyle = '#3B1F0B';
      for (const [px, py] of [[-5, 11], [0, 13], [5, 10], [-2, 6]]) {
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeText('+加速!', 0, 31);
      ctx.fillText('+加速!', 0, 31);
    } else if (kind === 'goose') {
      // Flying angry village goose with wings!
      const flap = Math.sin(t * 22) * 10;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 11, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.quadraticCurveTo(-18, -22 + flap, -2, -14 + flap * 0.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF7A00';
      ctx.beginPath();
      ctx.ellipse(-20, -2, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-11, -3, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE135';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeText('踹飞↑', 0, 28);
      ctx.fillText('踹飞↑', 0, 28);
    } else if (kind === 'ufo') {
      // Lost UFO with tractor beam glow!
      ctx.fillStyle = 'rgba(0, 245, 255, 0.25)';
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(12, 8);
      ctx.lineTo(24, 34);
      ctx.lineTo(-24, 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(0, 2, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00F5FF';
      ctx.beginPath();
      ctx.arc(0, -3, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE135';
      for (const lx of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.arc(lx, 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeText('超加速!', 0, -22);
      ctx.fillText('超加速!', 0, -22);
    }

    ctx.restore();
  }

  function drawThoughtBubble(ctx, x, y, text) {
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 9) * 3);
    ctx.font = '900 13px system-ui, sans-serif';
    const padX = 12;
    const tw = Math.max(96, ctx.measureText(text).width + padX * 2);
    const bh = 30;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -bh / 2, tw, bh, 12);
    ctx.fill();
    ctx.stroke();
    // Tiny comic pointer tail
    ctx.beginPath();
    ctx.moveTo(-14, bh / 2 - 2);
    ctx.lineTo(-22, bh / 2 + 10);
    ctx.lineTo(-2, bh / 2 - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 1);
    ctx.restore();
  }

  function drawSpeedLines(intensity) {
    if (intensity <= 0.16) return;
    const k = Math.min(1.4, intensity);
    const count = Math.round(10 + k * 14);
    const speed = 780 + k * 920;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const seed = i * 97.13;
      const laneY = ((seed * 3.7) % (LOGICAL_HEIGHT - 120)) + 48;
      const len = 58 + (i % 4) * 34 + k * 48;
      const span = LOGICAL_WIDTH + len + 180;
      const x = LOGICAL_WIDTH + 60 - (((time * speed + seed * 19) % span) + span) % span;
      const alpha = Math.min(0.68, (k - 0.12) * (0.28 + (i % 3) * 0.12));
      ctx.strokeStyle =
        k > 1.0 && i % 2 === 0
          ? `rgba(0, 245, 255, ${alpha})`
          : i % 3 === 0
            ? `rgba(255, 255, 255, ${alpha})`
            : `rgba(26, 26, 46, ${alpha * 0.36})`;
      ctx.lineWidth = i % 3 === 0 ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.moveTo(x, laneY);
      ctx.lineTo(x + len, laneY);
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
      if (banner.life <= 0) banner = null;
      else {
        const enter = Math.min(1, (banner.maxLife - banner.life) * 6);
        const exit = Math.min(1, banner.life * 4);
        const alpha = Math.min(enter, exit);
        const bx = LOGICAL_WIDTH / 2;
        const by = 166 - (1 - enter) * 24;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(bx, by);
        ctx.rotate(-0.025);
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

  function render(st, dt, bestDist = 0) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    time += safeDt;
    currentBestDist = Number(bestDist) || 0;
    shake = Math.max(0, shake - safeDt * 24);
    bounceSquash = Math.max(0, bounceSquash - safeDt * 5.2);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(
      viewScale * viewDpr,
      0,
      0,
      viewScale * viewDpr,
      viewOffX * viewDpr,
      viewOffY * viewDpr
    );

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
      inFlight ? takeoffScroll + st.distance * 6.8 : time * 14,
      time
    );

    if (!inFlight) {
      // Iconic glowing Moon teasing from upper right
      ctx.save();
      ctx.translate(342, 224);
      ctx.fillStyle = '#FFF7D6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EAD89C';
      ctx.beginPath();
      ctx.arc(-7, -5, 5, 0, Math.PI * 2);
      ctx.arc(8, 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawTitleOrPedalRamp(st);
      if (st.state === STATES.PEDAL) {
        drawSpeedLines(st.speedRatio);
      }
    } else {
      drawFlightWorld(st);
      drawSpeedLines(st.rocketFxTimer > 0 ? 1.35 : Math.min(1.05, st.vx / 75));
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
    triggerBounceSquash,
    clearFx,
  };
}
