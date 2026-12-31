import * as THREE from 'three';
import { createWoodTextures, createPagneTextures, createDahomeyBrassTexture } from './textures.js';

/**
 * Builds a realistic traditional Beninese carved hardwood table & two matching benches.
 * - Tabletop surface sits cleanly at y = -0.02 so the raffia mat, board, lamp, coins,
 *   and shells rest directly on it without moving any gameplay coordinates.
 * - Ground plane sits at y = -3.6 where table & bench legs firmly rest.
 */
export const GROUND_Y = -3.6;
export const TABLETOP_Y = -0.02;

function createCarvedLeg(height, topR, botR, woodMat, brassMat) {
  const g = new THREE.Group();

  // Turned & tapered hardwood leg profile
  const profile = [
    new THREE.Vector2(botR * 0.92, 0),
    new THREE.Vector2(botR, 0.22),
    new THREE.Vector2(botR * 0.78, 0.42),
    new THREE.Vector2(botR * 0.92, 0.65),
    new THREE.Vector2(topR * 0.86, height * 0.42),
    new THREE.Vector2(topR * 1.08, height * 0.5),
    new THREE.Vector2(topR * 0.86, height * 0.58),
    new THREE.Vector2(topR * 0.98, height * 0.88),
    new THREE.Vector2(topR * 1.05, height),
  ];
  const legGeo = new THREE.LatheGeometry(profile, 16);
  const leg = new THREE.Mesh(legGeo, woodMat);
  leg.castShadow = true;
  leg.receiveShadow = true;
  g.add(leg);

  // Brass foot ferrule resting on the ground
  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(botR * 1.02, botR * 0.96, 0.24, 16),
    brassMat
  );
  ferrule.position.y = 0.12;
  g.add(ferrule);

  // Decorative mid brass collar ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(topR * 1.02, 0.045, 8, 20),
    brassMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = height * 0.5;
  g.add(collar);

  return g;
}

function createTraditionalBench(woodMat, darkWoodMat, brassMat, pagneMat, zPos, length = 11.8) {
  const bench = new THREE.Group();
  const seatY = -1.68;
  const seatH = 0.24;
  const depth = 2.4;
  const legH = seatY - GROUND_Y - seatH * 0.5; // Reaches firmly down to GROUND_Y

  // 3 thick slatted wooden seat planks with authentic gaps
  const plankCount = 3;
  const plankGap = 0.08;
  const plankD = (depth - plankGap * (plankCount - 1)) / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const zOff = (i - 1) * (plankD + plankGap);
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(length, seatH, plankD),
      woodMat
    );
    plank.position.set(0, seatY, zOff);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bench.add(plank);
  }

  // Carved apron rails beneath the seat
  const railH = 0.34;
  const railZ = depth * 0.5 - 0.24;
  for (const sz of [-railZ, railZ]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(length - 1.1, railH, 0.16),
      darkWoodMat
    );
    rail.position.set(0, seatY - seatH * 0.5 - railH * 0.5 + 0.02, sz);
    rail.castShadow = true;
    rail.receiveShadow = true;
    bench.add(rail);
  }

  // Traditional woven Beninese pagne runner draped over the center of the bench
  const runnerGeo = new THREE.BoxGeometry(5.6, 0.06, depth + 0.18);
  const runner = new THREE.Mesh(runnerGeo, pagneMat);
  runner.position.set(0, seatY + seatH * 0.5 + 0.03, 0);
  runner.castShadow = true;
  runner.receiveShadow = true;
  bench.add(runner);

  // Draped side flaps hanging slightly over front & back edges of the bench
  for (const side of [-1, 1]) {
    const flap = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.36, 0.05),
      pagneMat
    );
    flap.position.set(0, seatY + seatH * 0.5 - 0.14, side * (depth * 0.5 + 0.09));
    flap.castShadow = true;
    bench.add(flap);
  }

  // 4 sculpted legs (two pairs at each end)
  const legX = length * 0.5 - 1.15;
  const legZ = depth * 0.5 - 0.42;
  for (const sx of [-legX, legX]) {
    for (const sz of [-legZ, legZ]) {
      const leg = createCarvedLeg(legH, 0.25, 0.22, darkWoodMat, brassMat);
      leg.position.set(sx, GROUND_Y, sz);
      bench.add(leg);
    }

    // Cross-brace joining each pair of side legs
    const cross = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.2, depth - 0.72),
      darkWoodMat
    );
    cross.position.set(sx, GROUND_Y + 0.68, 0);
    cross.castShadow = true;
    bench.add(cross);
  }

  // Long central stretcher beam joining left & right trestles
  const stretcher = new THREE.Mesh(
    new THREE.BoxGeometry(length - 2.1, 0.2, 0.24),
    woodMat
  );
  stretcher.position.set(0, GROUND_Y + 0.68, 0);
  stretcher.castShadow = true;
  stretcher.receiveShadow = true;
  bench.add(stretcher);

  // Subtle brass corner studs on bench seat ends
  const studGeo = new THREE.SphereGeometry(0.065, 10, 8);
  studGeo.scale(1, 0.45, 1);
  for (const sx of [-length * 0.5 + 0.28, length * 0.5 - 0.28]) {
    for (const sz of [-0.72, 0.72]) {
      const stud = new THREE.Mesh(studGeo, brassMat);
      stud.position.set(sx, seatY + seatH * 0.5 + 0.01, sz);
      bench.add(stud);
    }
  }

  bench.position.set(0, 0, zPos);
  return bench;
}

export function buildTraditionalTableAndBenches(scene) {
  const group = new THREE.Group();

  const woodTex = createWoodTextures();
  woodTex.map.repeat.set(2.2, 1.4);
  woodTex.bumpMap.repeat.set(2.2, 1.4);
  woodTex.roughnessMap.repeat.set(2.2, 1.4);

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.048,
    roughnessMap: woodTex.roughnessMap,
    color: 0xb98256, // Warm carved Iroko
    roughness: 0.68,
    metalness: 0.05,
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.04,
    color: 0x6f4326, // Deeper roasted hardwood for structure & legs
    roughness: 0.74,
    metalness: 0.04,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a841,
    roughness: 0.28,
    metalness: 0.88,
  });

  const pagneTex = createPagneTextures();
  const pagneMat = new THREE.MeshStandardMaterial({
    map: pagneTex.map,
    bumpMap: pagneTex.bumpMap,
    bumpScale: 0.032,
    roughness: 0.84,
    metalness: 0.03,
  });

  const friezeTex = createDahomeyBrassTexture();
  const friezeMat = new THREE.MeshStandardMaterial({
    map: friezeTex.map,
    bumpMap: friezeTex.bumpMap,
    bumpScale: 0.04,
    metalness: 0.82,
    roughness: 0.34,
  });

  // ── 1. TRADITIONAL CARVED BENINESE TABLE ──
  const tableW = 18.6;
  const tableD = 10.2;
  const topThickness = 0.44;
  const topCenterY = TABLETOP_Y - topThickness * 0.5; // Upper face aligns with the tabletop surface

  // Main solid hardwood slab
  const tabletop = new THREE.Mesh(
    new THREE.BoxGeometry(tableW, topThickness, tableD),
    woodMat
  );
  tabletop.position.y = topCenterY;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  group.add(tabletop);

  // Decorative carved outer trim frame hugging the tabletop edges
  const edgeTrimH = topThickness + 0.08;
  const frontTrim = new THREE.Mesh(
    new THREE.BoxGeometry(tableW + 0.28, edgeTrimH, 0.28),
    darkWoodMat
  );
  frontTrim.position.set(0, topCenterY - 0.02, tableD * 0.5 + 0.02);
  frontTrim.castShadow = true;
  const backTrim = frontTrim.clone();
  backTrim.position.z = -(tableD * 0.5 + 0.02);
  const leftTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, edgeTrimH, tableD + 0.28),
    darkWoodMat
  );
  leftTrim.position.set(-(tableW * 0.5 + 0.02), topCenterY - 0.02, 0);
  leftTrim.castShadow = true;
  const rightTrim = leftTrim.clone();
  rightTrim.position.x = tableW * 0.5 + 0.02;
  group.add(frontTrim, backTrim, leftTrim, rightTrim);

  // Subtle brass corner brackets reinforcing the 4 corners of the table
  const bracketGeo = new THREE.BoxGeometry(0.72, edgeTrimH + 0.04, 0.72);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const br = new THREE.Mesh(bracketGeo, brassMat);
      br.position.set(
        sx * (tableW * 0.5 - 0.14),
        topCenterY - 0.02,
        sz * (tableD * 0.5 - 0.14)
      );
      group.add(br);
    }
  }

  // Carved apron skirt underneath tabletop with Dahomean brass inlay band
  const apronH = 0.68;
  const apronY = -0.02 - topThickness - apronH * 0.5 + 0.02;
  const apronBox = new THREE.Mesh(
    new THREE.BoxGeometry(tableW - 1.6, apronH, tableD - 1.4),
    darkWoodMat
  );
  apronBox.position.y = apronY;
  apronBox.castShadow = true;
  apronBox.receiveShadow = true;
  group.add(apronBox);

  // Front & back brass frieze plaques on table apron
  const plaqueGeo = new THREE.PlaneGeometry(11.6, 0.36);
  const frontPlaque = new THREE.Mesh(plaqueGeo, friezeMat);
  frontPlaque.position.set(0, apronY, (tableD - 1.4) * 0.5 + 0.015);
  const backPlaque = frontPlaque.clone();
  backPlaque.position.z = -((tableD - 1.4) * 0.5 + 0.015);
  backPlaque.rotation.y = Math.PI;
  group.add(frontPlaque, backPlaque);

  // 4 thick sculpted table legs reaching cleanly to the courtyard ground
  const tLegH = -0.02 - topThickness - GROUND_Y;
  const tLegX = tableW * 0.5 - 1.35;
  const tLegZ = tableD * 0.5 - 1.25;
  for (const sx of [-tLegX, tLegX]) {
    for (const sz of [-tLegZ, tLegZ]) {
      const leg = createCarvedLeg(tLegH, 0.42, 0.34, darkWoodMat, brassMat);
      leg.position.set(sx, GROUND_Y, sz);
      group.add(leg);
    }

    // Side cross-stretcher
    const sideBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, tLegZ * 2),
      darkWoodMat
    );
    sideBar.position.set(sx, GROUND_Y + 0.85, 0);
    sideBar.castShadow = true;
    group.add(sideBar);
  }

  // Long central stretcher beam linking both ends under the table
  const centerBeam = new THREE.Mesh(
    new THREE.BoxGeometry(tLegX * 2, 0.32, 0.36),
    woodMat
  );
  centerBeam.position.set(0, GROUND_Y + 0.85, 0);
  centerBeam.castShadow = true;
  centerBeam.receiveShadow = true;
  group.add(centerBeam);

  // ── 2. TWO TRADITIONAL BENINESE BENCHES (Players sit facing each other) ──
  const benchSouth = createTraditionalBench(woodMat, darkWoodMat, brassMat, pagneMat, 7.25);
  const benchNorth = createTraditionalBench(woodMat, darkWoodMat, brassMat, pagneMat, -7.25);
  group.add(benchSouth, benchNorth);

  scene.add(group);

  return {
    group,
    // Subtle wood tint variation so furniture blends gracefully with each map
    applyTheme(mapId) {
      if (mapId === 'cotonou') {
        woodMat.color.setHex(0x6e5546);
        darkWoodMat.color.setHex(0x3a2b22);
      } else if (mapId === 'ganvie') {
        woodMat.color.setHex(0x9e7854);
        darkWoodMat.color.setHex(0x5c422c);
      } else if (mapId === 'ouidah') {
        woodMat.color.setHex(0xc89a6a);
        darkWoodMat.color.setHex(0x7d5736);
      } else if (mapId === 'pendjari') {
        woodMat.color.setHex(0xa86c42);
        darkWoodMat.color.setHex(0x5c341d);
      } else if (mapId === 'natitingou') {
        woodMat.color.setHex(0xab825d);
        darkWoodMat.color.setHex(0x63452c);
      } else if (mapId === 'amazone') {
        woodMat.color.setHex(0x8c5a38);
        darkWoodMat.color.setHex(0x4a2e1d);
      } else {
        woodMat.color.setHex(0xb98256);
        darkWoodMat.color.setHex(0x6f4326);
      }
    },
  };
}
