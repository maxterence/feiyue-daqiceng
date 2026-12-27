import * as THREE from 'three';
import {
  LANDMARKS,
  LUNAR_TRANSITION_DISTANCE,
  getVehicleById,
  getSpriteKey,
} from './config.js';
import { STATES } from './physics.js';
import { SPRITE_DATA_URIS } from './sprites.js';

const SCALE_Z = 1.45; // world units per meter along -Z
const RAMP_LENGTH = 90;
const RAMP_WIDTH = 11.5;

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpColor(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return c1.clone().lerp(c2, k);
}

function makeCanvasTexture(width, height, drawFn, { repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

function rampYAt(distFromStart) {
  // Smooth dramatic ski-jump / mega-ramp curve rising steeply toward the lip
  const t = Math.max(0, Math.min(1, distFromStart / RAMP_LENGTH));
  return 2.5 + Math.pow(t, 2.15) * 28.0;
}

function rampSlopeAngle(distFromStart) {
  const eps = 0.5;
  const y0 = rampYAt(Math.max(0, distFromStart - eps));
  const y1 = rampYAt(Math.min(RAMP_LENGTH, distFromStart + eps));
  return Math.atan2(y1 - y0, eps * 2);
}

function buildTextSprite(text, bg, fg = '#1A1A2E', width = 256, height = 84) {
  const tex = makeCanvasTexture(width, height, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#1A1A2E';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(width / 26, height / 26, 1);
  return sp;
}

function createLandmark3D(landmark) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1a2e });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xff3d5a });
  const yellowMat = new THREE.MeshLambertMaterial({ color: 0xffe135 });
  const orangeMat = new THREE.MeshLambertMaterial({ color: 0xff7a00 });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x2563eb });
  const skyBlueMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const greyMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const greenMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });

  if (landmark.id === 'goose') {
    // Giant hilarious 3D village goose waving right beside the track!
    const body = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), whiteMat);
    body.scale.set(1.0, 0.85, 1.3);
    body.position.set(10, 4.0, 0);
    g.add(body);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 9.5, 12), whiteMat);
    neck.position.set(10, 9.5, 2.2);
    neck.rotation.x = -0.25;
    g.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 12), whiteMat);
    head.position.set(10, 14.2, 3.2);
    g.add(head);

    const beak = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 2.8), orangeMat);
    beak.position.set(10, 13.8, 5.1);
    g.add(beak);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), darkMat);
    eyeL.position.set(9.1, 14.6, 4.5);
    const eyeR = eyeL.clone();
    eyeR.position.x = 10.9;
    g.add(eyeL, eyeR);

    const sign = buildTextSprite('⚠ 村口大鹅 100m', '#FFE135', '#1A1A2E', 320, 84);
    sign.position.set(10, 20.5, 2);
    g.add(sign);

    // Mirror tiny goose on left waving wings
    const leftGoose = body.clone();
    leftGoose.scale.set(0.65, 0.6, 0.85);
    leftGoose.position.set(-12, 2.8, 4);
    g.add(leftGoose);
  } else if (landmark.id === 'guard_booth') {
    const booth = new THREE.Mesh(new THREE.BoxGeometry(9, 10, 9), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
    booth.position.set(-14, 5, 0);
    g.add(booth);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.8, 11.5), blueMat);
    roof.position.set(-14, 10.8, 0);
    g.add(roof);

    const win = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, 9.3), skyBlueMat);
    win.position.set(-14, 6.2, 0);
    g.add(win);

    // Barrier pole lifted halfway across the track!
    const polePivot = new THREE.Group();
    polePivot.position.set(-8.5, 3.4, 0);
    polePivot.rotation.z = 0.42;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(20, 0.9, 0.9), redMat);
    pole.position.set(10, 0, 0);
    polePivot.add(pole);
    for (let i = 0; i < 4; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.0), whiteMat);
      stripe.position.set(3 + i * 4.5, 0, 0);
      polePivot.add(stripe);
    }
    g.add(polePivot);

    const sign = buildTextSprite('保安亭 250m', '#2563EB', '#FFFFFF', 280, 80);
    sign.position.set(-14, 16.5, 0);
    g.add(sign);
  } else if (landmark.id === 'etc_gate') {
    // Huge green highway ETC gantry spanning right over your flight!
    const legL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 26, 2.6), greyMat);
    legL.position.set(-18, 13, 0);
    const legR = legL.clone();
    legR.position.x = 18;
    g.add(legL, legR);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(40, 6.2, 3.2), greenMat);
    beam.position.set(0, 24.5, 0);
    g.add(beam);

    const label = buildTextSprite('ETC 免密飞过 500m', '#16A34A', '#FFFFFF', 420, 88);
    label.scale.set(22, 4.8, 1);
    label.position.set(0, 24.5, 2.2);
    g.add(label);
  } else if (landmark.id === 'sea_bridge') {
    // Twin towering red suspension bridge pylons + ocean ribbon below
    const pylonGeo = new THREE.BoxGeometry(4.2, 68, 4.2);
    const pL = new THREE.Mesh(pylonGeo, redMat);
    pL.position.set(-22, 34, 0);
    const pR = pL.clone();
    pR.position.x = 22;
    g.add(pL, pR);

    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(46, 3.5, 3.5), redMat);
    cross1.position.set(0, 48, 0);
    const cross2 = cross1.clone();
    cross2.position.y = 26;
    g.add(cross1, cross2);

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 120),
      new THREE.MeshLambertMaterial({ color: 0x0ea5e9 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, 0.25, 0);
    g.add(sea);

    const label = buildTextSprite('跨海大桥 800m', '#EF4444', '#FFFFFF', 320, 84);
    label.scale.set(20, 5.2, 1);
    label.position.set(0, 58, 0);
    g.add(label);
  } else if (landmark.id === 'skyscraper') {
    const heights = [75, 98, 66, 88];
    const xs = [-36, -18, 20, 38];
    heights.forEach((h, i) => {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(13, h, 13),
        new THREE.MeshLambertMaterial({ color: i % 2 === 0 ? 0x0284c7 : 0x38bdf8 })
      );
      b.position.set(xs[i], h / 2, (i % 2) * 8 - 4);
      g.add(b);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.7, 16, 8), greyMat);
      spire.position.set(xs[i], h + 8, (i % 2) * 8 - 4);
      g.add(spire);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 10), redMat);
      beacon.position.set(xs[i], h + 16, (i % 2) * 8 - 4);
      g.add(beacon);
    });
    const label = buildTextSprite('摩天大楼 1200m', '#0284C7', '#FFFFFF', 340, 84);
    label.scale.set(22, 5.4, 1);
    label.position.set(0, 88, 0);
    g.add(label);
  } else if (landmark.id === 'airliner') {
    // Detailed commercial jetliner cruising high across your view!
    const jet = new THREE.Group();
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 26, 16), whiteMat);
    fuse.rotation.z = Math.PI / 2;
    jet.add(fuse);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 12), whiteMat);
    nose.position.set(13, 0, 0);
    jet.add(nose);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7, 0.7, 30), greyMat);
    wing.position.set(1, -0.5, 0);
    jet.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(5, 7, 0.8), redMat);
    tail.position.set(-10.5, 3.5, 0);
    jet.add(tail);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(24, 0.9, 5.3), skyBlueMat);
    jet.add(stripe);
    jet.position.set(0, 0, 0);
    jet.rotation.y = 0.25;
    g.add(jet);

    const label = buildTextSprite('民航航线 1800m', '#FFFFFF', '#1A1A2E', 340, 84);
    label.scale.set(22, 5.4, 1);
    label.position.set(0, 12, 0);
    g.add(label);
  } else if (landmark.id === 'iss') {
    // Glowing ISS with golden solar arrays
    const solarMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b, emissive: 0x553300 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 24, 14), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
    core.rotation.z = Math.PI / 2;
    g.add(core);
    const truss = new THREE.Mesh(new THREE.BoxGeometry(44, 1.4, 1.4), greyMat);
    g.add(truss);
    [-19, -11, 11, 19].forEach((px) => {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 16, 0.4), solarMat);
      p1.position.set(px, 9.5, 0);
      const p2 = p1.clone();
      p2.position.y = -9.5;
      g.add(p1, p2);
    });
    const label = buildTextSprite('国际空间站 2500m', '#F59E0B', '#1A1A2E', 360, 84);
    label.scale.set(24, 5.6, 1);
    label.position.set(0, 22, 0);
    g.add(label);
  } else if (landmark.id === 'moon_crater') {
    // Lunar crater + planted red flag
    const crater = new THREE.Mesh(
      new THREE.TorusGeometry(16, 2.8, 10, 28),
      new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
    );
    crater.rotation.x = Math.PI / 2;
    crater.position.set(0, 0.6, 0);
    g.add(crater);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 24, 10), whiteMat);
    pole.position.set(8, 12, 0);
    g.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(10, 6.2, 0.5), redMat);
    flag.position.set(13, 21, 0);
    g.add(flag);
    const label = buildTextSprite('🌙 月球打卡 3500m', '#FFE135', '#1A1A2E', 380, 88);
    label.scale.set(24, 5.6, 1);
    label.position.set(8, 29, 0);
    g.add(label);
  }

  return g;
}

function buildHandlebarCockpit(vehicleId, spriteTex) {
  const root = new THREE.Group();
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.28 });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xff3d5a });
  const yellowMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x1e88e5 });
  const tealMat = new THREE.MeshLambertMaterial({ color: 0x1e6f50 });

  // Mascot sticker/bobblehead sprite mounted on stem (updated on character switch!)
  const mascotMat = new THREE.SpriteMaterial({
    map: spriteTex || null,
    transparent: true,
    depthTest: false,
  });
  const mascot = new THREE.Sprite(mascotMat);
  mascot.name = 'mascot';
  mascot.scale.set(0.56, 0.56, 1);
  mascot.position.set(0, -0.34, -1.18);
  mascot.renderOrder = 20;

  if (vehicleId === 'yellow_bike') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.38, 12), yellowMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.52, -1.05);
    root.add(bar);

    const gripGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.26, 12);
    const gripL = new THREE.Mesh(gripGeo, darkMat);
    gripL.rotation.z = Math.PI / 2;
    gripL.position.set(-0.62, -0.52, -1.05);
    const gripR = gripL.clone();
    gripR.position.x = 0.62;
    root.add(gripL, gripR);

    // Chrome bell
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), chromeMat);
    bell.position.set(-0.36, -0.44, -1.04);
    root.add(bell);

    // Yellow front wire basket + sloshing boba milk tea!
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.4), yellowMat);
    basket.position.set(0, -0.68, -1.42);
    const basketWire = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.32, 0.42),
      new THREE.MeshBasicMaterial({ color: 0x1a1a2e, wireframe: true })
    );
    basketWire.position.copy(basket.position);
    root.add(basket, basketWire);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.075, 0.26, 12),
      new THREE.MeshLambertMaterial({ color: 0xd9a07a })
    );
    cup.position.set(0.14, -0.47, -1.42);
    cup.rotation.z = -0.1;
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), redMat);
    straw.position.set(0.17, -0.32, -1.42);
    straw.rotation.z = -0.18;
    root.add(cup, straw);

    mascot.position.set(-0.08, -0.4, -1.26);
    mascot.scale.set(0.46, 0.46, 1);
  } else if (vehicleId === 'vintage_28') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.48, 12), tealMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.5, -1.05);
    root.add(bar);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.38, 10), chromeMat);
    stem.position.set(0, -0.68, -1.1);
    root.add(stem);

    const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 14), chromeMat);
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, -0.68, -1.32);
    root.add(headlight);

    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 14),
      new THREE.MeshBasicMaterial({ color: 0xfff7b2 })
    );
    lens.position.set(0, -0.68, -1.41);
    lens.rotation.y = Math.PI;
    root.add(lens);

    mascot.position.set(0, -0.38, -1.22);
    mascot.scale.set(0.48, 0.48, 1);
  } else if (vehicleId === 'shopping_cart') {
    // Looking straight over the red shopping cart handle & chrome wire cage!
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.42, 12), redMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, -0.46, -0.96);
    root.add(handle);

    const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 10), chromeMat);
    railL.rotation.x = Math.PI / 2;
    railL.position.set(-0.62, -0.56, -1.35);
    const railR = railL.clone();
    railR.position.x = 0.62;
    root.add(railL, railR);

    const frontGrate = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.34, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, wireframe: true })
    );
    frontGrate.position.set(0, -0.66, -1.72);
    root.add(frontGrate);

    mascot.position.set(0.2, -0.46, -1.35);
    mascot.scale.set(0.46, 0.46, 1);
  } else if (vehicleId === 'delivery_ebike') {
    // Chunky delivery scooter dash + glowing screen + bunny ears peeking!
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.42, 0.36), blueMat);
    fairing.position.set(0, -0.62, -1.16);
    root.add(fairing);

    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    dash.position.set(0, -0.48, -0.97);
    root.add(dash);

    const screenGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screenGlow.position.set(0, -0.48, -0.965);
    root.add(screenGlow);

    // Floppy yellow bunny ears peeking right above visor edge!
    const earGeo = new THREE.CapsuleGeometry(0.055, 0.24, 8, 10);
    const earL = new THREE.Mesh(earGeo, yellowMat);
    earL.position.set(-0.4, 0.66, -0.95);
    earL.rotation.z = 0.25;
    const earR = new THREE.Mesh(earGeo, yellowMat);
    earR.position.set(0.4, 0.66, -0.95);
    earR.rotation.z = -0.25;
    root.add(earL, earR);

    mascot.position.set(0, -0.32, -1.15);
    mascot.scale.set(0.48, 0.48, 1);
  } else if (vehicleId === 'rocket_bike') {
    // Red racing bars + twin gauges + glowing boost lamps!
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.44, 12), redMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, -0.5, -1.04);
    root.add(bar);

    const gaugeGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16);
    const gL = new THREE.Mesh(gaugeGeo, darkMat);
    gL.rotation.x = Math.PI / 2 - 0.3;
    gL.position.set(-0.22, -0.42, -1.1);
    const gR = gL.clone();
    gR.position.x = 0.22;
    root.add(gL, gR);

    const glowL = new THREE.Mesh(
      new THREE.CircleGeometry(0.072, 14),
      new THREE.MeshBasicMaterial({ color: 0x00f5ff })
    );
    glowL.position.set(-0.22, -0.42, -1.055);
    const glowR = new THREE.Mesh(
      new THREE.CircleGeometry(0.072, 14),
      new THREE.MeshBasicMaterial({ color: 0xff6b00 })
    );
    glowR.position.set(0.22, -0.42, -1.055);
    root.add(glowL, glowR);

    mascot.position.set(0, -0.32, -1.2);
    mascot.scale.set(0.5, 0.5, 1);
  }

  root.add(mascot);
  return root;
}

export function createRenderer3D(glCanvas, fxCanvas) {
  const fxCtx = fxCanvas.getContext('2d');
  let webglOk = true;
  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true, // Required so Guinness poster captures real 3D frame!
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch {
    webglOk = false;
  }

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color('#38BDF8');
  scene.background = skyColor;
  scene.fog = new THREE.FogExp2('#93E5FF', 0.0018);

  const camera = new THREE.PerspectiveCamera(68, 9 / 16, 0.12, 3600);
  scene.add(camera);

  // Bright comic daylight lighting
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x52d669, 1.25);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff5cc, 1.55);
  sunLight.position.set(40, 120, 60);
  scene.add(sunLight);

  // Ground textures (Earth grass track & Moon cratered surface)
  const grassTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(0, 0, w, h);
      // Alternating mowed grass stripes
      ctx.fillStyle = '#22C55E';
      for (let y = 0; y < h; y += 128) ctx.fillRect(0, y, w, 64);
      // Center asphalt racing lane for exhilarating FPV depth reference
      ctx.fillStyle = '#334155';
      ctx.fillRect(w * 0.36, 0, w * 0.28, h);
      ctx.fillStyle = '#FFE135';
      for (let y = 0; y < h; y += 64) ctx.fillRect(w * 0.49, y + 8, w * 0.02, 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.36, 0, 6, h);
      ctx.fillRect(w * 0.64 - 6, 0, 6, h);
    },
    { repeat: true }
  );
  grassTex.repeat.set(1, 200);

  const moonTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) {
        const cx = (i * 93) % w;
        const cy = (i * 137) % h;
        const r = 18 + (i % 5) * 14;
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 2, Math.PI * 0.9, Math.PI * 1.9);
        ctx.stroke();
      }
    },
    { repeat: true }
  );
  moonTex.repeat.set(6, 200);

  const groundMatEarth = new THREE.MeshLambertMaterial({ map: grassTex });
  const groundMatMoon = new THREE.MeshLambertMaterial({ map: moonTex });

  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(420, 9000), groundMatEarth);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.set(0, 0, -4000);
  scene.add(groundPlane);

  // Build the iconic curved 3D wooden/orange mega-ramp at the start!
  const rampGroup = new THREE.Group();
  const rampTex = makeCanvasTexture(
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      // Glowing chevron launch arrows whipping beneath your front wheel!
      ctx.strokeStyle = '#FFE135';
      ctx.lineWidth = 14;
      for (let y = 32; y < h; y += 96) {
        ctx.beginPath();
        ctx.moveTo(42, y + 36);
        ctx.lineTo(w / 2, y);
        ctx.lineTo(w - 42, y + 36);
        ctx.stroke();
      }
      // Bold orange racing edge rails
      ctx.fillStyle = '#FF7A00';
      ctx.fillRect(0, 0, 22, h);
      ctx.fillRect(w - 22, 0, 22, h);
    },
    { repeat: true }
  );
  rampTex.repeat.set(1, 5);

  const segments = 32;
  const rampVerts = [];
  const rampUvs = [];
  const rampIdx = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const d = t * RAMP_LENGTH;
    const z = -d;
    const y = rampYAt(d);
    rampVerts.push(-RAMP_WIDTH / 2, y, z, RAMP_WIDTH / 2, y, z);
    rampUvs.push(0, t, 1, t);
    if (i < segments) {
      const base = i * 2;
      rampIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const rampGeo = new THREE.BufferGeometry();
  rampGeo.setAttribute('position', new THREE.Float32BufferAttribute(rampVerts, 3));
  rampGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rampUvs, 2));
  rampGeo.setIndex(rampIdx);
  rampGeo.computeVertexNormals();

  const rampMesh = new THREE.Mesh(
    rampGeo,
    new THREE.MeshLambertMaterial({ map: rampTex, side: THREE.DoubleSide })
  );
  rampGroup.add(rampMesh);

  // Glowing golden/green Launch Gate Arch right at the ramp lip!
  const lipY = rampYAt(RAMP_LENGTH);
  const archMat = new THREE.MeshBasicMaterial({ color: 0xffe135 });
  const pillarGeo = new THREE.BoxGeometry(0.9, 10, 0.9);
  const archL = new THREE.Mesh(pillarGeo, archMat);
  archL.position.set(-RAMP_WIDTH / 2, lipY + 4.8, -RAMP_LENGTH);
  const archR = archL.clone();
  archR.position.x = RAMP_WIDTH / 2;
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(RAMP_WIDTH + 1.8, 1.4, 1.4), archMat);
  archTop.position.set(0, lipY + 9.8, -RAMP_LENGTH);
  rampGroup.add(archL, archR, archTop);

  const launchBanner = buildTextSprite('⚡ 起跳门 ▲', '#FFE135', '#1A1A2E', 280, 76);
  launchBanner.scale.set(9.5, 2.6, 1);
  launchBanner.position.set(0, lipY + 11.4, -RAMP_LENGTH);
  rampGroup.add(launchBanner);

  // Ramp side support columns
  const colMat = new THREE.MeshLambertMaterial({ color: 0xff9f1c });
  for (let i = 1; i <= 5; i++) {
    const d = (i / 5) * RAMP_LENGTH;
    const h = rampYAt(d);
    const colGeo = new THREE.BoxGeometry(1.1, h, 1.1);
    const cL = new THREE.Mesh(colGeo, colMat);
    cL.position.set(-RAMP_WIDTH / 2 + 0.6, h / 2, -d);
    const cR = cL.clone();
    cR.position.x = RAMP_WIDTH / 2 - 0.6;
    rampGroup.add(cL, cR);
  }
  scene.add(rampGroup);

  // Fluffy 3D cloud puffs along the ascent!
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.94 });
  for (let i = 0; i < 48; i++) {
    const puff = new THREE.Group();
    const parts = 3 + (i % 2);
    for (let j = 0; j < parts; j++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(7 + (j % 2) * 3, 10, 8), cloudMat);
      m.position.set((j - 1) * 7, (j % 2) * 2, 0);
      puff.add(m);
    }
    const side = i % 2 === 0 ? -1 : 1;
    puff.position.set(
      side * (16 + ((i * 37) % 68)) + (i % 5 === 0 ? -side * 22 : 0),
      35 + ((i * 29) % 210),
      -120 - i * 85
    );
    cloudGroup.add(puff);
  }
  scene.add(cloudGroup);

  // Starfield for stratosphere & space
  const starGeo = new THREE.BufferGeometry();
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 900;
    starPos[i * 3 + 1] = Math.random() * 520 + 60;
    starPos[i * 3 + 2] = -Math.random() * 1400;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 3.5, transparent: true, opacity: 0 });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // Giant glowing Moon ahead on the horizon (always teases the player!)
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(56, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff7d6 })
  );
  scene.add(moonMesh);

  // Place all 9 real 3D landmarks along the flight corridor!
  const landmarkGroups = [];
  for (const lm of LANDMARKS) {
    if (lm.distance === 0) continue;
    const obj = createLandmark3D(lm);
    const zPos = -RAMP_LENGTH - lm.distance * SCALE_Z;
    let yPos = 0;
    if (lm.id === 'airliner') yPos = 128;
    if (lm.id === 'iss') yPos = 195;
    obj.position.set(0, yPos, zPos);
    scene.add(obj);
    landmarkGroups.push({ lm, obj });
  }

  // Sprite texture cache (transparent PNGs only, zero WebP)
  const texLoader = new THREE.TextureLoader();
  const spriteTexCache = {};
  function getSpriteTexture(charId, vehId) {
    const key = getSpriteKey(charId, vehId);
    if (!spriteTexCache[key]) {
      const tex = texLoader.load(SPRITE_DATA_URIS[key]);
      tex.colorSpace = THREE.SRGBColorSpace;
      spriteTexCache[key] = tex;
    }
    return spriteTexCache[key];
  }

  // Active first-person handlebar cockpit attached directly to camera
  let currentCockpitKey = '';
  let cockpit = null;
  function ensureCockpit(characterId, vehicleId) {
    const key = `${characterId}_${vehicleId}`;
    if (key === currentCockpitKey && cockpit) return;
    if (cockpit) {
      camera.remove(cockpit);
    }
    cockpit = buildHandlebarCockpit(vehicleId, getSpriteTexture(characterId, vehicleId));
    camera.add(cockpit);
    currentCockpitKey = key;
  }

  // 2D FX Overlay state
  let time = 0;
  let tapPump = 0;
  let tapSide = 1;
  let shake = 0;
  let flashAlpha = 0;
  let flashColor = '#FFE135';
  let popups = [];
  let banner = null;
  let logicW = 450;
  let logicH = 800;

  function resize() {
    const rect = glCanvas.getBoundingClientRect();
    const w = Math.max(240, rect.width || window.innerWidth);
    const h = Math.max(320, rect.height || window.innerHeight);
    logicW = w;
    logicH = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (renderer) {
      renderer.setSize(w, h, false);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = w * dpr;
    fxCanvas.height = h * dpr;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clearFx() {
    popups = [];
    banner = null;
    shake = 0;
    flashAlpha = 0;
    tapPump = 0;
  }

  function spawnTapFx(x, y, text) {
    tapSide = -tapSide;
    tapPump = 1.0;
    shake = Math.min(0.6, shake + 0.16);
    popups.push({
      x: logicW * (0.28 + Math.random() * 0.44),
      y: logicH * (0.34 + Math.random() * 0.14),
      vy: -78,
      text,
      color: '#FFE135',
      size: 26,
      life: 0.68,
      maxLife: 0.68,
      rot: (Math.random() - 0.5) * 0.28,
    });
  }

  function spawnBurstFx(x, y, color = '#FFE135', count = 20, bigText = null) {
    shake = 0.72;
    flashAlpha = 0.42;
    flashColor = color;
    if (bigText) {
      popups.push({
        x: logicW * 0.5,
        y: logicH * 0.3,
        vy: -36,
        text: bigText,
        color,
        size: 32,
        life: 1.05,
        maxLife: 1.05,
        rot: -0.05,
      });
    }
  }

  function triggerLandmarkBanner(landmark) {
    banner = {
      title: `飞跃 ${landmark.distance}m！`,
      subtitle: landmark.name,
      life: 2.0,
      maxLife: 2.0,
    };
  }

  function updateSkyTheme(visualAlt, isLunar) {
    const cDay = new THREE.Color('#38BDF8');
    const cSunset = new THREE.Color('#FF7A3D');
    const cStrat = new THREE.Color('#2E1065');
    const cSpace = new THREE.Color('#050816');

    const alt = isLunar ? 2600 : Math.max(0, visualAlt);
    let bg;
    if (alt < 600) {
      bg = lerpColor(cDay, cSunset, alt / 600);
    } else if (alt < 1500) {
      bg = lerpColor(cSunset, cStrat, (alt - 600) / 900);
    } else {
      bg = lerpColor(cStrat, cSpace, Math.min(1, (alt - 1500) / 900));
    }
    scene.background.copy(bg);
    scene.fog.color.copy(bg);
    scene.fog.density = isLunar ? 0.0005 : lerp(0.0018, 0.00035, Math.min(1, alt / 2200));

    starMat.opacity = isLunar ? 0.95 : Math.max(0, Math.min(1, (alt - 900) / 900));
    groundPlane.material = isLunar ? groundMatMoon : groundMatEarth;
  }

  function drawOverlayFx(st, dt) {
    fxCtx.clearRect(0, 0, logicW, logicH);

    // Impact flash
    if (flashAlpha > 0.01) {
      fxCtx.save();
      fxCtx.globalAlpha = flashAlpha;
      fxCtx.fillStyle = flashColor;
      fxCtx.fillRect(0, 0, logicW, logicH);
      fxCtx.restore();
    }

    // Radial FPV comic speed lines!
    const speedIntensity =
      st.state === STATES.PEDAL
        ? st.speedRatio
        : st.state === STATES.FLIGHT
          ? st.rocketFxTimer > 0
            ? 1.15
            : Math.min(0.95, st.vx / 135)
          : 0;
    if (speedIntensity > 0.25) {
      const cx = logicW * 0.5;
      const cy = logicH * 0.46;
      const innerR = Math.min(logicW, logicH) * 0.3;
      const outerR = Math.max(logicW, logicH) * 0.78;
      fxCtx.save();
      fxCtx.strokeStyle =
        st.isLunar || st.visualAltitude > 1200
          ? `rgba(255, 255, 255, ${Math.min(0.55, (speedIntensity - 0.25) * 0.55)})`
          : `rgba(26, 26, 46, ${Math.min(0.38, (speedIntensity - 0.25) * 0.42)})`;
      fxCtx.lineWidth = 2.6;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + time * 3.0;
        const jitter = (i % 3) * 18;
        fxCtx.beginPath();
        fxCtx.moveTo(cx + Math.cos(a) * (innerR + jitter), cy + Math.sin(a) * (innerR + jitter));
        fxCtx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
        fxCtx.stroke();
      }
      fxCtx.restore();
    }

    // FPV curved Takeoff Timing Gauge during RAMP_APPROACH!
    if (st.state === STATES.RAMP_APPROACH) {
      const barW = Math.min(280, logicW - 96);
      const barH = 26;
      const bx = (logicW - barW) / 2;
      const by = logicH - 165;
      fxCtx.save();
      fxCtx.fillStyle = '#1E293B';
      fxCtx.strokeStyle = '#1A1A2E';
      fxCtx.lineWidth = 4;
      fxCtx.beginPath();
      fxCtx.roundRect(bx, by, barW, barH, 13);
      fxCtx.fill();
      fxCtx.stroke();

      const [g0, g1] = st.greatRange;
      fxCtx.fillStyle = '#22C55E';
      fxCtx.fillRect(bx + Math.max(0, g0) * barW, by + 3, (Math.min(1, g1) - Math.max(0, g0)) * barW, barH - 6);

      const [p0, p1] = st.perfectRange;
      fxCtx.fillStyle = '#FFE135';
      fxCtx.fillRect(bx + Math.max(0, p0) * barW, by + 3, (Math.min(1, p1) - Math.max(0, p0)) * barW, barH - 6);

      const nx = bx + st.rampProgress * barW;
      fxCtx.fillStyle = '#FF3D5A';
      fxCtx.strokeStyle = '#FFFFFF';
      fxCtx.lineWidth = 3;
      fxCtx.beginPath();
      fxCtx.roundRect(nx - 6, by - 7, 12, barH + 14, 5);
      fxCtx.fill();
      fxCtx.stroke();

      fxCtx.font = '900 22px system-ui, sans-serif';
      fxCtx.textAlign = 'center';
      fxCtx.lineWidth = 6;
      fxCtx.strokeStyle = '#1A1A2E';
      const msg = st.inputLocked ? '⏳ 准备起跳...' : '⚡ 猛拍屏幕起跳！';
      fxCtx.strokeText(msg, logicW / 2, by - 20);
      fxCtx.fillStyle = st.inputLocked ? '#E2E8F0' : '#FFE135';
      fxCtx.fillText(msg, logicW / 2, by - 20);
      fxCtx.restore();
    }

    // Pop-up comic words
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      fxCtx.save();
      fxCtx.translate(pop.x, pop.y);
      fxCtx.rotate(pop.rot);
      fxCtx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.5);
      fxCtx.font = `900 ${pop.size}px system-ui, sans-serif`;
      fxCtx.textAlign = 'center';
      fxCtx.lineWidth = 6;
      fxCtx.strokeStyle = '#1A1A2E';
      fxCtx.strokeText(pop.text, 0, 0);
      fxCtx.fillStyle = pop.color;
      fxCtx.fillText(pop.text, 0, 0);
      fxCtx.restore();
    }

    // Landmark flyby banner
    if (banner) {
      banner.life -= dt;
      if (banner.life <= 0) {
        banner = null;
      } else {
        const enter = Math.min(1, (banner.maxLife - banner.life) * 6);
        const exit = Math.min(1, banner.life * 4);
        const alpha = Math.min(enter, exit);
        fxCtx.save();
        fxCtx.globalAlpha = alpha;
        fxCtx.translate(logicW * 0.45, 168 - (1 - enter) * 24);
        fxCtx.rotate(-0.025);
        fxCtx.fillStyle = '#FFE135';
        fxCtx.strokeStyle = '#1A1A2E';
        fxCtx.lineWidth = 4;
        fxCtx.beginPath();
        fxCtx.roundRect(-124, -28, 248, 54, 14);
        fxCtx.fill();
        fxCtx.stroke();
        fxCtx.fillStyle = '#FF3D5A';
        fxCtx.font = '900 17px system-ui, sans-serif';
        fxCtx.textAlign = 'center';
        fxCtx.fillText(banner.title, 0, -5);
        fxCtx.fillStyle = '#1A1A2E';
        fxCtx.font = '900 15px system-ui, sans-serif';
        fxCtx.fillText(banner.subtitle, 0, 16);
        fxCtx.restore();
      }
    }
  }

  function render(st, dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    time += safeDt;
    tapPump = Math.max(0, tapPump - safeDt * 4.5);
    shake = Math.max(0, shake - safeDt * 2.4);
    flashAlpha = Math.max(0, flashAlpha - safeDt * 1.9);

    ensureCockpit(st.characterId, st.vehicleId);

    const inFlight =
      st.state === STATES.FLIGHT ||
      st.state === STATES.BOUNCE_ROLL ||
      st.state === STATES.RESULT;

    updateSkyTheme(inFlight ? st.visualAltitude : 0, inFlight ? st.isLunar : false);

    // Subtle ramp chevron scrolling during PEDAL so you feel crazy acceleration!
    if (st.state === STATES.PEDAL || st.state === STATES.RAMP_APPROACH) {
      rampTex.offset.y -= safeDt * (0.4 + st.speedRatio * 3.4);
    }

    // Position camera & handlebar cockpit
    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;

    if (st.state === STATES.TITLE) {
      const d = 14;
      camera.position.set(Math.sin(time * 0.7) * 0.25, rampYAt(d) + 3.2, -d);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(rampSlopeAngle(d) + 0.16, Math.sin(time * 0.45) * 0.04, 0);
      camera.fov = 70;
      cockpit.position.set(0, 0.18 + Math.sin(time * 2.8) * 0.02, 0);
      cockpit.rotation.set(0, 0, Math.sin(time * 1.4) * 0.025);
    } else if (st.state === STATES.PEDAL) {
      const progress = Math.max(0, Math.min(0.68, (5.0 - st.pedalTimeLeft) / 5.0 * 0.68));
      const d = progress * RAMP_LENGTH;
      const pumpDip = Math.sin(tapPump * Math.PI) * 0.28;
      const pumpRoll = tapSide * Math.sin(tapPump * Math.PI) * 0.08;
      camera.position.set(shakeX * 0.35, rampYAt(d) + 3.0 - pumpDip + shakeY * 0.25, -d);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(rampSlopeAngle(d) + 0.08, 0, pumpRoll);
      camera.fov = lerp(camera.fov, 68 + st.speedRatio * 30, safeDt * 6);
      cockpit.position.set(0, -pumpDip * 0.14, -tapPump * 0.06);
      cockpit.rotation.set(-tapPump * 0.08, 0, pumpRoll * 1.6);
    } else if (st.state === STATES.RAMP_APPROACH || st.state === STATES.LAUNCH_FREEZE) {
      const d = lerp(0.68 * RAMP_LENGTH, RAMP_LENGTH - 1.5, st.rampProgress);
      camera.position.set(shakeX * 0.4, rampYAt(d) + 3.1 + shakeY * 0.3, -d);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(rampSlopeAngle(d) + 0.18, 0, 0);
      camera.fov = lerp(camera.fov, 64, safeDt * 7);
      cockpit.position.set(0, 0, 0);
      cockpit.rotation.set(0, 0, 0);
    } else if (st.state === STATES.FLIGHT || st.state === STATES.BOUNCE_ROLL) {
      const camZ = -RAMP_LENGTH - st.distance * SCALE_Z;
      const camY = Math.max(2.9, Math.pow(Math.max(0, st.altitude), 0.92) * 1.15 + 3.1);
      camera.position.set(shakeX * 0.65, camY + shakeY * 0.65, camZ);
      camera.rotation.order = 'YXZ';

      if (st.isCrashed) {
        // Hilarious 3D FPV tumble!
        camera.rotation.set(st.pitch * 0.45, Math.sin(time * 7) * 0.25, st.pitch * 0.9);
      } else {
        const targetPitch =
          st.state === STATES.BOUNCE_ROLL
            ? -0.14
            : Math.max(-0.55, Math.min(0.62, Math.atan2(st.vy, Math.max(30, st.vx)) * 0.68));
        camera.rotation.set(targetPitch, 0, Math.sin(time * 3.5) * 0.03);
      }
      const targetFov = st.rocketFxTimer > 0 ? 104 : Math.min(96, 68 + st.vx * 0.2);
      camera.fov = lerp(camera.fov, targetFov, safeDt * 5);
      cockpit.position.set(0, Math.sin(time * 12) * 0.025, 0);
      cockpit.rotation.set(0, 0, st.isCrashed ? Math.sin(time * 10) * 0.4 : Math.sin(time * 4) * 0.04);
    } else {
      // RESULT: dramatic triumphant FPV shot looking forward across sky, moon, and handlebar mascot!
      const camZ = -RAMP_LENGTH - Math.max(40, st.distance) * SCALE_Z;
      camera.position.set(0, Math.max(12, Math.min(95, st.maxAltitude * 0.45 + 10)), camZ);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(0.08, 0, -0.02);
      camera.fov = 70;
      cockpit.position.set(0, 0.08, 0);
      cockpit.rotation.set(0, 0, 0);
    }

    // Keep the Moon hovering dramatically ahead of the camera
    moonMesh.position.set(42, 165 + (st.isLunar ? -60 : 0), camera.position.z - 680);
    starField.position.z = camera.position.z + 200;

    camera.updateProjectionMatrix();

    // Animate 3D airliner & ISS subtly
    for (const item of landmarkGroups) {
      if (item.lm.id === 'airliner') {
        item.obj.position.x = Math.sin(time * 0.6) * 28;
      } else if (item.lm.id === 'iss') {
        item.obj.rotation.y = time * 0.35;
      } else if (item.lm.id === 'goose') {
        item.obj.position.y = Math.abs(Math.sin(time * 4.5)) * 0.9;
      }
    }

    if (webglOk && renderer) {
      renderer.render(scene, camera);
    }
    drawOverlayFx(st, safeDt);
  }

  return {
    resize,
    render,
    spawnTapFx,
    spawnBurstFx,
    triggerLandmarkBanner,
    clearFx,
    getSnapshotCanvas: () => glCanvas,
  };
}
