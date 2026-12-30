import * as THREE from 'three';

/**
 * Procedural organic human skin PBR texture (pores, subtle tone variation, soft sheen)
 */
function createSkinTextures(baseHex) {
  const size = 256;
  const diff = document.createElement('canvas');
  const bump = document.createElement('canvas');
  diff.width = bump.width = size;
  diff.height = bump.height = size;
  const dCtx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');

  const c = new THREE.Color(baseHex);
  const br = Math.round(c.r * 255);
  const bg = Math.round(c.g * 255);
  const bb = Math.round(c.b * 255);

  dCtx.fillStyle = `rgb(${br},${bg},${bb})`;
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle warm subsurface tone blotches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 18;
    const warm = Math.random() > 0.5;
    dCtx.fillStyle = warm
      ? `rgba(${Math.min(255, br + 24)},${Math.min(255, bg + 14)},${Math.min(255, bb + 8)},0.06)`
      : `rgba(${Math.max(0, br - 20)},${Math.max(0, bg - 14)},${Math.max(0, bb - 10)},0.07)`;
    dCtx.beginPath();
    dCtx.arc(x, y, r, 0, Math.PI * 2);
    dCtx.fill();
  }

  // Fine skin micro-pores & delicate horizontal knuckle creases
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.random() > 0.5 ? 148 : 108;
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 1, 1);
  }
  for (let y = 24; y < size; y += 36) {
    dCtx.strokeStyle = `rgba(${Math.max(0, br - 30)},${Math.max(0, bg - 22)},${Math.max(0, bb - 18)},0.16)`;
    dCtx.lineWidth = 2;
    dCtx.beginPath();
    dCtx.moveTo(0, y);
    dCtx.quadraticCurveTo(size * 0.5, y + 4, size, y);
    dCtx.stroke();
    bCtx.strokeStyle = '#585858';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.quadraticCurveTo(size * 0.5, y + 4, size, y);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

// Smooth palm shell with a narrow wrist, broad knuckle line and a softly tapered finger root.
function createPalmGeometry() {
  const rings = [
    [-0.72, 0.32, 0.20], [-0.60, 0.39, 0.23], [-0.43, 0.46, 0.25],
    [-0.20, 0.52, 0.26], [0.03, 0.58, 0.25], [0.25, 0.62, 0.23],
    [0.43, 0.58, 0.20], [0.56, 0.49, 0.16],
  ];
  const around = 28;
  const positions = [];
  const indices = [];
  for (const [z, halfWidth, halfThickness] of rings) {
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      positions.push(Math.cos(a) * halfWidth, 0.1 + Math.sin(a) * halfThickness, z);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + (j + 1) % around;
      indices.push(a, b, a + around, b, b + around, a + around);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Articulated 3D realistic human hand for playing Adji
 * Built with sculpted forearm, royal Beninese brass/beaded bracelet,
 * rounded palm, thumb, and 4 curved articulated fingers.
 */
function createArmHand(skinHex, cuffHex, beadColors, isOpponent = false) {
  const root = new THREE.Group();

  const skinTex = createSkinTextures(skinHex);
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: skinTex.map,
    bumpMap: skinTex.bumpMap,
    bumpScale: 0.018,
    roughness: 0.48,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xc28a6b),
    sheenRoughness: 0.65,
  });

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: 0xecd2c2,
    roughness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b43e,
    roughness: 0.24,
    metalness: 0.9,
  });

  const cuffMat = new THREE.MeshStandardMaterial({
    color: cuffHex,
    roughness: 0.85,
  });

  // Hand pivot oriented so +Z points toward the fingertips when flat
  const handGroup = new THREE.Group();
  root.add(handGroup);

  // Forearm extending backward (-Z)
  const forearmGeo = new THREE.CylinderGeometry(0.34, 0.47, 3.55, 28, 8, false);
  forearmGeo.rotateX(Math.PI / 2);
  const forearm = new THREE.Mesh(forearmGeo, skinMat);
  forearm.position.set(0, 0.18, -2.55);
  forearm.castShadow = true;
  forearm.receiveShadow = true;
  handGroup.add(forearm);

  // Traditional woven pagne sleeve cuff
  const sleeveGeo = new THREE.CylinderGeometry(0.45, 0.51, 1.35, 24);
  sleeveGeo.rotateX(Math.PI / 2);
  const sleeve = new THREE.Mesh(sleeveGeo, cuffMat);
  sleeve.position.set(0, 0.2, -3.75);
  sleeve.castShadow = true;
  handGroup.add(sleeve);

  // Royal brass bangle bracelet
  const bangle = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.04, 10, 28),
    brassMat
  );
  bangle.position.set(0, 0.18, -1.02);
  handGroup.add(bangle);

  // Decorative Beninese beaded bracelet ring
  const beadGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const beadMats = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bMat = new THREE.MeshPhysicalMaterial({
      color: beadColors[i % beadColors.length],
      roughness: 0.28,
      clearcoat: 0.65,
    });
    beadMats.push(bMat);
    const bead = new THREE.Mesh(beadGeo, bMat);
    bead.position.set(Math.cos(a) * 0.37, 0.18 + Math.sin(a) * 0.35, -0.84);
    handGroup.add(bead);
  }

  // Subtle smooth wrist transition connecting palm into forearm
  const wrist = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 24, 18),
    skinMat
  );
  wrist.scale.set(1.03, 0.57, 1.2);
  wrist.position.set(0, 0.11, -0.67);
  handGroup.add(wrist);

  // Subtle dorsal tendon ridges across back of hand
  for (let i = 0; i < 4; i++) {
    const tx = -0.34 + i * 0.22;
    const tendon = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.55, 4, 8), skinMat);
    tendon.rotation.x = Math.PI / 2;
    tendon.position.set(tx, 0.285, 0.1);
    tendon.scale.set(0.82, 1, 1);
    handGroup.add(tendon);
  }

  // Sculpted palm (slightly cupped)
  const palmGeo = createPalmGeometry();
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, 0, 0);
  palm.castShadow = true;
  palm.receiveShadow = true;
  handGroup.add(palm);

  // Articulated fingers (index, middle, ring, pinky) with 3 realistic phalanges each!
  const fingerSpecs = [
    { x: -0.42, z: 0.43, spread: -0.05, l1: 0.36, l2: 0.25, l3: 0.20, r: 0.092 },
    { x: -0.15, z: 0.49, spread: -0.02, l1: 0.40, l2: 0.28, l3: 0.22, r: 0.10 },
    { x: 0.14, z: 0.47, spread: 0.03, l1: 0.37, l2: 0.26, l3: 0.21, r: 0.096 },
    { x: 0.39, z: 0.39, spread: 0.08, l1: 0.30, l2: 0.21, l3: 0.17, r: 0.082 },
  ];

  const fingers = [];
  for (const spec of fingerSpecs) {
    const fPivot = new THREE.Group();
    fPivot.position.set(spec.x, 0.105, spec.z);
    fPivot.rotation.y = spec.spread;

    // Proximal phalanx
    const seg1Geo = new THREE.CapsuleGeometry(spec.r, spec.l1 * 0.72, 6, 12);
    seg1Geo.rotateX(Math.PI / 2);
    const seg1 = new THREE.Mesh(seg1Geo, skinMat);
    seg1.scale.set(0.92, 0.96, 1.04);
    seg1.position.z = spec.l1 * 0.5;
    seg1.castShadow = true;
    fPivot.add(seg1);

    // Middle phalanx pivot
    const mPivot = new THREE.Group();
    mPivot.position.set(0, 0, spec.l1 * 0.94);

    const seg2Geo = new THREE.CapsuleGeometry(spec.r * 0.9, spec.l2 * 0.68, 6, 12);
    seg2Geo.rotateX(Math.PI / 2);
    const seg2 = new THREE.Mesh(seg2Geo, skinMat);
    seg2.scale.set(0.92, 0.95, 1.04);
    seg2.position.z = spec.l2 * 0.48;
    seg2.castShadow = true;
    mPivot.add(seg2);

    // Distal fingertip pivot
    const dPivot = new THREE.Group();
    dPivot.position.set(0, 0, spec.l2 * 0.92);

    const seg3Geo = new THREE.CapsuleGeometry(spec.r * 0.78, spec.l3 * 0.66, 6, 12);
    seg3Geo.rotateX(Math.PI / 2);
    const seg3 = new THREE.Mesh(seg3Geo, skinMat);
    seg3.scale.set(0.9, 0.92, 1.02);
    seg3.position.z = spec.l3 * 0.45;
    seg3.castShadow = true;
    dPivot.add(seg3);

    // Sculpted almond glossy fingernail
    const nailGeo = new THREE.SphereGeometry(spec.r * 0.76, 12, 10);
    nailGeo.scale(0.95, 0.26, 1.32);
    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.position.set(0, spec.r * 0.65, spec.l3 * 0.72);
    nail.rotation.x = -0.08;
    dPivot.add(nail);

    mPivot.add(dPivot);
    fPivot.add(mPivot);
    handGroup.add(fPivot);
    fingers.push({ fPivot, mPivot, dPivot });
  }

  // Sculpted thumb thenar pad + articulated thumb
  const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 16), skinMat);
  thenar.scale.set(0.88, 0.62, 1.42);
  thenar.position.set(-0.39, 0.035, -0.1);
  handGroup.add(thenar);

  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-0.55, 0.04, 0.1);
  thumbPivot.rotation.set(0.18, -0.52, -0.43);

  const thGeo = new THREE.CapsuleGeometry(0.118, 0.4, 8, 14);
  thGeo.rotateX(Math.PI / 2);
  const thMesh = new THREE.Mesh(thGeo, skinMat);
  thMesh.position.z = 0.28;
  thMesh.castShadow = true;
  thumbPivot.add(thMesh);
  const thumbTip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skinMat);
  thumbTip.scale.set(0.92, 0.9, 1.2);
  thumbTip.position.set(0, 0, 0.53);
  thumbPivot.add(thumbTip);
  const thumbNail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), nailMat);
  thumbNail.scale.set(0.9, 0.23, 1.1);
  thumbNail.position.set(0, 0.09, 0.56);
  thumbPivot.add(thumbNail);
  handGroup.add(thumbPivot);

  // Subtle royal ring on ring finger (customizable via Profil -> Ma Main!)
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xd9a841,
    roughness: 0.2,
    metalness: 0.92,
  });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.114, 0.024, 8, 16),
    ringMat
  );
  ring.position.set(0, 0, 0.18);
  fingers[2].fPivot.add(ring);

  // Mirror/rotate opponent hand so fingers point toward the board from the north side
  if (isOpponent) {
    root.rotation.y = 0; // +Z points down toward human (+Z)
  } else {
    root.rotation.y = Math.PI; // +Z points up toward board (-Z)
  }

  // Sculpted knuckles ridge for lifelike silhouette
  const knuckleGeo = new THREE.SphereGeometry(0.094, 14, 10);
  fingerSpecs.forEach((spec) => {
    const kn = new THREE.Mesh(knuckleGeo, skinMat);
    kn.position.set(spec.x, 0.205, spec.z - 0.025);
    kn.scale.set(1.12, 0.55, 1.1);
    handGroup.add(kn);
  });

  // Set default graceful curl + natural wrist pitch across all 3 phalanges
  const setCurl = (amount) => {
    // 0 = completely open flat hand, 1 = firmly closed fist holding seeds
    const clamped = Math.max(0, Math.min(1, amount));
    fingers.forEach(({ fPivot, mPivot, dPivot }, idx) => {
      fPivot.rotation.x = 0.04 + clamped * (1.02 + idx * 0.04);
      mPivot.rotation.x = 0.03 + clamped * 0.96;
      dPivot.rotation.x = 0.02 + clamped * 0.72;
    });
    // Thumb wraps cleanly across the palm when closing
    thumbPivot.rotation.x = 0.08 + clamped * 0.88;
    thumbPivot.rotation.y = -0.52 + clamped * 0.48;
    // Subtle natural wrist tilt: dips slightly when closed, flattens when open
    handGroup.rotation.x = (clamped - 0.35) * 0.18;
  };
  setCurl(0.15);

  // Initial off-board resting position
  root.position.set(isOpponent ? -1.5 : 1.5, 2.2, isOpponent ? -7.4 : 7.4);
  root.visible = false;

  const applyCustom = ({ gender, braceletItem, ringItem, sleeveItem, nailItem }) => {
    // Homme: robust proportions; Femme: slender, graceful tapered silhouette
    if (gender === 'femme') {
      handGroup.scale.set(0.84, 0.86, 1.04);
    } else {
      handGroup.scale.set(1.04, 1.0, 1.0);
    }
    if (sleeveItem && typeof sleeveItem.color === 'number') {
      cuffMat.color.setHex(sleeveItem.color);
    }
    if (gender === 'homme') {
      // Keep men's nails natural and matte, regardless of any previously selected polish.
      nailMat.color.setHex(0xc6a996);
      nailMat.roughness = 0.46;
      nailMat.clearcoat = 0.16;
      nailMat.clearcoatRoughness = 0.44;
    } else if (nailItem && typeof nailItem.color === 'number') {
      nailMat.color.setHex(nailItem.color);
      nailMat.roughness = 0.16;
      nailMat.clearcoat = 0.9;
      nailMat.clearcoatRoughness = 0.12;
    }
    if (braceletItem) {
      brassMat.color.setHex(braceletItem.metal || 0xd9a841);
      beadMats.forEach((bm, i) => {
        bm.color.setHex(braceletItem.colors[i % braceletItem.colors.length]);
      });
    }
    if (ringItem) {
      ring.visible = ringItem.color !== null;
      if (ringItem.color !== null) ringMat.color.setHex(ringItem.color);
    }
  };

  return { root, setCurl, applyCustom };
}

/**
 * Carved royal Beninese calabash scoop (alternative to 3D articulated hand)
 */
function createCalabashScoop(rimColor, bodyColor, isOpponent = false) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const gourdMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.42,
    clearcoat: 0.38,
    clearcoatRoughness: 0.3,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.28,
    metalness: 0.85,
  });
  const insideMat = new THREE.MeshStandardMaterial({
    color: 0x3b2210,
    roughness: 0.88,
    side: THREE.BackSide,
  });

  // Outer carved gourd bowl
  const bowlGeo = new THREE.SphereGeometry(0.62, 24, 16, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56);
  const bowl = new THREE.Mesh(bowlGeo, gourdMat);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  pivot.add(bowl);

  // Dark hollow interior
  const inner = new THREE.Mesh(bowlGeo, insideMat);
  inner.scale.setScalar(0.95);
  pivot.add(inner);

  // Ornate brass/inlaid rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.042, 10, 28), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.11;
  pivot.add(rim);

  // Carved handle extension
  const handleGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.35, 12);
  handleGeo.rotateX(Math.PI / 2);
  const handle = new THREE.Mesh(handleGeo, gourdMat);
  handle.position.set(0, 0.12, -1.05);
  handle.castShadow = true;
  pivot.add(handle);

  // Brass cap ring on handle tip
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), rimMat);
  cap.position.set(0, 0.12, -1.72);
  pivot.add(cap);

  if (isOpponent) {
    root.rotation.y = 0;
  } else {
    root.rotation.y = Math.PI;
  }

  // Re-use setCurl(amount): 0 = tilted open pouring, 1 = level upright carrying seeds
  const setCurl = (amount) => {
    const clamped = Math.max(0, Math.min(1, amount));
    pivot.rotation.x = (1 - clamped) * 0.62;
  };
  setCurl(0.8);

  root.position.set(isOpponent ? -1.5 : 1.5, 2.2, isOpponent ? -7.4 : 7.4);
  root.visible = false;
  return { root, setCurl };
}

export class HandsController {
  constructor(scene) {
    this.style = 'hand'; // 'hand' | 'calabash'

    // Player 0 (Sud / Human) & Player 1 (Nord / Opponent)
    this.handPairs = {
      hand: [
        createArmHand(0x5c3824, 0x0d5c38, [0xfcd116, 0x008751, 0xe8112d], false),
        createArmHand(0x4a2c1c, 0x8a1c19, [0xf0c44d, 0xffffff, 0x8a1c19], true),
      ],
      calabash: [
        createCalabashScoop(0xe6b43e, 0xc27732, false),
        createCalabashScoop(0xe6b43e, 0x8c3b20, true),
      ],
    };

    Object.values(this.handPairs).forEach((pair) => {
      pair.forEach((h) => scene.add(h.root));
    });

    this.hands = this.handPairs.hand;
    this.activeTarget = [new THREE.Vector3(), new THREE.Vector3()];
    this.currentCurl = [0.45, 0.45];
    this.targetCurl = [0.45, 0.45];
    this.active = [false, false];
  }

  setStyle(style = 'hand') {
    const next = style === 'calabash' ? 'calabash' : 'hand';
    if (this.style === next) return;
    this.hands.forEach((h) => (h.root.visible = false));
    this.style = next;
    this.hands = this.handPairs[next];
    this.active = [false, false];
  }

  applyPlayerCustom(customPayload) {
    this.handPairs.hand[0]?.applyCustom?.(customPayload);
  }

  getRestPos(player) {
    return player === 0
      ? new THREE.Vector3(1.8, 2.5, 7.6)
      : new THREE.Vector3(-1.8, 2.5, -7.6);
  }

  moveTo(player, worldPos, curl = 0.65) {
    this.active[player] = true;
    this.hands[player].root.visible = true;
    this.activeTarget[player].copy(worldPos);
    this.targetCurl[player] = curl;
  }

  hide(player) {
    this.active[player] = false;
    this.activeTarget[player].copy(this.getRestPos(player));
    this.targetCurl[player] = 0.35;
  }

  update(dt) {
    for (let p = 0; p < 2; p++) {
      const h = this.hands[p];
      if (!h.root.visible) continue;

      // Framerate-independent exponential smoothing (silky smooth at 30/60/90/120 Hz!)
      const posFactor = 1 - Math.exp(-(this.active[p] ? 10.5 : 5.0) * dt);
      const curlFactor = 1 - Math.exp(-9.5 * dt);

      const prevX = h.root.position.x;
      h.root.position.lerp(this.activeTarget[p], posFactor);
      const vx = (h.root.position.x - prevX) / Math.max(dt, 0.001);

      // Gentle organic wrist bank following lateral movement
      const targetBank = Math.max(-0.18, Math.min(0.18, -vx * 0.018));
      h.root.rotation.z += (targetBank - h.root.rotation.z) * (1 - Math.exp(-8 * dt));

      this.currentCurl[p] += (this.targetCurl[p] - this.currentCurl[p]) * curlFactor;
      h.setCurl(this.currentCurl[p]);

      if (!this.active[p] && h.root.position.distanceTo(this.getRestPos(p)) < 0.28) {
        h.root.visible = false;
      }
    }
  }
}
