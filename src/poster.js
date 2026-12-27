import { GAME_TITLE, getCharacterById, getVehicleById } from './config.js';
import { drawSkyAndBackdrop, drawLandmark, drawVehicleAndRider } from './renderer.js';

const POSTER_INK = '#1A1A2E';

function ratingBadgeText(rating) {
  if (rating === 'PERFECT') return '完美起跳 PERFECT';
  if (rating === 'GREAT') return '优秀起跳 GREAT';
  if (rating === 'EARLY') return '抬头太早 · 翻车';
  if (rating === 'LATE') return '起跳太晚 · 翻车';
  return '忘起跳 · 脸刹翻车';
}

export function generateResultPosterDataUrl(summary, { isNewRecord = false, snapshotCanvas = null } = {}) {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Vibrant comic poster background
  ctx.fillStyle = '#FFE135';
  ctx.fillRect(0, 0, W, H);

  // Subtle halftone dots
  ctx.fillStyle = 'rgba(26, 26, 46, 0.06)';
  for (let y = 24; y < H; y += 32) {
    for (let x = 24; x < W; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer comic card frame
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = POSTER_INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(32, 36, W - 64, H - 72, 34);
  ctx.fill();
  ctx.stroke();

  // Top Guinness Ribbon
  ctx.save();
  ctx.translate(W / 2, 108);
  ctx.rotate(-0.025);
  ctx.fillStyle = '#FF3D5A';
  ctx.strokeStyle = POSTER_INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-270, -34, 540, 68, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ 3D 第一视角飞坡认证 ★', 0, 11);
  ctx.restore();

  // Snapshot Box (real live 3D WebGL FPV frame!)
  const boxX = 64;
  const boxY = 174;
  const boxW = W - 128;
  const boxH = 440;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 24);
  ctx.clip();

  if (snapshotCanvas && snapshotCanvas.width > 0 && snapshotCanvas.height > 0) {
    // Center-crop 9:16 3D canvas nicely into boxW x boxH
    const srcRatio = snapshotCanvas.width / snapshotCanvas.height;
    const dstRatio = boxW / boxH;
    let sw = snapshotCanvas.width;
    let sh = snapshotCanvas.height;
    let sx = 0;
    let sy = 0;
    if (srcRatio > dstRatio) {
      sw = sh * dstRatio;
      sx = (snapshotCanvas.width - sw) / 2;
    } else {
      sh = sw / dstRatio;
      sy = (snapshotCanvas.height - sh) * 0.42;
    }
    ctx.drawImage(snapshotCanvas, sx, sy, sw, sh, boxX, boxY, boxW, boxH);
  } else {
    const visAlt = summary.isLunar ? 2600 : Math.min(2400, summary.distance * 1.15);
    drawSkyAndBackdrop(ctx, boxW, boxH, visAlt, summary.isLunar, summary.distance, 1.2);
    const gY = boxY + boxH - 86;
    ctx.fillStyle = summary.isLunar ? '#CBD5E1' : '#52D669';
    ctx.fillRect(boxX, gY, boxW, 90);
    const lm = summary.landmark;
    drawLandmark(ctx, lm.id, boxX + boxW * 0.72, lm.aerial ? boxY + 145 : gY, 1.35);
    drawVehicleAndRider(ctx, summary.characterId, summary.vehicleId, {
      x: boxX + boxW * 0.34,
      y: summary.isCrashed ? gY - 72 : boxY + boxH * 0.46,
      scale: 1.35,
      angle: summary.isCrashed ? 2.55 : -0.32,
      energy: 0.9,
      time: 1.5,
      isCrashed: summary.isCrashed,
      rocketFlame: summary.rocketFired,
    });
  }

  // Landmark tag pill inside top-left of snapshot
  const lm = summary.landmark;
  ctx.fillStyle = '#FFE135';
  ctx.strokeStyle = POSTER_INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(boxX + 18, boxY + 18, 250, 44, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = POSTER_INK;
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`打卡：${lm.name}`, boxX + 34, boxY + 47);
  ctx.restore();

  // Stroke around snapshot box
  ctx.strokeStyle = POSTER_INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 24);
  ctx.stroke();

  // Huge distance readout
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 108px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = POSTER_INK;
  const distText = `${summary.distance.toFixed(1)} 米`;
  ctx.strokeText(distText, W / 2, 742);
  ctx.fillStyle = '#FF3D5A';
  ctx.fillText(distText, W / 2, 742);
  ctx.restore();

  // New Record Stamp
  if (isNewRecord) {
    ctx.save();
    ctx.translate(W - 148, 650);
    ctx.rotate(0.2);
    ctx.fillStyle = '#FFE135';
    ctx.strokeStyle = '#FF3D5A';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-84, -26, 168, 52, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF3D5A';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('新纪录!', 0, 10);
    ctx.restore();
  }

  // Hilarious dynamic comic title plaque
  ctx.fillStyle = '#1A1A2E';
  ctx.beginPath();
  ctx.roundRect(64, 782, W - 128, 86, 20);
  ctx.fill();
  ctx.fillStyle = '#FFE135';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`「${summary.title}」`, W / 2, 836);

  // 2x2 Stats Grid
  const charInfo = getCharacterById(summary.characterId);
  const vehInfo = getVehicleById(summary.vehicleId);
  const cards = [
    ['车手 × 座驾', `${charInfo.name} · ${vehInfo.name}`],
    ['起跳表现', ratingBadgeText(summary.launchRating)],
    ['5 秒狂蹬手速', `${summary.tapCount} 次点击`],
    ['全网腿王排行', `超越 ${summary.percentile}% 网友`],
  ];

  cards.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 64 + col * 304;
    const cy = 898 + row * 108;
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = POSTER_INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx, cy, 288, 90, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748B';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, cx + 20, cy + 34);
    ctx.fillStyle = POSTER_INK;
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(val, cx + 20, cy + 70);
  });

  // Bottom Viral Share Callout
  ctx.fillStyle = '#FFE135';
  ctx.strokeStyle = POSTER_INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(64, 1126, W - 128, 84, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = POSTER_INK;
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`《${GAME_TITLE}》 · 抖音小站热玩`, W / 2, 1164);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('不服来战！评论区晒图看看谁先上月球 🚀', W / 2, 1196);

  return canvas.toDataURL('image/png');
}
