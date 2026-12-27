import * as THREE from 'three';
import { LANDMARKS, LUNAR_TRANSITION_DISTANCE } from './config.js';
import { STATES } from './physics.js';

const SCALE_Z = 1.45;
const RAMP_LENGTH = 90;
const RAMP_WIDTH = 11.5;

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpColor(c1, c2, t) {
  return c1.clone().lerp(c2, Math.max(0, Math.min(1, t)));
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
  const t = Math.max(0, Math.min(1, distFromStart / RAMP_LENGTH));
  return 2.5 + Math.pow(t, 2.15) * 28.0;
}

function rampSlopeAngle(distFromStart) {
  const eps = 0.5;
  const y0 = rampYAt(Math.max(0, distFromStart - eps));
  const y1 = rampYAt(Math.min(RAMP_LENGTH, distFromStart + eps));
  return Math.atan2(y1 - y0, eps * 2);
}

function buildTextSprite(text, bg, fg = '#1A1A2E', width = 280, height = 84) {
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

function createWheelMesh(radius = 0.78, thickness = 0.22) {
  const wg = new THREE.Group();
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const spokeMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness * 0.55, 10, 20), tireMat);
  tire.rotation.y = Math.PI / 2;
  wg.add(tire);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, thickness * 1.1, 10), rimMat);
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);

  const spokeGeo = new THREE.CylinderGeometry(0.035, 0.035, radius * 1.85, 6);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(spokeGeo, spokeMat);
    s.rotation.x = (i * Math.PI) / 3;
    wg.add(s);
  }
  return wg;
}

function build3DRider(characterId, vehicleId) {
  const rider = new THREE.Group();
  const isCart = vehicleId === 'shopping_cart';
  const isScooter = vehicleId === 'delivery_ebike';
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1a2e });

  if (characterId === 'naiwa') {
    // Authentic Naiwa 3D character: smooth bright-yellow pear body, huge cream belly, green eyes, olive hands & webbed feet!
    const yellowMat = new THREE.MeshLambertMaterial({ color: 0xffd62e });
    const creamMat = new THREE.MeshLambertMaterial({ color: 0xfff0c2 });
    const oliveMat = new THREE.MeshLambertMaterial({ color: 0x5c532d });
    const eyeGreenMat = new THREE.MeshLambertMaterial({ color: 0x9be58f });

    // Big pear torso/head sloping smoothly upward (no neck!)
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.86, 18, 16), yellowMat);
    body.scale.set(0.95, 1.38, 0.92);
    body.position.set(0, 1.48, 0.05);
    body.rotation.x = 0.22;
    rider.add(body);

    const headDome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), yellowMat);
    headDome.scale.set(0.98, 1.05, 0.9);
    headDome.position.set(0, 2.35, -0.22);
    rider.add(headDome);

    // Cream protruding belly
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), creamMat);
    belly.scale.set(0.86, 1.08, 0.6);
    belly.position.set(0, 1.38, -0.45);
    rider.add(belly);

    // Wide-set green frog eyes (visible from rear-3/4 angle too!)
    [-0.36, 0.36].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), eyeGreenMat);
      eye.position.set(ex, 2.52, -0.58);
      rider.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), darkMat);
      pupil.position.set(ex * 1.02, 2.52, -0.76);
      rider.add(pupil);
    });

    // Cute goofy butt dimple crease from behind + little back shadow
    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 10), yellowMat);
    hip.scale.set(1.02, 0.65, 0.85);
    hip.position.set(0, 0.92, 0.2);
    rider.add(hip);

    // Arms reaching forward to handlebars
    const armGeo = new THREE.CylinderGeometry(0.12, 0.14, 1.08, 8);
    [-0.58, 0.58].forEach((ax) => {
      const arm = new THREE.Mesh(armGeo, yellowMat);
      arm.position.set(ax, 1.72, -0.58);
      arm.rotation.x = Math.PI / 2 - 0.35;
      rider.add(arm);

      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), oliveMat);
      paw.scale.set(1.0, 0.72, 1.25);
      paw.position.set(ax, 1.56, -1.08);
      rider.add(paw);
    });

    // Animated legs pedaling!
    const legGeo = new THREE.CylinderGeometry(0.15, 0.13, 0.95, 8);
    const legL = new THREE.Group();
    legL.name = 'legL';
    legL.position.set(-0.34, 0.95, 0.08);
    const legLMesh = new THREE.Mesh(legGeo, yellowMat);
    legLMesh.position.set(0, -0.42, 0);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.48), oliveMat);
    footL.position.set(0, -0.88, -0.14);
    legL.add(legLMesh, footL);

    const legR = legL.clone();
    legR.name = 'legR';
    legR.position.x = 0.34;
    rider.add(legL, legR);

    // Bunny-ear yellow delivery helmet for e-bike!
    if (isScooter) {
      const helmetMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), helmetMat);
      helmet.position.set(0, 2.52, -0.2);
      rider.add(helmet);
      const earGeo = new THREE.CapsuleGeometry(0.11, 0.56, 6, 8);
      const eL = new THREE.Mesh(earGeo, helmetMat);
      eL.position.set(-0.28, 3.16, -0.04);
      eL.rotation.set(-0.45, 0, 0.25);
      const eR = new THREE.Mesh(earGeo, helmetMat);
      eR.position.set(0.28, 3.16, -0.04);
      eR.rotation.set(-0.45, 0, -0.25);
      rider.add(eL, eR);
    }

    if (isCart) {
      rider.position.set(0, 0.08, 0.1);
      rider.scale.set(0.92, 0.92, 0.92);
    }
  } else {
    // 颜艺小哥 3D comic rider: bright orange hoodie, spiky black hair, fluttering red scarf, red sneakers!
    const hoodieMat = new THREE.MeshLambertMaterial({ color: 0xff7a00 });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xffe0bd });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0xff3d5a });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
    const scarfMat = new THREE.MeshLambertMaterial({ color: 0xff2e4c });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.18, 0.62), hoodieMat);
    torso.position.set(0, 1.62, -0.05);
    torso.rotation.x = 0.35;
    rider.add(torso);

    // Backpack-like hood mound visible from behind
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), hoodieMat);
    hood.scale.set(1.15, 0.65, 0.95);
    hood.position.set(0, 2.08, 0.26);
    rider.add(hood);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 14), skinMat);
    head.position.set(0, 2.48, -0.26);
    rider.add(head);

    // Spiky anime hair (super recognizable from behind!)
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 10), hairMat);
    hairBase.position.set(0, 2.58, -0.18);
    rider.add(hairBase);
    const spikeGeo = new THREE.ConeGeometry(0.18, 0.62, 6);
    [
      [0, 2.86, 0.16, 1.1, 0],
      [-0.32, 2.74, 0.14, 0.95, 0.45],
      [0.32, 2.74, 0.14, 0.95, -0.45],
      [0, 2.98, -0.12, 0.65, 0],
    ].forEach(([sx, sy, sz, rx, rz]) => {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(sx, sy, sz);
      sp.rotation.set(rx, 0, rz);
      rider.add(sp);
    });

    // Iconic fluttering RED SCARF trailing directly behind toward camera!
    const scarfGroup = new THREE.Group();
    scarfGroup.name = 'scarf';
    scarfGroup.position.set(0, 2.15, 0.12);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 1.05), scarfMat);
    s1.position.set(-0.18, 0.02, 0.55);
    s1.rotation.y = -0.15;
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.92), scarfMat);
    s2.position.set(0.2, -0.04, 0.48);
    s2.rotation.y = 0.18;
    scarfGroup.add(s1, s2);
    rider.add(scarfGroup);

    // Arms reaching to handlebars
    const armGeo = new THREE.CylinderGeometry(0.13, 0.12, 0.95, 8);
    [-0.56, 0.56].forEach((ax) => {
      const arm = new THREE.Mesh(armGeo, hoodieMat);
      arm.position.set(ax, 1.82, -0.58);
      arm.rotation.x = Math.PI / 2 - 0.3;
      rider.add(arm);
    });

    // Pedaling legs + red sneakers
    const legGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.95, 8);
    const legL = new THREE.Group();
    legL.name = 'legL';
    legL.position.set(-0.32, 1.02, 0.02);
    const legLMesh = new THREE.Mesh(legGeo, pantsMat);
    legLMesh.position.set(0, -0.42, 0);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.44), shoeMat);
    footL.position.set(0, -0.88, -0.1);
    legL.add(legLMesh, footL);
    const legR = legL.clone();
    legR.name = 'legR';
    legR.position.x = 0.32;
    rider.add(legL, legR);

    if (isScooter) {
      const helmetMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), helmetMat);
      helmet.position.set(0, 2.58, -0.2);
      rider.add(helmet);
      const earGeo = new THREE.CapsuleGeometry(0.1, 0.5, 6, 8);
      const eL = new THREE.Mesh(earGeo, helmetMat);
      eL.position.set(-0.24, 3.16, -0.05);
      eL.rotation.set(-0.45, 0, 0.25);
      const eR = new THREE.Mesh(earGeo, helmetMat);
      eR.position.set(0.24, 3.16, -0.05);
      eR.rotation.set(-0.45, 0, -0.25);
      rider.add(eL, eR);
    }

    if (isCart) {
      rider.position.set(0, 0.06, 0.1);
      rider.scale.set(0.92, 0.92, 0.92);
    }
  }

  return rider;
}

function build3DVehicleAndRider(characterId, vehicleId) {
  const root = new THREE.Group();
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.25 });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xff3d5a });
  const yellowMat = new THREE.MeshLambertMaterial({ color: 0xffd426 });
  const tealMat = new THREE.MeshLambertMaterial({ color: 0x1e6f50 });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x1e88e5 });

  const wheels = [];
  let flames = null;

  if (vehicleId === 'yellow_bike' || vehicleId === 'vintage_28' || vehicleId === 'rocket_bike') {
    const frameMat =
      vehicleId === 'vintage_28' ? tealMat : vehicleId === 'rocket_bike' ? redMat : yellowMat;

    const rearWheel = createWheelMesh(0.8, 0.24);
    rearWheel.position.set(0, 0.8, 1.25);
    const frontWheel = createWheelMesh(0.8, 0.24);
    frontWheel.position.set(0, 0.8, -1.35);
    root.add(rearWheel, frontWheel);
    wheels.push(rearWheel, frontWheel);

    // Frame tube along Z
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 10), frameMat);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(0, 1.25, -0.05);
    const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.1, 10), frameMat);
    seatPost.position.set(0, 0.9, 0.55);
    seatPost.rotation.x = 0.25;
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.35, 10), frameMat);
    fork.position.set(0, 1.2, -1.18);
    fork.rotation.x = -0.25;
    root.add(topTube, seatPost, fork);

    // Handlebars
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.45, 10), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.8, -1.05);
    root.add(bar);

    // Saddle
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.72), darkMat);
    seat.position.set(0, 1.35, 0.58);
    root.add(seat);

    if (vehicleId === 'yellow_bike') {
      // Front wire basket + boba milk tea cup
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.65), yellowMat);
      basket.position.set(0, 1.62, -1.48);
      root.add(basket);
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.14, 0.52, 12),
        new THREE.MeshLambertMaterial({ color: 0xd9a07a })
      );
      cup.position.set(0.18, 2.02, -1.48);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8), redMat);
      straw.position.set(0.22, 2.34, -1.48);
      straw.rotation.z = -0.22;
      root.add(cup, straw);
    } else if (vehicleId === 'vintage_28') {
      // Classic red-white-blue woven sack strapped right behind rider!
      const bagTex = makeCanvasTexture(128, 128, (ctx, w, h) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 24) {
          ctx.fillStyle = (x / 24) % 2 === 0 ? '#E63946' : '#2563EB';
          ctx.fillRect(x, 0, 12, h);
        }
      });
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.85, 0.92),
        new THREE.MeshLambertMaterial({ map: bagTex })
      );
      bag.position.set(0, 1.65, 1.38);
      root.add(bag);
    } else if (vehicleId === 'rocket_bike') {
      // Twin homemade red LPG gas cylinders firing flames straight toward camera!
      flames = new THREE.Group();
      flames.name = 'flames';
      [-0.48, 0.48].forEach((tx) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.45, 14), redMat);
        tank.rotation.x = Math.PI / 2;
        tank.position.set(tx, 1.48, 1.36);
        root.add(tank);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), redMat);
        cap.position.set(tx, 1.48, 0.68);
        root.add(cap);

        const outerFlame = new THREE.Mesh(
          new THREE.ConeGeometry(0.36, 1.9, 10),
          new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.9 })
        );
        outerFlame.rotation.x = Math.PI / 2;
        outerFlame.position.set(tx, 1.48, 2.95);
        const innerFlame = new THREE.Mesh(
          new THREE.ConeGeometry(0.2, 1.2, 10),
          new THREE.MeshBasicMaterial({ color: 0x00f5ff })
        );
        innerFlame.rotation.x = Math.PI / 2;
        innerFlame.position.set(tx, 1.48, 2.55);
        flames.add(outerFlame, innerFlame);
      });
      root.add(flames);
    }
  } else if (vehicleId === 'shopping_cart') {
    // Tiny crazy wheels
    [
      [-0.65, 0.35, 0.95],
      [0.65, 0.35, 0.95],
      [-0.65, 0.35, -0.95],
      [0.65, 0.35, -0.95],
    ].forEach(([wx, wy, wz]) => {
      const w = createWheelMesh(0.32, 0.16);
      w.position.set(wx, wy, wz);
      root.add(w);
      wheels.push(w);
    });

    // Metallic shopping cart frame + wireframe cage
    const cartBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 2.2), chromeMat);
    cartBase.position.set(0, 0.72, 0);
    root.add(cartBase);

    const cage = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 1.25, 2.25),
      new THREE.MeshLambertMaterial({ color: 0xe2e8f0, wireframe: true })
    );
    cage.position.set(0, 1.4, 0);
    root.add(cage);

    const redHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.56, 10), redMat);
    redHandle.rotation.z = Math.PI / 2;
    redHandle.position.set(0, 2.15, 1.18);
    root.add(redHandle);
  } else if (vehicleId === 'delivery_ebike') {
    // Chunky blue & yellow delivery scooter + glowing yellow insulated box on back!
    const rw = createWheelMesh(0.68, 0.36);
    rw.position.set(0, 0.68, 1.15);
    const fw = createWheelMesh(0.68, 0.36);
    fw.position.set(0, 0.68, -1.25);
    root.add(rw, fw);
    wheels.push(rw, fw);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 2.4), blueMat);
    deck.position.set(0, 0.85, 0);
    const frontShield = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.55), blueMat);
    frontShield.position.set(0, 1.55, -1.15);
    frontShield.rotation.x = 0.2;
    root.add(deck, frontShield);

    // Iconic big yellow delivery box facing the camera!
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.22, 1.18), yellowMat);
    box.position.set(0, 1.72, 1.28);
    root.add(box);
    const label = buildTextSprite('急送外卖', '#FFE135', '#1A1A2E', 220, 80);
    label.scale.set(1.25, 0.46, 1);
    label.position.set(0, 1.75, 1.9);
    root.add(label);

    const taillight = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.16, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xff2e4c })
    );
    taillight.position.set(0, 0.96, 1.32);
    root.add(taillight);
  }

  const rider = build3DRider(characterId, vehicleId);
  if (vehicleId === 'delivery_ebike') {
    rider.position.set(0, 0.08, -0.2);
  }
  root.add(rider);

  root.userData = { wheels, rider, flames };
  return root;
}

function createLandmark3D(landmark) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1a2e });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xff3d5a });
  const orangeMat = new THREE.MeshLambertMaterial({ color: 0xff7a00 });
  const blueMat = new THREE.MeshLambertMaterial({ color: 0x2563eb });
  const skyBlueMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const greyMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const greenMat = new THREE.MeshLambertMaterial({ color: 0x16a34a });

  if (landmark.id === 'goose') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), whiteMat);
    body.scale.set(1.0, 0.85, 1.3);
    body.position.set(12, 4.0, 0);
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 9.5, 12), whiteMat);
    neck.position.set(12, 9.5, 2.2);
    neck.rotation.x = -0.25;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 12), whiteMat);
    head.position.set(12, 14.2, 3.2);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 2.8), orangeMat);
    beak.position.set(12, 13.8, 5.1);
    g.add(beak);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), darkMat);
    eyeL.position.set(11.1, 14.6, 4.5);
    const eyeR = eyeL.clone();
    eyeR.position.x = 12.9;
    g.add(eyeL, eyeR);
    const sign = buildTextSprite('⚠ 村口大鹅 100m', '#FFE135', '#1A1A2E', 320, 84);
    sign.position.set(12, 20.5, 2);
    g.add(sign);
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
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(360, 120), new THREE.MeshLambertMaterial({ color: 0x0ea5e9 }));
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
    jet.rotation.y = 0.25;
    g.add(jet);
    const label = buildTextSprite('民航航线 1800m', '#FFFFFF', '#1A1A2E', 340, 84);
    label.scale.set(22, 5.4, 1);
    label.position.set(0, 12, 0);
    g.add(label);
  } else if (landmark.id === 'iss') {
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
    const crater = new THREE.Mesh(new THREE.TorusGeometry(16, 2.8, 10, 28), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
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

export function createRenderer3D(glCanvas, fxCanvas) {
  const fxCtx = fxCanvas.getContext('2d');
  let webglOk = true;
  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch {
    webglOk = false;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#38BDF8');
  scene.fog = new THREE.FogExp2('#93E5FF', 0.0018);

  const camera = new THREE.PerspectiveCamera(64, 9 / 16, 0.2, 3600);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x52d669, 1.3);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff5cc, 1.55);
  sunLight.position.set(35, 110, 75);
  scene.add(sunLight);

  // Ground textures
  const grassTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#22C55E';
      for (let y = 0; y < h; y += 128) ctx.fillRect(0, y, w, 64);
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

  // Curved 3D mega-ramp
  const rampGroup = new THREE.Group();
  const rampTex = makeCanvasTexture(
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFE135';
      ctx.lineWidth = 14;
      for (let y = 32; y < h; y += 96) {
        ctx.beginPath();
        ctx.moveTo(42, y + 36);
        ctx.lineTo(w / 2, y);
        ctx.lineTo(w - 42, y + 36);
        ctx.stroke();
      }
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

  // Clouds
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
    scene.add(puff);
  }

  // Stars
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

  // Horizon Moon
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(56, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff7d6 })
  );
  scene.add(moonMesh);

  // Ground shadow blob under the character for strong depth cues
  const shadowBlob = new THREE.Mesh(
    new THREE.CircleGeometry(1.7, 16),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.3 })
  );
  shadowBlob.rotation.x = -Math.PI / 2;
  scene.add(shadowBlob);

  // 9 real 3D landmarks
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

  // Active 3D actor (character + vehicle) in the world!
  let currentActorKey = '';
  let actor = null;
  function ensureActor(characterId, vehicleId) {
    const key = `${characterId}_${vehicleId}`;
    if (key === currentActorKey && actor) return;
    if (actor) scene.remove(actor);
    actor = build3DVehicleAndRider(characterId, vehicleId);
    scene.add(actor);
    currentActorKey = key;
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
    if (renderer) renderer.setSize(w, h, false);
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
    shake = Math.min(0.55, shake + 0.14);
    popups.push({
      x: logicW * (0.25 + Math.random() * 0.5),
      y: logicH * (0.3 + Math.random() * 0.14),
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
    shake = 0.65;
    flashAlpha = 0.36;
    flashColor = color;
    if (bigText) {
      popups.push({
        x: logicW * 0.5,
        y: logicH * 0.28,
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
    if (alt < 600) bg = lerpColor(cDay, cSunset, alt / 600);
    else if (alt < 1500) bg = lerpColor(cSunset, cStrat, (alt - 600) / 900);
    else bg = lerpColor(cStrat, cSpace, Math.min(1, (alt - 1500) / 900));

    scene.background.copy(bg);
    scene.fog.color.copy(bg);
    scene.fog.density = isLunar ? 0.0005 : lerp(0.0018, 0.00035, Math.min(1, alt / 2200));
    starMat.opacity = isLunar ? 0.95 : Math.max(0, Math.min(1, (alt - 900) / 900));
    groundPlane.material = isLunar ? groundMatMoon : groundMatEarth;
  }

  function drawOverlayFx(st, dt) {
    fxCtx.clearRect(0, 0, logicW, logicH);

    if (flashAlpha > 0.01) {
      fxCtx.save();
      fxCtx.globalAlpha = flashAlpha;
      fxCtx.fillStyle = flashColor;
      fxCtx.fillRect(0, 0, logicW, logicH);
      fxCtx.restore();
    }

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
      const cy = logicH * 0.45;
      const innerR = Math.min(logicW, logicH) * 0.34;
      const outerR = Math.max(logicW, logicH) * 0.78;
      fxCtx.save();
      fxCtx.strokeStyle =
        st.isLunar || st.visualAltitude > 1200
          ? `rgba(255, 255, 255, ${Math.min(0.55, (speedIntensity - 0.25) * 0.55)})`
          : `rgba(26, 26, 46, ${Math.min(0.35, (speedIntensity - 0.25) * 0.4)})`;
      fxCtx.lineWidth = 2.6;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + time * 3.0;
        const jitter = (i % 3) * 18;
        fxCtx.beginPath();
        fxCtx.moveTo(cx + Math.cos(a) * (innerR + jitter), cy + Math.sin(a) * (innerR + jitter));
        fxCtx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
        fxCtx.stroke();
      }
      fxCtx.restore();
    }

    // Timing gauge during RAMP_APPROACH
    if (st.state === STATES.RAMP_APPROACH) {
      const barW = Math.min(280, logicW - 72);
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

    if (banner) {
      banner.life -= dt;
      if (banner.life <= 0) banner = null;
      else {
        const enter = Math.min(1, (banner.maxLife - banner.life) * 6);
        const exit = Math.min(1, banner.life * 4);
        const alpha = Math.min(enter, exit);
        fxCtx.save();
        fxCtx.globalAlpha = alpha;
        fxCtx.translate(logicW * 0.5, 168 - (1 - enter) * 24);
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

    ensureActor(st.characterId, st.vehicleId);

    const inFlight =
      st.state === STATES.FLIGHT ||
      st.state === STATES.BOUNCE_ROLL ||
      st.state === STATES.RESULT;

    updateSkyTheme(inFlight ? st.visualAltitude : 0, inFlight ? st.isLunar : false);

    if (st.state === STATES.PEDAL || st.state === STATES.RAMP_APPROACH) {
      rampTex.offset.y -= safeDt * (0.4 + st.speedRatio * 3.4);
    }

    // Animate actor wheels, pedaling legs, fluttering scarf, and rocket flames!
    const { wheels, rider, flames } = actor.userData;
    wheels.forEach((w) => {
      w.rotation.x = -st.wheelAngle;
    });
    const legL = rider.getObjectByName('legL');
    const legR = rider.getObjectByName('legR');
    if (legL && legR) {
      const freq = st.state === STATES.TITLE ? 4 : 6 + st.speedRatio * 18;
      legL.rotation.x = Math.sin(time * freq) * 0.45;
      legR.rotation.x = Math.sin(time * freq + Math.PI) * 0.45;
    }
    const scarf = rider.getObjectByName('scarf');
    if (scarf) {
      scarf.rotation.x = 0.08 + Math.sin(time * 24) * 0.14;
      scarf.rotation.y = Math.sin(time * 18) * 0.16;
    }
    if (flames) {
      const ignite =
        st.rocketFxTimer > 0
          ? 2.1
          : st.state === STATES.PEDAL && st.speedRatio > 0.35
            ? 0.9 + st.speedRatio * 0.6
            : 0.45;
      flames.scale.set(1, 1, ignite + Math.sin(time * 48) * 0.25);
    }

    const shakeX = (Math.random() - 0.5) * shake;
    const shakeY = (Math.random() - 0.5) * shake;

    let actorPos = new THREE.Vector3(0, rampYAt(18), -18);
    let camTarget = new THREE.Vector3(0, actorPos.y + 1.8, actorPos.z - 6);

    if (st.state === STATES.TITLE) {
      const d = 16;
      const y = rampYAt(d);
      const slope = rampSlopeAngle(d);
      actor.position.set(0, y, -d);
      actor.rotation.set(slope, 0, Math.sin(time * 1.5) * 0.03);
      actorPos.copy(actor.position);

      // Clean dramatic third-person hero angle directly behind & slightly right of the rider!
      camera.position.set(Math.sin(time * 0.55) * 1.1, y + 4.4, -d + 9.2);
      camTarget.set(0, y + 2.4, -d - 12);
      camera.fov = 62;
      shadowBlob.position.set(0, y + 0.08, -d);
      shadowBlob.scale.setScalar(1.0);
    } else if (st.state === STATES.PEDAL) {
      const progress = Math.max(0, Math.min(0.68, (5.0 - st.pedalTimeLeft) / 5.0 * 0.68));
      const d = progress * RAMP_LENGTH;
      const y = rampYAt(d);
      const slope = rampSlopeAngle(d);
      const pumpLean = tapSide * Math.sin(tapPump * Math.PI) * 0.14;
      actor.position.set(0, y, -d);
      actor.rotation.set(slope, 0, pumpLean);
      actorPos.copy(actor.position);

      // Dynamic behind-the-back chase camera!
      camera.position.set(shakeX * 0.35 + pumpLean * 1.6, y + 4.1 + shakeY * 0.25, -d + 8.6 + st.speedRatio * 1.8);
      camTarget.set(0, y + 2.3, -d - 14);
      camera.fov = lerp(camera.fov, 64 + st.speedRatio * 22, safeDt * 6);
      shadowBlob.position.set(0, y + 0.08, -d);
      shadowBlob.scale.setScalar(1.0);
    } else if (st.state === STATES.RAMP_APPROACH || st.state === STATES.LAUNCH_FREEZE) {
      const d = lerp(0.68 * RAMP_LENGTH, RAMP_LENGTH - 1.5, st.rampProgress);
      const y = rampYAt(d);
      const slope = rampSlopeAngle(d);
      actor.position.set(0, y, -d);
      actor.rotation.set(slope, 0, 0);
      actorPos.copy(actor.position);

      camera.position.set(shakeX * 0.3 + 2.2, y + 4.6 + shakeY * 0.3, -d + 9.8);
      camTarget.set(0, y + 2.6, -d - 10);
      camera.fov = lerp(camera.fov, 58, safeDt * 7);
      shadowBlob.position.set(0, y + 0.08, -d);
      shadowBlob.scale.setScalar(1.0);
    } else if (st.state === STATES.FLIGHT || st.state === STATES.BOUNCE_ROLL) {
      const az = -RAMP_LENGTH - st.distance * SCALE_Z;
      const ay = Math.max(0.25, Math.pow(Math.max(0, st.altitude), 0.92) * 1.15);
      actor.position.set(0, ay, az);
      actorPos.copy(actor.position);

      if (st.isCrashed) {
        actor.rotation.set(st.pitch * 1.2, Math.sin(time * 8) * 0.4, st.pitch * 0.9);
      } else {
        const pitch =
          st.state === STATES.BOUNCE_ROLL
            ? Math.sin(time * 10) * 0.08
            : Math.max(-0.55, Math.min(0.65, Math.atan2(st.vy, Math.max(25, st.vx)) * 0.72));
        actor.rotation.set(pitch, 0, Math.sin(time * 3.5) * 0.05);
      }

      const camDist = st.rocketFxTimer > 0 ? 11.8 : 9.4;
      camera.position.set(shakeX * 0.55 + Math.sin(time * 1.2) * 0.8, ay + 4.2 + shakeY * 0.45, az + camDist);
      camTarget.set(0, ay + 1.8, az - 10);
      const targetFov = st.rocketFxTimer > 0 ? 86 : Math.min(82, 62 + st.vx * 0.16);
      camera.fov = lerp(camera.fov, targetFov, safeDt * 5);

      shadowBlob.position.set(0, 0.18, az);
      const sScale = Math.max(0.35, 1.1 - st.altitude * 0.008);
      shadowBlob.scale.setScalar(sScale);
    } else {
      // RESULT: triumphant rear-3/4 hero framing of the rider & vehicle for the Guinness poster!
      const az = -RAMP_LENGTH - st.distance * SCALE_Z;
      actor.position.set(0, st.isCrashed ? 0.5 : 0.2, az);
      actor.rotation.set(st.isCrashed ? 1.1 : 0.12, 0.42, st.isCrashed ? 0.55 : 0);
      actorPos.copy(actor.position);

      camera.position.set(4.6, 4.4, az + 8.4);
      camTarget.set(0, 1.8, az - 2.0);
      camera.fov = 56;
      shadowBlob.position.set(0, 0.15, az);
      shadowBlob.scale.setScalar(1.2);
    }

    camera.lookAt(camTarget);
    camera.updateProjectionMatrix();

    moonMesh.position.set(42, 165 + (st.isLunar ? -60 : 0), camera.position.z - 680);
    starField.position.z = camera.position.z + 200;

    for (const item of landmarkGroups) {
      if (item.lm.id === 'airliner') item.obj.position.x = Math.sin(time * 0.6) * 28;
      else if (item.lm.id === 'iss') item.obj.rotation.y = time * 0.35;
      else if (item.lm.id === 'goose') item.obj.position.y = Math.abs(Math.sin(time * 4.5)) * 0.9;
    }

    if (webglOk && renderer) renderer.render(scene, camera);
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
