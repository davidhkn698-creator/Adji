import * as THREE from 'three';

/**
 * Authentic 3D thematic props for each of the 6 Beninese maps.
 * Every map gets its own dedicated Group so switching is instant and crisp.
 */

function makeTreeCrown(color, radius = 1.2, yScale = 0.6) {
  const canopy = new THREE.Group();
  const coreMat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.72, 18, 14), coreMat);
  core.scale.set(1.14, yScale, 0.92);
  canopy.add(core);

  // Overlapping foliage clumps form an irregular, dense canopy with several leaf tones.
  const leafGeo = new THREE.DodecahedronGeometry(0.46, 1);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, vertexColors: true });
  const clusters = new THREE.InstancedMesh(leafGeo, leafMat, 150);
  const palette = [color, 0x365d2c, 0x477333, 0x5e8036, 0x728d42, 0x2e5229];
  const dummy = new THREE.Object3D();
  let placed = 0;
  while (placed < 150) {
    const x = (Math.random() * 2 - 1) * radius;
    const y = (Math.random() * 2 - 1) * radius * yScale;
    const z = (Math.random() * 2 - 1) * radius * 0.86;
    const norm = (x / radius) ** 2 + (y / (radius * yScale)) ** 2 + (z / (radius * 0.86)) ** 2;
    if (norm > 1.08) continue;
    const size = 0.48 + Math.random() * 0.42;
    dummy.position.set(x, y, z);
    dummy.rotation.set(Math.random() * 0.5, Math.random() * Math.PI * 2, Math.random() * 0.5);
    dummy.scale.set(size * (0.85 + Math.random() * 0.45), size * (0.72 + Math.random() * 0.5), size * (0.8 + Math.random() * 0.5));
    dummy.updateMatrix();
    clusters.setMatrixAt(placed, dummy.matrix);
    clusters.setColorAt(placed, new THREE.Color(palette[Math.floor(Math.random() * palette.length)]));
    placed++;
  }
  clusters.castShadow = true;
  clusters.receiveShadow = true;
  canopy.add(clusters);
  return canopy;
}

function createBroadleafTree(x, z, height = 7, radius = 3.2, groundY = -3.58, leafColor = 0x426832) {
  const tree = new THREE.Group();
  tree.position.set(x, groundY, z);
  const bark = new THREE.MeshStandardMaterial({ color: 0x493222, roughness: 0.94 });
  const trunkPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.12, height * 0.28, 0.03),
    new THREE.Vector3(0.12, height * 0.58, -0.04), new THREE.Vector3(0, height * 0.84, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkPath, 18, 0.32, 10, false), bark);
  trunk.castShadow = true;
  tree.add(trunk);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.25;
    const start = new THREE.Vector3(0, height * (0.64 + (i % 2) * 0.04), 0);
    const end = new THREE.Vector3(Math.cos(a) * radius * 0.72, height * (0.77 + (i % 3) * 0.025), Math.sin(a) * radius * 0.72);
    const branchCurve = new THREE.QuadraticBezierCurve3(start, new THREE.Vector3(end.x * 0.45, end.y + 0.45, end.z * 0.45), end);
    const branch = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 12, 0.13, 7, false), bark);
    branch.castShadow = true;
    tree.add(branch);
  }
  const crown = makeTreeCrown(leafColor, radius, 0.72);
  crown.position.set(0, height * 0.8, 0);
  tree.add(crown);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rootCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.36, 0),
      new THREE.Vector3(Math.cos(a) * 0.52, 0.05, Math.sin(a) * 0.52),
      new THREE.Vector3(Math.cos(a) * 1.12, 0.025, Math.sin(a) * 1.12)
    );
    const root = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 10, 0.13, 7, false), bark);
    tree.add(root);
  }
  return tree;
}

function createPalmTree(height = 6.2, lean = 0.35) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4f33, roughness: 0.92 });
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 2.2, height * 0.55, 0),
    new THREE.Vector3(lean * 4.0, height, 0)
  );
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.24, 8, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const top = curve.getPoint(1);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2e6f32,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const leafGeo = new THREE.ConeGeometry(0.45, 2.8, 4);
    leafGeo.scale(1, 1, 0.16);
    leafGeo.translate(0, 1.2, 0);
    leafGeo.rotateX(Math.PI * 0.42 + (i % 2) * 0.16);
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.copy(top);
    leaf.rotation.y = a;
    g.add(leaf);
  }
  return g;
}

function createDjembe(x, y, z, scale = 1) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c2f18, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xebd9be, roughness: 0.88 });
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.45, 0),
        new THREE.Vector2(0.32, 0.7),
        new THREE.Vector2(0.55, 1.3),
        new THREE.Vector2(0.68, 1.7),
        new THREE.Vector2(0.66, 1.76),
      ],
      20
    ),
    woodMat
  );
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 20), skinMat);
  head.position.y = 1.73;
  g.add(body, head);
  g.scale.setScalar(scale);
  g.position.set(x, y, z);
  return g;
}

function createCalabash(x, y, z, scale = 1, color = 0xb56d33) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b2210, roughness: 0.8 });
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.52, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    mat
  );
  bowl.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.04, 8, 20), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.08;
  g.add(bowl, rim);
  g.scale.setScalar(scale);
  g.position.set(x, y + 0.48 * scale, z);
  return g;
}

function createBuildingWindowTexture(seed = 1) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e1624';
  ctx.fillRect(0, 0, 128, 256);

  for (let r = 0; r < 14; r++) {
    for (let col = 0; col < 5; col++) {
      const hash = Math.abs(Math.sin((r * 13.7 + col * 7.3 + seed * 3.1) * 43.2));
      if (hash > 0.42) {
        ctx.fillStyle = hash > 0.85 ? '#ffe394' : hash > 0.65 ? '#93c5fd' : '#fcd116';
        ctx.globalAlpha = 0.45 + (hash - 0.42) * 0.8;
        ctx.fillRect(10 + col * 23, 12 + r * 17, 14, 10);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClayBrickTexture(baseHex = '#9c4d2e', stripeHex = '#e0b048') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle earthen banco plaster texture
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,220,180,0.06)' : 'rgba(40,18,8,0.1)';
    ctx.fillRect(x, y, 16 + Math.random() * 24, 6 + Math.random() * 10);
  }

  // Painted royal bas-relief frieze band across mid-wall
  ctx.fillStyle = 'rgba(48, 22, 10, 0.35)';
  ctx.fillRect(0, 96, 512, 54);
  ctx.fillStyle = stripeHex;
  for (let x = 16; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 123);
    ctx.lineTo(x + 20, 105);
    ctx.lineTo(x + 40, 123);
    ctx.lineTo(x + 20, 141);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createThatchTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a88044';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? '#8c6732' : '#c79f5a';
    ctx.fillRect(x, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function buildAllMapProps(scene) {
  const groups = {};
  const animatedRefs = { pirogue: null, palms: [], cityLights: [], waterRipples: [] };

  const abomeyClayTex = createClayBrickTexture('#9c4d2e', '#e5b34c');
  const bancoTex = createClayBrickTexture('#b08b69', '#6e4526');
  const thatchTex = createThatchTexture();

  // ── 1. PALAIS D'ABOMEY (Properly grounded columns + lintel beam + aligned thatched roof) ──
  const abomey = new THREE.Group();
  const abomeyGroundY = -3.58;
  const beamY = 4.6;
  const pillarH = beamY - abomeyGroundY; // 8.18m solidly grounded to courtyard
  const clayMat = new THREE.MeshStandardMaterial({ map: abomeyClayTex, roughness: 0.9 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: thatchTex, roughness: 0.96 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x452613, roughness: 0.85 });

  // Royal earthen palace pillars grounded firmly on courtyard floor
  for (let i = -2; i <= 2; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, pillarH, 14), clayMat);
    col.position.set(i * 5.2, abomeyGroundY + pillarH * 0.5, -11.2);
    col.castShadow = true;
    col.receiveShadow = true;
    abomey.add(col);
    // Timber capital block supporting the roof beam squarely
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 1.55), timberMat);
    cap.position.set(i * 5.2, beamY - 0.14, -11.2);
    abomey.add(cap);
    // Shallow painted relief panels make the palace court read as earthen masonry.
    const relief = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.72, 0.035), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x7e3c27 : 0xa45a35, roughness: 0.94 }));
    relief.position.set(i * 5.2, 1.35, -11.99);
    abomey.add(relief);
    for (let k = 0; k < 3; k++) {
      const inset = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.025), new THREE.MeshStandardMaterial({ color: 0xd0a05f, roughness: 0.9 }));
      inset.position.set(i * 5.2 - 0.42 + k * 0.42, 1.35, -11.96);
      abomey.add(inset);
    }
  }
  const wallH = pillarH;
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(24.8, wallH, 1.1), clayMat);
  wallBack.position.set(0, abomeyGroundY + wallH * 0.5, -12.6);
  wallBack.receiveShadow = true;
  abomey.add(wallBack);

  // Dark royal palace doorway arch centered cleanly on back wall
  const doorArch = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 4.8, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x1e0e06, roughness: 0.95 })
  );
  doorArch.position.set(0, abomeyGroundY + 2.4, -12.02);
  abomey.add(doorArch);

  // Master horizontal timber lintel beam resting flush across all 5 pillars & back wall
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.48, 2.5), timberMat);
  lintel.position.set(0, beamY + 0.24, -11.9);
  lintel.castShadow = true;
  abomey.add(lintel);

  // Perfectly aligned pitched thatched royal roof resting squarely on the lintel beam!
  const roofShape = new THREE.Shape();
  const roofHalfDepth = 4.2;
  const roofPeakH = 3.85;
  roofShape.moveTo(-roofHalfDepth, 0);
  roofShape.lineTo(roofHalfDepth, 0);
  roofShape.lineTo(0, roofPeakH);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 27.6,
    bevelEnabled: false,
  });
  roofGeo.rotateY(Math.PI / 2); // Extrude along X axis
  roofGeo.translate(-13.8, 0, 0); // Center on X = 0
  const roof = new THREE.Mesh(roofGeo, thatchMat);
  roof.position.set(0, beamY + 0.42, -11.9); // Eaves sit firmly flush on the timber beam
  roof.castShadow = true;
  roof.receiveShadow = true;
  abomey.add(roof);

  // Timber ridge beam along the roof peak
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 28.0, 10), timberMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.set(0, beamY + 0.42 + roofPeakH, -11.9);
  abomey.add(ridge);

  // Traditional djembe & carved calabash near the mat
  abomey.add(createDjembe(-9.6, -0.02, -3.4, 0.95));
  abomey.add(createCalabash(8.4, 0.05, 1.8, 0.95));
  abomey.add(createCalabash(-8.4, 0.05, 3.1, 0.72, 0xc98a3c));
  abomey.add(createBroadleafTree(-16.2, -13.5, 7.2, 3.0, abomeyGroundY, 0x49652f));
  abomey.add(createBroadleafTree(16.2, -13.5, 7.8, 3.3, abomeyGroundY, 0x526b34));
  groups.abomey = abomey;

  // ── 2. GANVIÉ (Cité Lacustre sur l'Eau) ──
  const ganvie = new THREE.Group();
  const stiltMat = new THREE.MeshStandardMaterial({ color: 0x4d3522, roughness: 0.92 });
  // Wooden stilts holding up the table deck above the lagoon
  [
    [-7.8, -4.5],
    [7.8, -4.5],
    [-7.8, 4.5],
    [7.8, 4.5],
  ].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.8, 10), stiltMat);
    p.position.set(x, -1.8, z);
    ganvie.add(p);
  });
  // Floating wooden pirogue (canoë traditionnel) beside the deck
  const pirogue = new THREE.Group();
  const hullGeo = new THREE.SphereGeometry(1.15, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  hullGeo.scale(2.9, 0.68, 0.88);
  const hull = new THREE.Mesh(
    hullGeo,
    new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.82 })
  );
  const paddle = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.08, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x8a5b32, roughness: 0.8 })
  );
  paddle.position.set(0.3, 0.08, 0.35);
  paddle.rotation.y = 0.28;
  pirogue.add(hull, paddle);
  pirogue.position.set(-10.8, -3.05, -5.8);
  pirogue.rotation.y = 0.42;
  ganvie.add(pirogue);
  animatedRefs.pirogue = pirogue;
  // Distant stilt huts silhouettes
  [-13, -9, -5, -1, 3, 7, 11, 15].forEach((hx, idx) => {
    const hut = new THREE.Group();
    for (const sx of [-1.2, 1.2]) {
      for (const sz of [-1.0, 1.0]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.0, 8), stiltMat);
        leg.position.set(sx, -0.9, sz);
        hut.add(leg);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.14, 2.65), stiltMat);
    deck.position.y = 1.1;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.8, 2.4),
      new THREE.MeshStandardMaterial({ color: idx % 2 ? 0x9b754e : 0x80603f, roughness: 0.92 })
    );
    wall.position.y = 2.0;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.6, 0.07), new THREE.MeshStandardMaterial({ color: 0x352319, roughness: 0.92 }));
    door.position.set(0, 1.9, 1.24);
    const windowFrameMat = new THREE.MeshStandardMaterial({ color: 0x49301e, roughness: 0.9 });
    for (const wx of [-0.88, 0.88]) {
      const window = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.08), windowFrameMat);
      window.position.set(wx, 2.35, 1.23);
      hut.add(window);
    }
    const hRoof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 1.25, 8), thatchMat);
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.y = 3.55;
    hut.add(deck, wall, door, hRoof);
    hut.position.set(hx, -0.6, -15.5 - (idx % 2) * 3.5);
    ganvie.add(hut);
  });

  // Soft expanding ripples around the pirogue and stilt-house posts
  const rippleSpots = [
    [-10.8, -5.8], [-8.2, -5.2], [-6.6, -4.7],
    [-12.0, -4.8], [-9.0, -3.8], [7.8, -4.5], [7.8, 4.5],
  ];
  rippleSpots.forEach(([x, z], idx) => {
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0x9be9e8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.018, 6, 36), rippleMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, -3.48 + (idx % 2) * 0.006, z);
    ring.userData.phase = idx / rippleSpots.length;
    ganvie.add(ring);
    animatedRefs.waterRipples.push(ring);
  });
  groups.ganvie = ganvie;

  // ── 3. PLAGE DE OUIDAH ──
  const ouidah = new THREE.Group();
  // Monumental "Porte du Non-Retour" arch silhouette on the coastal horizon
  const gateMat = new THREE.MeshStandardMaterial({ color: 0xb86646, roughness: 0.85 });
  const gLeft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.2), gateMat);
  gLeft.position.set(-2.6, -0.4, -15.5);
  const gRight = gLeft.clone();
  gRight.position.x = 2.6;
  const gTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.6, 1.5), gateMat);
  gTop.position.set(0, 3.0, -15.5);
  const gCrown = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.5, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xd9a841, roughness: 0.5 })
  );
  gCrown.position.set(0, 4.0, -15.5);
  ouidah.add(gLeft, gRight, gTop, gCrown);
  // Coconut palm trees swaying gently along beach sides
  const palm1 = createPalmTree(6.8, 0.42);
  palm1.position.set(-10.8, -3.58, -6.2);
  const palm2 = createPalmTree(5.8, -0.35);
  palm2.position.set(10.6, -3.58, -7.2);
  ouidah.add(palm1, palm2);
  animatedRefs.palms.push(palm1, palm2);
  ouidah.add(createBroadleafTree(-15.0, -10.2, 6.8, 2.8, -3.58, 0x4d7338));
  ouidah.add(createBroadleafTree(15.0, -11.6, 7.4, 3.0, -3.58, 0x5a7838));
  // Coral starfish & shells on warm sand
  const starMat = new THREE.MeshStandardMaterial({ color: 0xd96b43, roughness: 0.78 });
  const star = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.1, 5), starMat);
  star.position.set(7.6, -3.51, 3.6);
  ouidah.add(star);
  groups.ouidah = ouidah;

  // ── 4. SAVANE PENDJARI (No cones! Realistic baobab with roots & limbs, kopje rocks, organic grass blades) ──
  const pendjari = new THREE.Group();
  const savY = -3.58; // Rests flush on the cracked ochre savanna earth
  const baoMat = new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.96 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x3f5424, roughness: 0.92 });

  // Iconic massive African Baobab tree with tapered trunk, buttress roots & spreading limbs
  const baobab = new THREE.Group();
  baobab.position.set(-10.8, savY, -13.5);
  const baoProfile = [
    new THREE.Vector2(2.45, 0),
    new THREE.Vector2(2.05, 0.8),
    new THREE.Vector2(1.72, 2.2),
    new THREE.Vector2(1.55, 4.4),
    new THREE.Vector2(1.22, 6.2),
    new THREE.Vector2(0.85, 6.8),
  ];
  const baoTrunk = new THREE.Mesh(new THREE.LatheGeometry(baoProfile, 16), baoMat);
  baoTrunk.castShadow = true;
  baobab.add(baoTrunk);
  // Spreading baobab branches + layered canopy crowns
  [
    [0.9, 6.4, 0.5, 0.45, 0.55, 2.2],
    [-1.1, 6.2, 0.3, -0.5, -0.35, 2.4],
    [0.1, 6.6, -1.0, -0.45, 0.1, 2.1],
    [-0.5, 6.5, 1.0, 0.35, -0.4, 1.9],
  ].forEach(([bx, by, bz, rx, rz, cr]) => {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 3.2, 8), baoMat);
    branch.position.set(bx, by + 0.5, bz);
    branch.rotation.set(rx, 0, rz);
    baobab.add(branch);
    const crown = makeTreeCrown(0x4a6128, cr, 0.44);
    crown.position.set(bx * 2.1, by + 2.0, bz * 2.1);
    baobab.add(crown);
  });
  const topCrown = makeTreeCrown(0x526a2e, 2.6, 0.38);
  topCrown.position.set(0, 8.9, 0);
  baobab.add(topCrown);
  pendjari.add(baobab);

  // Flat-top Acacia umbrella tree on the right horizon with multi-branch canopy
  const acacia = new THREE.Group();
  acacia.position.set(11.6, savY, -14.0);
  const acTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, 5.2, 10), baoMat);
  acTrunk.position.y = 2.6;
  acTrunk.rotation.z = 0.08;
  acacia.add(acTrunk);
  [
    [0, 5.4, 0, 3.4],
    [-1.8, 5.0, 0.6, 2.1],
    [1.9, 5.1, -0.5, 2.2],
  ].forEach(([cx, cy, cz, cr]) => {
    const c = makeTreeCrown(0x4d6226, cr, 0.22);
    c.position.set(cx, cy, cz);
    acacia.add(c);
  });
  pendjari.add(acacia);

  // Sculpted stacked laterite kopje boulders (realistic rounded savanna outcrops)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a4e2c, roughness: 0.94 });
  const rockDarkMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: 0.96 });
  [
    [-9.5, savY + 0.55, -6.2, 1.5, 0.72, 1.1],
    [-11.2, savY + 0.95, -7.1, 1.9, 0.95, 1.3],
    [9.8, savY + 0.45, -5.4, 1.3, 0.6, 1.0],
    [11.4, savY + 0.85, -6.8, 1.75, 0.88, 1.25],
    [8.8, savY + 0.35, 3.8, 0.95, 0.45, 0.8],
  ].forEach(([x, y, z, sx, sy, sz], i) => {
    const r = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.0, 1),
      i % 2 === 0 ? rockMat : rockDarkMat
    );
    r.scale.set(sx, sy, sz);
    r.position.set(x, y, z);
    r.rotation.set(i * 0.25, i * 0.9, 0.1);
    r.castShadow = true;
    r.receiveShadow = true;
    pendjari.add(r);
  });

  // Distant warm golden savanna rolling hills framing the horizon
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x733d1e, roughness: 0.98 });
  [
    [-16, savY - 0.5, -28, 16, 4.2, 8],
    [14, savY - 0.5, -30, 18, 5.0, 9],
    [0, savY - 0.8, -32, 22, 3.4, 7],
  ].forEach(([hx, hy, hz, sx, sy, sz]) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), hillMat);
    h.scale.set(sx, sy, sz);
    h.position.set(hx, hy, hz);
    pendjari.add(h);
  });

  // Grounded savanna campfire lantern & carved calabash bowl beside the table
  pendjari.add(createCalabash(-8.4, 0.05, 1.4, 0.85, 0xb56d33));
  pendjari.add(createDjembe(10.6, savY, -2.8, 1.15));

  // Subtle flat crossed natural dry-grass blades (replacing the cone shapes!)
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xa8823c,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  const bladeGeo = new THREE.PlaneGeometry(0.14, 0.85, 1, 3);
  const bPos = bladeGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const y = bPos.getY(i);
    const t = (y + 0.425) / 0.85;
    bPos.setX(i, bPos.getX(i) * (1 - t * 0.85)); // Taper tip
    bPos.setZ(i, t * t * 0.22); // Gentle natural curve
  }
  bladeGeo.computeVertexNormals();
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const dist = 11.8 + (i % 3) * 1.9;
    const clump = new THREE.Group();
    clump.position.set(Math.cos(a) * dist, savY + 0.36, Math.sin(a) * dist * 0.72 - 3.5);
    for (let b = 0; b < 5; b++) {
      const blade = new THREE.Mesh(bladeGeo, b % 2 === 0 ? bladeMat : leafDarkMat);
      blade.rotation.y = (b / 5) * Math.PI * 2 + i * 0.4;
      blade.rotation.x = 0.28 + (b % 2) * 0.14;
      blade.scale.y = 0.75 + ((i + b) % 3) * 0.22;
      clump.add(blade);
    }
    pendjari.add(clump);
  }
  groups.pendjari = pendjari;

  // ── 5. NUIT COTONOU (Realistic 3D modern illuminated administrative complex & boulevard) ──
  const cotonou = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.58, metalness: 0.12 });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162436,
    roughness: 0.14,
    metalness: 0.72,
    clearcoat: 0.9,
  });
  const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xffdf99 });
  const streetMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.55 });

  // Illuminated avenue road running past behind the board
  const road = new THREE.Mesh(new THREE.BoxGeometry(44, 0.12, 5.2), streetMat);
  road.position.set(0, -3.58, -10.5);
  cotonou.add(road);
  for (let x = -18; x <= 18; x += 3.2) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.14, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xfcd116 })
    );
    dash.position.set(x, -3.57, -10.5);
    cotonou.add(dash);
  }

  // Main modern multi-story glowing white administrative complex (left-center)
  const complex = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.6, 5.4), concreteMat);
  core.position.y = 1.8;
  complex.add(core);
  // 4 sculpted horizontal illuminated floor bands & recessed glass balconies
  for (let floor = 0; floor < 4; floor++) {
    const fy = 0.55 + floor * 0.85;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(11.75, 0.48, 5.55), darkGlassMat);
    glass.position.y = fy;
    complex.add(glass);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(11.82, 0.12, 5.62), warmGlowMat);
    glow.position.y = fy + 0.24;
    complex.add(glow);
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(12.05, 0.14, 5.85), concreteMat);
    ledge.position.y = fy - 0.28;
    complex.add(ledge);
      for (const side of [-1, 1]) {
        for (let col = 0; col < 6; col++) {
          const x = -4.45 + col * 1.78;
          const lit = (col * 3 + floor * 2 + (side > 0 ? 1 : 0)) % 5 < 2;
          const pane = new THREE.Mesh(
            new THREE.BoxGeometry(0.86, 0.34, 0.045),
            lit ? new THREE.MeshBasicMaterial({ color: floor % 2 ? 0xffd58a : 0xf4b85e }) : darkGlassMat
          );
          pane.position.set(x, fy, side * 2.82);
          complex.add(pane);
        }
      }
  }
  // Vertical architectural pilasters
  for (let px = -5.4; px <= 5.4; px += 1.8) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.85, 5.9), concreteMat);
    p.position.set(px, 1.9, 0);
    complex.add(p);
  }
  // Rooftop cornice + warm skylight panels
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(12.15, 0.26, 5.95), concreteMat);
  roofCap.position.y = 3.72;
  complex.add(roofCap);
  complex.position.set(-4.2, -3.55, -16.2);
  complex.rotation.y = 0.18;
  cotonou.add(complex);

  // Flanking modern glass towers on the right skyline
  [
    [6.5, 6.2, -17.5, 2.8],
    [10.4, 8.1, -18.2, 2.6],
    [14.0, 5.2, -16.8, 2.9],
  ].forEach(([tx, th, tz, tw], idx) => {
    const winTex = createBuildingWindowTexture(idx + 3);
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x1c2738,
      map: winTex,
      emissive: 0xffffff,
      emissiveMap: winTex,
      emissiveIntensity: 0.78,
      roughness: 0.35,
      metalness: 0.65,
    });
    const twMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), towerMat);
    twMesh.position.set(tx, th * 0.5 - 3.6, tz);
    cotonou.add(twMesh);
    // Benin tri-color LED crown
    const crownCol = [0x00c979, 0xfcd116, 0xe8112d][idx % 3];
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(tw + 0.12, 0.16, tw + 0.12),
      new THREE.MeshBasicMaterial({ color: crownCol })
    );
    crown.position.set(tx, th - 3.55, tz);
    cotonou.add(crown);
  });

  // Warm avenue streetlamps lining the boulevard
  for (let lx = -12; lx <= 12; lx += 6) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
    );
    pole.position.set(lx, -2.2, -8.2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), warmGlowMat);
    bulb.position.set(lx, -0.75, -8.2);
    cotonou.add(pole, bulb);
  }

  // Subtle modern Benin tri-color LED edge bars around the table
  [
    [0x008751, -5.2],
    [0xfcd116, 0],
    [0xe8112d, 5.2],
  ].forEach(([col, x]) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(5.1, 0.08, 0.12),
      new THREE.MeshBasicMaterial({ color: col })
    );
    bar.position.set(x, 0.06, -4.65);
    cotonou.add(bar);
  });
  groups.cotonou = cotonou;
  cotonou.add(createBroadleafTree(-17.0, -12.4, 7.0, 2.8, -3.58, 0x315c38));
  cotonou.add(createBroadleafTree(17.0, -11.3, 6.6, 2.6, -3.58, 0x3a643a));

  // ── 6. TATA SOMBA (Natitingou / Atacora) ──
  const natitingou = new THREE.Group();
  const bancoMat = new THREE.MeshStandardMaterial({ map: bancoTex, roughness: 0.94 });
  const createTata = (x, z, scale = 1) => {
    const t = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4, 2.8), bancoMat);
    base.position.y = 1.2;
    t.add(base);
    const doorway = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.55, 0.12), new THREE.MeshStandardMaterial({ color: 0x38251a, roughness: 0.94 }));
    doorway.position.set(0, 0.8, 1.43);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 0.2), thatchMat);
    lintel.position.set(0, 1.68, 1.43);
    t.add(doorway, lintel);
    [
      [-1.7, -1.2],
      [1.7, -1.2],
      [-1.7, 1.2],
      [1.7, 1.2],
      [0, -1.35],
    ].forEach(([tx, tz]) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 3.2, 16), bancoMat);
      tower.position.set(tx, 1.6, tz);
      const eave = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 16), thatchMat);
      eave.position.set(tx, 3.18, tz);
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.82, 16), thatchMat);
      hat.position.set(tx, 3.62, tz);
      t.add(tower, hat);
      t.add(eave);
    });
    // Rounded granary forms sit above the compact earthen towers.
    const granary = new THREE.Mesh(new THREE.SphereGeometry(0.66, 18, 14), bancoMat);
    granary.scale.set(1, 0.9, 1);
    granary.position.set(0, 3.62, -1.36);
    const granaryCap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.54, 16), thatchMat);
    granaryCap.position.set(0, 4.22, -1.36);
    t.add(granary, granaryCap);
    t.scale.setScalar(scale);
    t.position.set(x, -3.6, z);
    return t;
  };
  natitingou.add(createTata(-7.8, -12.8, 1.0));
  natitingou.add(createTata(7.6, -13.5, 0.9));
  natitingou.add(createBroadleafTree(-13.7, -9.0, 6.6, 2.8, -3.58, 0x526b36));
  natitingou.add(createBroadleafTree(13.8, -9.8, 7.2, 3.1, -3.58, 0x627740));
  // Atacora mountain stones behind
  const mtnMat = new THREE.MeshStandardMaterial({ color: 0x6e5d52, roughness: 0.95 });
  const mtn1 = new THREE.Mesh(new THREE.ConeGeometry(9.5, 8.2, 7), mtnMat);
  mtn1.position.set(0, 0.5, -24.0);
  natitingou.add(mtn1);
  // Clay pottery vase on table side
  natitingou.add(createCalabash(-8.3, 0.05, 2.5, 0.85, 0x9c5534));
  groups.natitingou = natitingou;

  // ── 7. PLACE DE L'AMAZONE (Cotonou — Iconic Monument de l'Amazone & Esplanade) ──
  const amazone = new THREE.Group();
  const plazaY = -3.58; // Rests flush on the granite esplanade ground

  const bronzeStatueMat = new THREE.MeshStandardMaterial({
    color: 0x5c4632, // Rich dark monumental bronze patina
    roughness: 0.34,
    metalness: 0.82,
  });
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x3b3530, // Dark sculpted granite plinth
    roughness: 0.55,
    metalness: 0.18,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6b43e,
    roughness: 0.25,
    metalness: 0.92,
  });
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x266335, // Manicured tropical green lawn
    roughness: 0.94,
  });
  const stepMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c5,
    roughness: 0.72,
  });

  // Circular stepped monumental base + shallow reflecting basin ring
  const monument = new THREE.Group();
  monument.position.set(0, plazaY, -19.5);

  const basinRim = new THREE.Mesh(new THREE.CylinderGeometry(7.9, 8.2, 0.34, 48), stepMat);
  basinRim.position.y = 0.17;
  const basinWater = new THREE.Mesh(
    new THREE.CylinderGeometry(7.45, 7.45, 0.36, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x165e73, roughness: 0.1, metalness: 0.3, clearcoat: 0.95 })
  );
  basinWater.position.y = 0.19;
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.7, 0.42, 42), stepMat);
  step1.position.y = 0.42;
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.4, 0.4, 42), stepMat);
  step2.position.y = 0.8;
  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.45, 0.45, 42), lawnMat);
  baseRing.position.y = 1.18;
  monument.add(basinRim, basinWater, step1, step2, baseRing);

  // Tall sculpted tapered granite pedestal with fluted vertical ribs & golden royal bands
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.75, 4.9, 32), pedestalMat);
  plinth.position.y = 3.65;
  plinth.castShadow = true;
  monument.add(plinth);
  for (let ri = 0; ri < 12; ri++) {
    const a = (ri / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.5, 0.22), stepMat);
    rib.position.set(Math.cos(a) * 2.48, 3.65, Math.sin(a) * 2.48);
    rib.rotation.y = -a + Math.PI * 0.5;
    monument.add(rib);
  }
  for (const [bandY, bandR] of [
    [1.65, 2.68],
    [3.85, 2.52],
    [5.95, 2.34],
  ]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(bandR, 0.085, 10, 36), goldTrimMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = bandY;
    monument.add(band);
  }

  // Heroic multi-part bronze statue of the Amazone (Mino warrior) sculpted with LatheGeometry
  const statue = new THREE.Group();
  statue.position.y = 6.12;

  // Sculpted standing bronze base plate
  const sPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.15, 0.32, 28), bronzeStatueMat);
  sPlate.position.y = 0.16;
  statue.add(sPlate);

  // Dynamic striding legs (thighs + knees + calves + sculpted sandals)
  const addWarriorLeg = (x, z, thighRx, kneeRx) => {
    const legG = new THREE.Group();
    legG.position.set(x, 2.25, z);
    legG.rotation.x = thighRx;
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.05, 8, 12), bronzeStatueMat);
    thigh.position.y = -0.62;
    legG.add(thigh);
    const kneeG = new THREE.Group();
    kneeG.position.set(0, -1.2, 0);
    kneeG.rotation.x = kneeRx;
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.95, 8, 12), bronzeStatueMat);
    calf.position.y = -0.58;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.78), bronzeStatueMat);
    foot.position.set(0, -1.08, 0.2);
    kneeG.add(calf, foot);
    legG.add(kneeG);
    statue.add(legG);
  };
  addWarriorLeg(-0.52, 0.28, -0.32, 0.28);
  addWarriorLeg(0.52, -0.18, 0.24, 0.12);

  // Sculpted pleated warrior loincloth & draped battle tunic (LatheGeometry silhouette)
  const skirtProfile = [
    new THREE.Vector2(1.48, 0),
    new THREE.Vector2(1.36, 0.65),
    new THREE.Vector2(1.08, 1.45),
    new THREE.Vector2(0.76, 2.15),
    new THREE.Vector2(0.56, 2.48),
  ];
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtProfile, 24), bronzeStatueMat);
  skirt.scale.set(1.05, 1.0, 0.85);
  skirt.position.set(0, 1.35, 0.02);
  statue.add(skirt);

  // Ornate gold warrior waist belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.12, 10, 24), goldTrimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.05, 0.85, 1);
  belt.position.set(0, 3.65, 0.05);
  statue.add(belt);

  // Dramatic billowing cape / sash curving back in the coastal wind
  const capeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 4.9, -0.42),
    new THREE.Vector3(0, 3.4, -1.55),
    new THREE.Vector3(0, 1.5, -2.05)
  );
  const cape = new THREE.Mesh(
    new THREE.TubeGeometry(capeCurve, 14, 0.52, 8, false),
    bronzeStatueMat
  );
  cape.scale.set(1.25, 1, 0.35);
  statue.add(cape);

  // Sculpted anatomical upper torso (waisted female warrior silhouette)
  const torsoProfile = [
    new THREE.Vector2(0.56, 0),
    new THREE.Vector2(0.68, 0.55),
    new THREE.Vector2(0.78, 1.15),
    new THREE.Vector2(0.92, 1.65),
    new THREE.Vector2(0.58, 2.02),
    new THREE.Vector2(0.26, 2.15),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 22), bronzeStatueMat);
  torso.scale.set(1.05, 1, 0.68);
  torso.position.set(0, 3.62, 0.08);
  statue.add(torso);

  // Crossed royal leather/gold ammunition sash across chest
  const sashBand = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.095, 8, 24), goldTrimMat);
  sashBand.position.set(0, 4.65, 0.14);
  sashBand.rotation.set(0.22, 0, 0.68);
  statue.add(sashBand);

  // Sculpted proud head, neck, jawline, and traditional braided warrior coiffure
  const sNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.58, 14), bronzeStatueMat);
  sNeck.position.set(0, 5.75, 0.14);
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.52, 22, 18), bronzeStatueMat);
  sHead.scale.set(0.86, 1.12, 0.96);
  sHead.position.set(0, 6.32, 0.18);
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.42, 12), bronzeStatueMat);
  jaw.rotation.x = Math.PI;
  jaw.position.set(0, 5.95, 0.34);
  const crownCap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.38, 18), bronzeStatueMat);
  crownCap.position.set(0, 6.72, 0.08);
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.065, 8, 22), goldTrimMat);
  headband.rotation.x = Math.PI / 2 - 0.14;
  headband.position.set(0, 6.56, 0.16);
  statue.add(sNeck, sHead, jaw, crownCap, headband);

  // Right arm raised heroically holding the tall historic rifle/bayonet silhouette
  const rShoulder = new THREE.Group();
  rShoulder.position.set(0.92, 5.15, 0.18);
  rShoulder.rotation.set(-0.55, 0, -0.35);
  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.92, 6, 10), bronzeStatueMat);
  rUpper.position.y = -0.45;
  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.88, 6, 10), bronzeStatueMat);
  rFore.position.set(0.28, -0.95, 0.48);
  rFore.rotation.x = -1.1;
  rShoulder.add(rUpper, rFore);
  statue.add(rShoulder);

  const rifleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 6.8, 12), goldTrimMat);
  rifleShaft.position.set(1.42, 6.35, 0.78);
  rifleShaft.rotation.z = -0.08;
  const rifleButt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.44), bronzeStatueMat);
  rifleButt.position.set(1.18, 3.25, 0.72);
  rifleButt.rotation.z = -0.08;
  const bayonet = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.25, 8), goldTrimMat);
  bayonet.position.set(1.72, 10.2, 0.78);
  statue.add(rifleShaft, rifleButt, bayonet);

  // Left arm raised powerfully holding the curved bronze Gubasa sword
  const lShoulder = new THREE.Group();
  lShoulder.position.set(-0.92, 5.05, 0.24);
  lShoulder.rotation.set(-0.68, 0, 0.46);
  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.88, 6, 10), bronzeStatueMat);
  lUpper.position.y = -0.45;
  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.82, 6, 10), bronzeStatueMat);
  lFore.position.set(-0.22, -0.92, 0.42);
  lFore.rotation.x = -0.95;
  lShoulder.add(lUpper, lFore);
  statue.add(lShoulder);

  const gubasa = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.7, 0.42), goldTrimMat);
  gubasa.position.set(-1.68, 6.15, 0.95);
  gubasa.rotation.set(0.28, 0, 0.48);
  const gubasaTip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 6), goldTrimMat);
  gubasaTip.position.set(-2.22, 7.55, 1.25);
  gubasaTip.rotation.set(0.28, 0, 0.48);
  statue.add(gubasa, gubasaTip);

  monument.add(statue);

  // Dramatic warm architectural uplights illuminating the monument at dusk
  const monumentLight = new THREE.PointLight(0xffd27a, 18, 32, 1.25);
  monumentLight.position.set(0, 8.2, 4.4);
  monument.add(monumentLight);
  const monumentRim = new THREE.PointLight(0x7dd3fc, 10, 26, 1.4);
  monumentRim.position.set(-4.5, 9.5, -3.5);
  monument.add(monumentRim);

  amazone.add(monument);

  // Manicured symmetrical green lawn beds flanking the esplanade
  for (const sx of [-11.5, 11.5]) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 12.0), lawnMat);
    bed.position.set(sx, plazaY + 0.11, -13.5);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.26, 12.4), stepMat);
    curb.position.set(sx, plazaY + 0.08, -13.5);
    amazone.add(curb, bed);
  }

  // Trio of Benin flagpoles (Green, Yellow, Red) flanking the monument
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.25 });
  const flagColors = [0x008751, 0xfcd116, 0xe8112d];
  flagColors.forEach((fc, idx) => {
    const fx = 9.2 + idx * 2.2;
    const fz = -17.0;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 7.6, 8), poleMat);
    pole.position.set(fx, plazaY + 3.8, fz);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.05, 0.06),
      new THREE.MeshStandardMaterial({ color: fc, roughness: 0.72 })
    );
    flag.position.set(fx + 0.9, plazaY + 7.0, fz);
    amazone.add(pole, flag);
  });

  // Elegant coastal palm trees framing the far left & right of Place de l'Amazone
  const aPalm1 = createPalmTree(7.4, 0.28);
  aPalm1.position.set(-14.2, plazaY, -12.0);
  const aPalm2 = createPalmTree(7.2, -0.25);
  aPalm2.position.set(14.5, plazaY, -11.5);
  amazone.add(aPalm1, aPalm2);
  animatedRefs.palms.push(aPalm1, aPalm2);
  amazone.add(createBroadleafTree(-12.4, -7.2, 6.2, 2.6, plazaY, 0x356638));
  amazone.add(createBroadleafTree(12.4, -7.2, 6.0, 2.5, plazaY, 0x44723a));

  // Sleek illuminated esplanade bollard lights along both sides
  const bollardBodyMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.7, roughness: 0.35 });
  const bollardGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe296 });
  for (let bz = -6; bz >= -16; bz -= 5) {
    for (const bx of [-7.4, 7.4]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 10), bollardBodyMat);
      b.position.set(bx, plazaY + 0.58, bz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.22, 10), bollardGlowMat);
      cap.position.set(bx, plazaY + 1.08, bz);
      amazone.add(b, cap);
    }
  }

  groups.amazone = amazone;

  // Kpassè sacred forest: a quiet grove of mature iroko silhouettes and mossy stones.
  const kpassè = new THREE.Group();
  const groveStone = new THREE.MeshStandardMaterial({ color: 0x53634a, roughness: 0.96 });
  const groveBark = new THREE.MeshStandardMaterial({ color: 0x493a29, roughness: 0.94 });
  for (const [x, z, h] of [[-13, -13, 8], [-9, -18, 10], [12, -15, 8.5], [15, -7, 7], [-15, -4, 7.5]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.86, h, 10), groveBark);
    trunk.position.set(x, h / 2 - 3.6, z);
    trunk.castShadow = true;
    const crown = makeTreeCrown(0x254b35, 2.3, 0.78);
    crown.position.set(x, h - 2.5, z);
    kpassè.add(trunk, crown);
    const rootMat = new THREE.MeshStandardMaterial({ color: 0x584631, roughness: 0.97 });
    for (let r = 0; r < 4; r++) {
      const angle = (r / 4) * Math.PI * 2;
      const rootCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x, -3.25, z),
        new THREE.Vector3(x + Math.cos(angle) * 0.72, -3.52, z + Math.sin(angle) * 0.72),
        new THREE.Vector3(x + Math.cos(angle) * 1.5, -3.55, z + Math.sin(angle) * 1.5)
      );
      const root = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 10, 0.15, 6, false), rootMat);
      root.castShadow = true;
      kpassè.add(root);
    }
    for (let i = 0; i < 3; i++) {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 + i * 0.12, 0), groveStone);
      stone.position.set(x + (i - 1) * 0.75, -3.25, z + 1.2);
      stone.scale.y = 0.55;
      kpassè.add(stone);
    }
  }
  const grovePath = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.1, 48), new THREE.MeshStandardMaterial({ color: 0x9a8359, roughness: 1 }));
  grovePath.rotation.x = -Math.PI / 2;
  grovePath.position.set(0, -3.53, -12);
  kpassè.add(grovePath);
  kpassè.add(createBroadleafTree(-4.8, -7.5, 8.2, 3.4, -3.58, 0x3c6434));
  kpassè.add(createBroadleafTree(5.5, -14.4, 9.0, 3.8, -3.58, 0x426d38));
  groups['kpassè'] = kpassè;

  // Dangbé courtyard: earthen walls and an abstract, coiled serpent motif on a low plinth.
  const dangbe = new THREE.Group();
  const shrineWall = new THREE.MeshStandardMaterial({ color: 0x9b6845, roughness: 0.93 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(25, 6.5, 0.8), shrineWall);
  wall.position.set(0, -0.35, -13);
  wall.receiveShadow = true;
  dangbe.add(wall);
  for (const x of [-11, -5.5, 0, 5.5, 11]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.4, 1.1), new THREE.MeshStandardMaterial({ color: 0x73452f, roughness: 0.88 }));
    pier.position.set(x, 0.1, -12.25);
    dangbe.add(pier);
  }
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0xc49a62, roughness: 0.82 }));
  altar.position.set(0, -2.9, -9.2);
  dangbe.add(altar);
  const coilCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.5, -1.9, -9.2), new THREE.Vector3(-2.1, -0.9, -9.0),
    new THREE.Vector3(-1.0, -0.25, -9.1), new THREE.Vector3(0.7, -0.45, -9.0),
    new THREE.Vector3(1.4, -1.1, -9.0), new THREE.Vector3(0.7, -1.65, -8.9),
    new THREE.Vector3(-0.2, -1.4, -8.8), new THREE.Vector3(-0.2, -0.65, -8.8),
    new THREE.Vector3(0.55, -0.8, -8.7), new THREE.Vector3(1.8, -1.1, -8.6),
  ]);
  const serpent = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 64, 0.22, 10, false), new THREE.MeshStandardMaterial({ color: 0x26704b, roughness: 0.45, metalness: 0.12 }));
  serpent.castShadow = true;
  dangbe.add(serpent);
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf2c75c }));
  eyes.position.set(1.76, -1.04, -8.39);
  dangbe.add(eyes);
  dangbe.add(createBroadleafTree(-14.0, -7.3, 6.8, 2.8, -3.58, 0x496d37));
  dangbe.add(createBroadleafTree(14.0, -7.3, 7.0, 2.9, -3.58, 0x3b6231));
  groups.dangbe = dangbe;

  // Add all groups hidden by default
  Object.values(groups).forEach((g) => {
    g.visible = false;
    scene.add(g);
  });

  return {
    setActive(mapId) {
      Object.entries(groups).forEach(([id, g]) => {
        g.visible = id === mapId;
      });
    },
    update(t) {
      if (animatedRefs.pirogue && ganvie.visible) {
        animatedRefs.pirogue.position.y = -3.05 + Math.sin(t * 1.4) * 0.06;
        animatedRefs.pirogue.rotation.z = Math.sin(t * 1.1) * 0.04;
      }
      if (ouidah.visible || amazone.visible) {
        animatedRefs.palms.forEach((p, idx) => {
          p.rotation.z = Math.sin(t * 0.9 + idx * 1.8) * 0.03;
        });
      }
      if (ganvie.visible) {
        animatedRefs.waterRipples.forEach((ring) => {
          const phase = (t * 0.34 + ring.userData.phase) % 1;
          const scale = 0.55 + phase * 2.6;
          ring.scale.set(scale, scale * 0.72, 1);
          ring.material.opacity = (1 - phase) * 0.2;
        });
      }
    },
  };
}
