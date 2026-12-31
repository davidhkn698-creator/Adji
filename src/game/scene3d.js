import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createWoodTextures,
  createRaffiaTextures,
  createPagneTextures,
  createCourtyardTextures,
  createSeedTexture,
  createDahomeyBrassTexture,
  createSunsetSkyTexture,
} from './textures.js';
import { simulateMove } from './adjiRules.js';
import { HandsController } from './hands3d.js';
import { buildAllMapProps } from './mapProps3d.js';
import { createMapGroundTextures } from './groundTextures.js';
import { buildTraditionalTableAndBenches, GROUND_Y, TABLETOP_Y } from './furniture3d.js';
import { MAPS } from './themes.js';

// Board dimensions (world units)
const BOARD_LEN = 12.6;
const BOARD_WID = 4.6;
const BOARD_H = 1.05;
const PIT_SPACING_X = 1.62;
const PIT_ROW_Z = 1.02;
const PIT_RADIUS = 0.66;
const PIT_DEPTH = 0.56;
const STORE_X = 5.38;
const STORE_RX = 0.62;
const STORE_RZ = 1.56;
const STORE_DEPTH = 0.60;

const MAP_INTRO_FOCUS = {
  abomey: [0, 1.4, -10.5],
  ganvie: [0, -0.1, -13.5],
  ouidah: [0, 0.8, -14.5],
  pendjari: [-3, 1.2, -13.5],
  cotonou: [0, -0.5, -15.5],
  natitingou: [0, 0.8, -13.5],
  amazone: [0, 1.2, -19.5],
  'kpassè': [0, 1.2, -12.5],
  dangbe: [0, 0.8, -12.5],
};

// Seed palette inspired by real Caesalpinia bonduc (Adji) & polished river stones
const SEED_COLORS = [
  0x8e9183, // Classic olive-grey adji seed
  0x9a9381, // Warm sand-grey
  0x7e8274, // Deep river grey-green
  0xa68f6e, // Polished amber horn
  0x8b6e52, // Roasted chestnut
  0xb29e82, // Sun-bleached ivory stone
  0x7a7467, // Smooth slate seed
  0x957a5b, // Warm bronze-brown
];

export class AdjiScene3D {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks; // { onPitClick, onSeedDrop, onCaptureBurst, onLabelsUpdate }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x22140b);
    this.scene.fog = new THREE.FogExp2(0x26160c, 0.032);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Needed for viral score snapshot share
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.webglContextLost = false;

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      80
    );
    this.cameraMode = 'tactical'; // 'tactical' | 'cinema'
    this.localPerspectivePlayer = 0;
    this.targetCamPos = new THREE.Vector3();
    this.isLerpingCam = false;

    // Controls
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 7.5;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.0;
    this.controls.target.set(0, 0.35, 0);
    this.controls.addEventListener('start', () => {
      this.isLerpingCam = false;
    });

    // Interaction state
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };
    this.hoveredPit = -1;
    this.legalMoves = new Set();
    this.currentTurn = 0;
    this.interactive = false;
    this.isAnimating = false;
    this.assistEnabled = true; // Only true in Apprenti mode
    this.currentState = null;

    // Scene references
    this.pitCenters = [];
    this.storeCenters = [
      new THREE.Vector3(STORE_X, BOARD_H * 0.5, 0), // Player 0 (Right)
      new THREE.Vector3(-STORE_X, BOARD_H * 0.5, 0), // Player 1 (Left)
    ];
    this.pitHitTargets = [];
    this.pitRings = [];
    this.previewRings = [];
    this.seedMeshes = []; // 48 pooled seed meshes
    this.pitSeeds = Array.from({ length: 12 }, () => []);
    this.storeSeeds = [[], []];
    this.activeAnims = [];
    this.particles = [];
    this.shockwaves = [];
    this.previewArcGroup = new THREE.Group();
    this.scene.add(this.previewArcGroup);

    // Setup PMREM environment map for realistic glossy reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    this.computePitCenters();
    this.buildLights();
    this.buildEnvironment();
    this.buildAdjiBoard();
    this.buildSeeds();
    this.buildDustMotes();
    this.mapProps = buildAllMapProps(this.scene);
    this.trophyDecorGroups = new Map();
    this.trophyDecorations = {};
    this.buildTrophyDecorations();
    this.hands = new HandsController(this.scene);
    this.introState = null; // { elapsed, duration, endCamPos, resolve }
    this.animationTime = 0;
    this.currentMapTheme = null;
    this.currentBoardTheme = null;
    this.bindEvents();
    this.applyCameraPreset('tactical', true);

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.animate();
  }

  /**
   * Pit layout (counter-clockwise):
   *   Row 1 (Top / AI / Nord):     [11] [10] [ 9] [ 8] [ 7] [ 6]  (left -> right)
   *   Row 0 (Bottom / Human / Sud): [ 0] [ 1] [ 2] [ 3] [ 4] [ 5]  (left -> right)
   */
  computePitCenters() {
    this.pitCenters = new Array(12);
    for (let col = 0; col < 6; col++) {
      const x = (col - 2.5) * PIT_SPACING_X;
      this.pitCenters[col] = new THREE.Vector3(x, BOARD_H * 0.5, PIT_ROW_Z);
      this.pitCenters[11 - col] = new THREE.Vector3(x, BOARD_H * 0.5, -PIT_ROW_Z);
    }
  }

  buildLights() {
    // Cool twilight sky + warm laterite ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xffe7c4, 0x5c3620, 0.85);
    this.scene.add(this.hemiLight);

    // Golden-hour sunset key light casting crisp soft shadows into every pit
    this.sunLight = new THREE.DirectionalLight(0xffcf8b, 2.35);
    this.sunLight.position.set(7.5, 13.5, 8.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 36;
    const d = 10.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.radius = 2.8;
    this.scene.add(this.sunLight);

    // Cool subtle rim light from opposite side for sculpted wood edge separation
    this.rimLight = new THREE.DirectionalLight(0xa3c2e0, 0.82);
    this.rimLight.position.set(-9, 6.5, -8.5);
    this.scene.add(this.rimLight);

    // Warm intimate candle/oil lamp glow low on one corner
    this.lampLight = new THREE.PointLight(0xff9f43, 5.2, 18, 1.45);
    this.lampLight.position.set(6.8, 1.05, -3.55);
    this.scene.add(this.lampLight);

    // Subtle secondary warm fill on opposite corner for symmetry
    this.warmFill = new THREE.PointLight(0xffaa55, 2.8, 16, 1.6);
    this.warmFill.position.set(-6.5, 2.2, 4.8);
    this.scene.add(this.warmFill);
  }

  buildEnvironment() {
    // Rich golden-hour Beninese sunset sky dome (re-painted on map change)
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 512;
    this.skyCanvas.height = 512;
    this.skyTex = createSunsetSkyTexture();
    const skyGeo = new THREE.SphereGeometry(52, 32, 20);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTex,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyDome);

    // Optional glistening water plane for Ganvié & Ouidah maps
    const waterGeo = new THREE.CircleGeometry(46, 48);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x157f8c,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.y = GROUND_Y + 0.08;
    this.waterMesh.visible = false;
    this.scene.add(this.waterMesh);

    // Wide courtyard ground plane sitting beneath the table & benches
    const courtTex = createCourtyardTextures();
    const tableGeo = new THREE.CircleGeometry(42, 64);
    tableGeo.rotateX(-Math.PI / 2);
    this.tableMat = new THREE.MeshStandardMaterial({
      map: courtTex.map,
      bumpMap: courtTex.bumpMap,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.02,
    });
    const table = new THREE.Mesh(tableGeo, this.tableMat);
    table.position.y = GROUND_Y;
    table.receiveShadow = true;
    this.scene.add(table);

    // Traditional carved Beninese hardwood table & two matching benches
    this.furniture = buildTraditionalTableAndBenches(this.scene);

    // Woven raffia palm mat (natte traditionnelle béninoise)
    const raffiaTex = createRaffiaTextures();
    const matGeo = new THREE.BoxGeometry(16.8, 0.08, 8.8, 1, 1, 1);
    this.raffiaMat = new THREE.MeshStandardMaterial({
      map: raffiaTex.map,
      bumpMap: raffiaTex.bumpMap,
      bumpScale: 0.055,
      roughness: 0.86,
      metalness: 0.02,
    });
    const mat = new THREE.Mesh(matGeo, this.raffiaMat);
    mat.position.y = 0.02;
    mat.receiveShadow = true;
    mat.castShadow = true;
    this.scene.add(mat);

    // Thin woven decorative edge strips on raffia mat
    this.matBorderMat = new THREE.MeshStandardMaterial({
      color: 0x6e2b1d,
      roughness: 0.9,
    });
    const topB = new THREE.Mesh(new THREE.BoxGeometry(16.95, 0.09, 0.22), this.matBorderMat);
    topB.position.set(0, 0.025, -4.4);
    const botB = topB.clone();
    botB.position.z = 4.4;
    this.scene.add(topB, botB);

    // Traditional Beninese royal woven cloth (pagne tissé / Kente strip) draped on left/back
    const pagneTex = createPagneTextures();
    const clothGeo = new THREE.PlaneGeometry(5.6, 8.4, 32, 32);
    clothGeo.rotateX(-Math.PI / 2);
    // Gentle organic fabric ripples
    const pos = clothGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ripple =
        Math.sin(x * 2.1 + z * 0.45) * 0.032 +
        Math.cos(z * 1.4) * 0.018;
      pos.setY(i, Math.max(0, ripple + 0.028));
    }
    clothGeo.computeVertexNormals();
    const clothMat = new THREE.MeshStandardMaterial({
      map: pagneTex.map,
      bumpMap: pagneTex.bumpMap,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    cloth.position.set(-7.6, 0.06, -0.35);
    cloth.rotation.y = 0.08;
    cloth.receiveShadow = true;
    cloth.castShadow = true;
    this.scene.add(cloth);

    // Decorative second folded scarf strip along top-right corner
    const cloth2 = cloth.clone();
    cloth2.scale.set(0.42, 1, 0.95);
    cloth2.position.set(7.9, 0.06, 0.6);
    cloth2.rotation.y = -0.14;
    this.scene.add(cloth2);
    this.pagneCloths = [cloth, cloth2];

    // Subtle brass bowl ornament / incense dish in background
    this.envBrassMat = new THREE.MeshStandardMaterial({
      color: 0xc99c3c,
      roughness: 0.28,
      metalness: 0.86,
    });
    const cupGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.55, 0.04),
        new THREE.Vector2(0.75, 0.28),
        new THREE.Vector2(0.68, 0.34),
        new THREE.Vector2(0.52, 0.14),
        new THREE.Vector2(0, 0.12),
      ],
      28
    );
    const bowl = new THREE.Mesh(cupGeo, this.envBrassMat);
    bowl.position.set(6.8, 0.06, -3.55);
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    this.scene.add(bowl);

    // Glowing flickering flame inside the royal brass oil lamp
    const flameGeo = new THREE.SphereGeometry(0.11, 12, 10);
    flameGeo.scale(0.85, 1.9, 0.85);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffd257,
      transparent: true,
      opacity: 0.92,
    });
    this.lampFlame = new THREE.Mesh(flameGeo, flameMat);
    this.lampFlame.position.set(6.8, 0.44, -3.55);
    this.scene.add(this.lampFlame);

    const flameCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    flameCore.position.set(0, -0.02, 0);
    this.lampFlame.add(flameCore);

    // Cowrie shells are the game currency, modeled after the pale shells in the reference.
    const cauriMat = new THREE.MeshPhysicalMaterial({ color: 0xf2ead8, roughness: 0.27, clearcoat: 0.62, clearcoatRoughness: 0.19 });
    const slitMat = new THREE.MeshStandardMaterial({ color: 0x463a2c, roughness: 0.8 });
    const makeCauri = (scale = 1) => {
      const shell = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), cauriMat);
      body.scale.set(1.38, 0.72, 0.82);
      body.castShadow = true;
      shell.add(body);
      const slit = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 4, 8), slitMat);
      slit.rotation.z = Math.PI / 2;
      slit.position.set(0, 0.095, 0.2);
      shell.add(slit);
      for (let i = 0; i < 6; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 5), cauriMat);
        tooth.rotation.z = Math.PI;
        tooth.position.set(-0.19 + i * 0.076, 0.09, 0.22);
        shell.add(tooth);
        const toothBottom = tooth.clone();
        toothBottom.rotation.z = 0;
        toothBottom.position.y = 0.01;
        shell.add(toothBottom);
      }
      shell.scale.setScalar(scale);
      return shell;
    };
    const coinPositions = [
      [-6.8, 0.09, 2.35],
      [-6.8, 0.15, 2.35],
      [-6.8, 0.21, 2.35],
      [-6.25, 0.09, 2.55],
      [-6.25, 0.15, 2.55],
      [-6.45, 0.09, 2.05],
    ];
    for (const [cx, cy, cz] of coinPositions) {
      const c = makeCauri(0.9);
      c.position.set(cx, cy, cz);
      c.rotation.y = (cx + cz) * 0.45;
      c.rotation.z = (cx - cz) * 0.12;
      this.scene.add(c);
    }

    // Animated cauri toss at the start of a match.
    this.flipCoin = makeCauri(2.0);
    this.flipCoin.visible = false;
    this.flipCoin.castShadow = true;
    this.scene.add(this.flipCoin);
    this.coinFlipTime = -1;

    // Tiny royal cowrie shells scattered decoratively beside the board
    const shellGeo = new THREE.SphereGeometry(0.14, 14, 10);
    shellGeo.scale(1.35, 0.65, 0.9);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0xf2e8d5,
      roughness: 0.25,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const shellSpots = [
      [5.5, 0.13, 3.25, 0.4],
      [6.1, 0.13, 3.45, -0.7],
      [5.85, 0.13, 2.95, 1.2],
      [-5.9, 0.13, 3.2, -0.3],
      [-6.35, 0.13, 2.92, 0.9],
    ];
    for (const [x, y, z, rot] of shellSpots) {
      const s = new THREE.Mesh(shellGeo, shellMat);
      s.position.set(x, y, z);
      s.rotation.y = rot;
      s.castShadow = true;
      s.receiveShadow = true;
      this.scene.add(s);
    }
  }

  /**
   * Sculpted solid Iroko wood Adji board with true concave carved pits & greniers
   */
  buildAdjiBoard() {
    const woodTex = createWoodTextures();
    this.woodMat = new THREE.MeshStandardMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.045,
      roughnessMap: woodTex.roughnessMap,
      roughness: 0.62,
      metalness: 0.06,
    });

    const boardGroup = new THREE.Group();
    boardGroup.position.y = 0.06;

    // Carved pedestal base plinth raising board off the raffia mat
    const baseGeo = new THREE.BoxGeometry(BOARD_LEN - 1.4, 0.24, BOARD_WID - 1.15);
    this.boardBaseMat = new THREE.MeshStandardMaterial({
      color: 0x2a150b,
      roughness: 0.72,
      metalness: 0.05,
    });
    const base = new THREE.Mesh(baseGeo, this.boardBaseMat);
    base.position.y = 0.12;
    base.castShadow = true;
    base.receiveShadow = true;
    boardGroup.add(base);

    // High-resolution sculpted slab with smooth rounded corners & concave carved bowls
    const segX = 128;
    const segZ = 56;
    const slabGeo = new THREE.BoxGeometry(BOARD_LEN, BOARD_H - 0.18, BOARD_WID, segX, 4, segZ);
    const pos = slabGeo.attributes.position;
    const halfL = BOARD_LEN * 0.5;
    const halfW = BOARD_WID * 0.5;
    const topY = (BOARD_H - 0.18) * 0.5;
    const cornerR = 1.05;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      // Softly round the 4 outer corners in XZ plane
      const ax = Math.abs(x) - (halfL - cornerR);
      const az = Math.abs(z) - (halfW - cornerR);
      if (ax > 0 && az > 0) {
        const dist = Math.sqrt(ax * ax + az * az);
        if (dist > cornerR) {
          const scale = cornerR / dist;
          x = Math.sign(x) * (halfL - cornerR + ax * scale);
          z = Math.sign(z) * (halfW - cornerR + az * scale);
        }
      }

      // Gently bevel top edge and lower waist
      const edgeDistX = halfL - Math.abs(x);
      const edgeDistZ = halfW - Math.abs(z);
      const minEdge = Math.min(edgeDistX, edgeDistZ);
      if (y > topY * 0.7 && minEdge < 0.28) {
        const t = 1 - minEdge / 0.28;
        y -= t * t * 0.12;
      }
      if (y < -topY * 0.45) {
        const taper = 0.94;
        x *= taper;
        z *= taper;
      }

      // Carve the 12 circular concave Adji pits into the top surface
      if (y > topY - 0.02) {
        let carve = 0;

        for (let p = 0; p < 12; p++) {
          const pc = this.pitCenters[p];
          const dx = x - pc.x;
          const dz = z - pc.z;
          const r = Math.sqrt(dx * dx + dz * dz);
          if (r < PIT_RADIUS) {
            const norm = r / PIT_RADIUS;
            // Smooth deep bowl curve with crisp rounded rim
            const bowl = Math.cos(norm * Math.PI * 0.5);
            carve = Math.max(carve, Math.pow(bowl, 0.85) * PIT_DEPTH);
          }
        }

        // Carve the 2 oval royal end greniers (stores)
        for (let s = 0; s < 2; s++) {
          const sc = this.storeCenters[s];
          const dx = (x - sc.x) / STORE_RX;
          const dz = (z - sc.z) / STORE_RZ;
          const r = Math.sqrt(dx * dx + dz * dz);
          if (r < 1.0) {
            const bowl = Math.cos(r * Math.PI * 0.5);
            carve = Math.max(carve, Math.pow(bowl, 0.85) * STORE_DEPTH);
          }
        }

        y -= carve;
      }

      pos.setXYZ(i, x, y, z);
    }

    slabGeo.computeVertexNormals();

    const slabMesh = new THREE.Mesh(slabGeo, this.woodMat);
    slabMesh.position.y = 0.22 + topY;
    slabMesh.castShadow = true;
    slabMesh.receiveShadow = true;
    boardGroup.add(slabMesh);

    // Track exact surface height of pit bottoms for accurate seed placement
    this.boardTopWorldY = 0.06 + 0.22 + (BOARD_H - 0.18);
    this.pitBottomY = this.boardTopWorldY - PIT_DEPTH;
    this.storeBottomY = this.boardTopWorldY - STORE_DEPTH;

    // Brushed royal brass inlay rings around every pit + interactive hit targets
    this.boardBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a841,
      roughness: 0.26,
      metalness: 0.88,
    });
    const brassMat = this.boardBrassMat;

    const ringGeo = new THREE.TorusGeometry(PIT_RADIUS + 0.025, 0.022, 10, 40);
    ringGeo.rotateX(Math.PI / 2);

    const glowGeo = new THREE.TorusGeometry(PIT_RADIUS + 0.065, 0.032, 10, 40);
    glowGeo.rotateX(Math.PI / 2);

    const hitGeo = new THREE.CylinderGeometry(PIT_RADIUS + 0.08, PIT_RADIUS + 0.08, 0.65, 24);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let i = 0; i < 12; i++) {
      const pc = this.pitCenters[i];

      // Subtle permanent inlaid brass rim
      const brassRing = new THREE.Mesh(ringGeo, brassMat);
      brassRing.position.set(pc.x, this.boardTopWorldY - 0.048, pc.z);
      brassRing.receiveShadow = true;
      boardGroup.add(brassRing);

      // Interactive hover / turn indicator ring
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffc84a,
        transparent: true,
        opacity: 0,
      });
      const glowRing = new THREE.Mesh(glowGeo, glowMat);
      glowRing.position.set(pc.x, this.boardTopWorldY - 0.035, pc.z);
      boardGroup.add(glowRing);
      this.pitRings.push(glowRing);

      // Preview destination/capture ring
      const prevMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0,
      });
      const prevRing = new THREE.Mesh(glowGeo, prevMat);
      prevRing.position.set(pc.x, this.boardTopWorldY - 0.02, pc.z);
      boardGroup.add(prevRing);
      this.previewRings.push(prevRing);

      // Invisible touch/click hitbox
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(pc.x, this.boardTopWorldY - 0.1, pc.z);
      hitMesh.userData = { pitIndex: i };
      this.scene.add(hitMesh);
      this.pitHitTargets.push(hitMesh);
    }

    // Center brass divider strip between player rows
    const divGeo = new THREE.BoxGeometry(9.2, 0.024, 0.075);
    const divider = new THREE.Mesh(divGeo, brassMat);
    divider.position.set(0, this.boardTopWorldY - 0.055, 0);
    boardGroup.add(divider);

    // Small golden royal diamond emblem right in the center of the board
    const emblemGeo = new THREE.OctahedronGeometry(0.14, 0);
    emblemGeo.scale(1.2, 0.25, 1.2);
    const emblem = new THREE.Mesh(emblemGeo, brassMat);
    emblem.position.set(0, this.boardTopWorldY - 0.04, 0);
    boardGroup.add(emblem);

    // Oval brass rims around both greniers
    const storeRimGeo = new THREE.TorusGeometry(1, 0.024, 10, 48);
    storeRimGeo.rotateX(Math.PI / 2);
    for (let s = 0; s < 2; s++) {
      const sc = this.storeCenters[s];
      const sRim = new THREE.Mesh(storeRimGeo, brassMat);
      sRim.scale.set(STORE_RX + 0.02, 1, STORE_RZ + 0.02);
      sRim.position.set(sc.x, this.boardTopWorldY - 0.048, sc.z);
      boardGroup.add(sRim);
    }

    // Authentic Dahomean engraved brass bas-relief friezes along front & back edges
    const dahomeyTex = createDahomeyBrassTexture();
    const friezeMat = new THREE.MeshStandardMaterial({
      map: dahomeyTex.map,
      bumpMap: dahomeyTex.bumpMap,
      bumpScale: 0.045,
      metalness: 0.84,
      roughness: 0.34,
    });
    const friezeGeo = new THREE.PlaneGeometry(9.4, 0.44);
    const frontFrieze = new THREE.Mesh(friezeGeo, friezeMat);
    frontFrieze.position.set(0, 0.62, BOARD_WID * 0.5 + 0.012);
    boardGroup.add(frontFrieze);

    const backFrieze = frontFrieze.clone();
    backFrieze.position.set(0, 0.62, -(BOARD_WID * 0.5 + 0.012));
    backFrieze.rotation.y = Math.PI;
    boardGroup.add(backFrieze);

    // Royal brass stud rivets flanking each frieze
    const studGeo = new THREE.SphereGeometry(0.065, 10, 8);
    studGeo.scale(1, 1, 0.55);
    const studPositions = [-4.95, 4.95];
    for (const sx of studPositions) {
      for (const sz of [BOARD_WID * 0.5 + 0.006, -(BOARD_WID * 0.5 + 0.006)]) {
        const stud = new THREE.Mesh(studGeo, brassMat);
        stud.position.set(sx, 0.62, sz);
        boardGroup.add(stud);
      }
    }

    this.scene.add(boardGroup);

    // Update store world Y centers
    this.storeCenters = [
      new THREE.Vector3(STORE_X, this.storeBottomY, 0),
      new THREE.Vector3(-STORE_X, this.storeBottomY, 0),
    ];
    for (let i = 0; i < 12; i++) {
      this.pitCenters[i].y = this.pitBottomY;
    }
  }

  /**
   * Build 48 individual organic glossy Adji seeds
   */
  buildSeeds() {
    const seedTex = createSeedTexture();
    const seedGeo = new THREE.SphereGeometry(0.175, 20, 14);
    seedGeo.scale(1.16, 0.78, 0.96);

    for (let i = 0; i < 48; i++) {
      const color = SEED_COLORS[i % SEED_COLORS.length];
      const mat = new THREE.MeshPhysicalMaterial({
        color,
        map: seedTex,
        roughness: 0.24 + (i % 4) * 0.05,
        metalness: 0.04,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      });

      const mesh = new THREE.Mesh(seedGeo, mat);
      const variation = (i * 37 % 17) / 17;
      mesh.scale.set(0.92 + variation * 0.16, 0.9 + ((i * 11) % 13) / 13 * 0.16, 0.92 + ((i * 7) % 19) / 19 * 0.13);
      mesh.rotation.set(variation * 0.3, (i * 2.399) % (Math.PI * 2), ((i * 13) % 11) * 0.025);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { id: i };
      this.scene.add(mesh);
      this.seedMeshes.push(mesh);
    }
  }

  /**
   * Floating warm golden dust motes drifting across sunset shafts
   */
  buildDustMotes() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    this.dustPhases = new Float32Array(count);
    this.dustDrift = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 0.6 + Math.random() * 6.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
      this.dustDrift[i] = 0.18 + Math.random() * 0.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustBasePositions = positions.slice();
    const mat = new THREE.PointsMaterial({
      color: 0xffd58f,
      size: 0.075,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.dustMat = mat;
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  /**
   * Switch environment map theme live (6 Beninese maps)
   */
  applyMapTheme(mapTheme) {
    if (!mapTheme) return;
    this.currentMapTheme = mapTheme;
    this.activeMapId = mapTheme.id;
    this.scene.background.setHex(mapTheme.bg);
    this.scene.fog.color.setHex(mapTheme.fog);
    this.scene.fog.density = mapTheme.fogDensity;

    // Repaint sky dome gradient
    const sCtx = this.skyCanvas.getContext('2d');
    const grad = sCtx.createLinearGradient(0, 0, 0, 512);
    for (const [stop, color] of mapTheme.skyStops) {
      grad.addColorStop(stop, color);
    }
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 512, 512);
    const nextSky = new THREE.CanvasTexture(this.skyCanvas);
    nextSky.colorSpace = THREE.SRGBColorSpace;
    this.skyMat.map?.dispose();
    this.skyMat.map = nextSky;
    this.skyMat.needsUpdate = true;

    // Update table with dedicated photorealistic PBR ground texture per map
    const groundTex = createMapGroundTextures(mapTheme.id);
    this.tableMat.map?.dispose();
    this.tableMat.bumpMap?.dispose();
    this.tableMat.map = groundTex.map;
    this.tableMat.bumpMap = groundTex.bumpMap;
    this.tableMat.color.setHex(0xffffff);
    this.tableMat.bumpScale = mapTheme.id === 'ouidah' ? 0.06 : 0.11;
    this.tableMat.roughness = mapTheme.tableRough;
    this.tableMat.needsUpdate = true;
    this.raffiaMat.color.setHex(mapTheme.matColor);
    this.matBorderMat.color.setHex(mapTheme.matBorder);
    this.pagneCloths.forEach((c) => (c.visible = mapTheme.showPagne));
    this.waterMesh.visible = !!mapTheme.showWater;
    if (mapTheme.waterColor) this.waterMat.color.setHex(mapTheme.waterColor);

    // Update lighting rig
    this.hemiLight.color.setHex(mapTheme.hemiSky);
    this.hemiLight.groundColor.setHex(mapTheme.hemiGround);
    this.hemiLight.intensity = mapTheme.hemiInt;
    this.sunLight.color.setHex(mapTheme.sunColor);
    this.sunLight.intensity = mapTheme.sunInt;
    this.sunLight.position.set(...mapTheme.sunPos);
    this.rimLight.color.setHex(mapTheme.rimColor);
    this.rimLight.intensity = mapTheme.rimInt;
    this.lampLight.color.setHex(mapTheme.lampColor);
    this.baseLampInt = mapTheme.lampInt;
    this.dustMat.color.setHex(mapTheme.dustColor);
    this.mapProps?.setActive(mapTheme.id);
    this.furniture?.applyTheme(mapTheme.id);
    this.trophyDecorGroups?.forEach((group, id) => { group.visible = id === mapTheme.id; });
  }

  buildTrophyDecorations() {
    this.trophySourceImage = new Image();
    this.trophyCutoutTextures = new Map();
    this.trophySourceImage.decoding = 'async';
    this.trophySourceImage.onload = () => {
      for (const [id, ids] of Object.entries(this.trophyDecorations)) {
        this.setTrophyDecorations(id, ids, true);
      }
    };
    this.trophySourceImage.src = '/trophy-awards.jpg';

    for (const map of MAPS) {
      const group = new THREE.Group();
      group.visible = false;
      this.scene.add(group);
      this.trophyDecorGroups.set(map.id, group);
      this.trophyDecorations[map.id] = [];
    }
    this.setTrophyDecorations('abomey', []);
  }

  createTrophyCutoutTexture(id) {
    if (this.trophyCutoutTextures.has(id)) return this.trophyCutoutTextures.get(id);
    if (!this.trophySourceImage?.complete || !this.trophySourceImage.naturalWidth) return null;
    // Tight crop around each of the six photographic awards on the sprite sheet.
    const crops = {
      t_seed: [200, 0, 120, 145], t_rafle: [490, 0, 105, 145],
      t_win: [165, 135, 175, 150], t_amazone: [500, 128, 80, 162],
      t_ancien: [225, 280, 70, 170], t_roi: [500, 280, 105, 170],
    };
    const [x, y, width, height] = crops[id] || crops.t_seed;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(this.trophySourceImage, x, y, width, height, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const r = pixels.data[i];
      const g = pixels.data[i + 1];
      const b = pixels.data[i + 2];
      const low = Math.min(r, g, b);
      const high = Math.max(r, g, b);
      if (low > 242 && high - low < 12) pixels.data[i + 3] = 0;
      else if (low > 229 && high - low < 14) pixels.data[i + 3] = Math.round((242 - low) / 13 * 255);
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.trophyCutoutTextures.set(id, texture);
    return texture;
  }

  setTrophyDecorations(mapId, trophyIds = [], force = false) {
    const nextIds = [...new Set(trophyIds)];
    const previousIds = this.trophyDecorations[mapId] || [];
    if (!force && previousIds.length === nextIds.length && previousIds.every((id, index) => id === nextIds[index])) return;
    this.trophyDecorations[mapId] = nextIds;
    const group = this.trophyDecorGroups?.get(mapId);
    if (!group) return;
    group.traverse((object) => {
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        if (material?.map && ![...this.trophyCutoutTextures.values()].includes(material.map)) {
          material.map.dispose();
        }
        material?.dispose();
      });
    });
    group.clear();
    const ids = nextIds.slice(0, 6);
    const cropAspect = {
      t_seed: 120 / 145, t_rafle: 105 / 145, t_win: 175 / 150,
      t_amazone: 80 / 162, t_ancien: 70 / 170, t_roi: 105 / 170,
    };
    ids.forEach((id, index) => {
      const row = Math.floor(index / 3);
      const col = index % 3;
      const rowCount = Math.min(3, ids.length - row * 3);
      // Display trophies on the surrounding iroko tabletop, in clear front and
      // back rows outside the raised game board footprint (12.6 × 4.6 units).
      const x = (col - (rowCount - 1) / 2) * 4;
      const z = row === 0 ? 3.08 : -3.08;
      const surfaceY = TABLETOP_Y;
      const imageHeight = 1.08;
      const imageWidth = Math.min(1.15, imageHeight * (cropAspect[id] || 0.8));
      const pedestalWidth = Math.max(0.86, imageWidth + 0.18);
      const brass = new THREE.MeshStandardMaterial({ color: 0xc89a45, metalness: 0.78, roughness: 0.24 });
      const darkWood = new THREE.MeshStandardMaterial({ color: 0x342319, metalness: 0.08, roughness: 0.52 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(pedestalWidth, 0.1, 0.5), darkWood);
      base.position.set(x, surfaceY + 0.038, z);
      base.castShadow = true;
      base.receiveShadow = true;
      group.add(base);
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(pedestalWidth + 0.025, 0.018, 0.52), brass);
      inlay.position.set(x, surfaceY + 0.09, z);
      group.add(inlay);

      const texture = this.createTrophyCutoutTexture(id);
      if (texture) {
        const imageMaterial = new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          alphaTest: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });
        const artifact = new THREE.Mesh(new THREE.PlaneGeometry(imageWidth, imageHeight), imageMaterial);
        artifact.position.set(x, surfaceY + 0.63, z + (row === 0 ? 0.24 : -0.24));
        artifact.rotation.y = row === 0 ? 0 : Math.PI;
        group.add(artifact);
      }
    });
    group.visible = this.currentMapTheme?.id === mapId;
  }

  /**
   * Switch Adji board material & finish live (6 traditional boards)
   */
  applyBoardTheme(boardTheme) {
    if (!boardTheme) return;
    this.currentBoardTheme = boardTheme;
    this.woodMat.color.setHex(boardTheme.tint);
    this.woodMat.roughness = boardTheme.roughness;
    this.woodMat.metalness = boardTheme.metalness;
    this.boardBaseMat.color.setHex(boardTheme.baseColor);
    this.boardBrassMat.color.setHex(boardTheme.brassColor);
    this.boardBrassMat.metalness = boardTheme.brassMetal;
    this.boardBrassMat.roughness = boardTheme.brassRough;
  }

  /**
   * Deterministic organic stacking offset for seed #k inside a pit
   */
  getPitSeedSlot(pitIndex, slotIndex) {
    const center = this.pitCenters[pitIndex];
    const layer = Math.floor(slotIndex / 5);
    const idxInLayer = slotIndex % 5;

    let rx = 0;
    let rz = 0;
    if (layer === 0 && idxInLayer === 0) {
      rx = 0;
      rz = 0;
    } else {
      const countInRing = layer === 0 ? 4 : 5;
      const ringIdx = layer === 0 ? idxInLayer - 1 : idxInLayer;
      const angle = (ringIdx / countInRing) * Math.PI * 2 + pitIndex * 0.7 + layer * 0.85;
      const radius = layer === 0 ? 0.25 : 0.22 + (layer % 2) * 0.06;
      rx = Math.cos(angle) * radius;
      rz = Math.sin(angle) * radius;
    }

    const ry = 0.145 + layer * 0.205;
    return new THREE.Vector3(center.x + rx, center.y + ry, center.z + rz);
  }

  /**
   * Deterministic neat pile slot inside player's oval grenier
   */
  getStoreSeedSlot(player, slotIndex) {
    const center = this.storeCenters[player];
    const perCol = 2;
    const rows = 5;
    const perLayer = perCol * rows;
    const layer = Math.floor(slotIndex / perLayer);
    const rem = slotIndex % perLayer;
    const col = rem % perCol;
    const row = Math.floor(rem / perCol);

    const x = center.x + (col - 0.5) * 0.38 + (layer % 2 ? 0.07 : -0.07);
    const z = center.z + (row - 2) * 0.44 + ((col + layer) % 2 ? 0.06 : -0.06);
    const bowlRadius = Math.min(0.98, Math.hypot((x - center.x) / STORE_RX, (z - center.z) / STORE_RZ));
    const bowlCurve = Math.max(0, Math.cos(bowlRadius * Math.PI * 0.5));
    const bowlFloorY = this.boardTopWorldY - Math.pow(bowlCurve, 0.85) * STORE_DEPTH;
    // Sink the bottom of each seed slightly into the carved surface so the
    // collection well reads as a real bowl instead of a floating seed tray.
    const y = bowlFloorY + 0.135 - 0.045 + layer * 0.205;
    return new THREE.Vector3(x, y, z);
  }

  /**
   * Instantly place all 48 seeds to match a game state
   */
  syncState(state) {
    this.currentState = state;
    this.activeAnims.length = 0;
    this.pitSeeds = Array.from({ length: 12 }, () => []);
    this.storeSeeds = [[], []];

    let cursor = 0;
    for (let p = 0; p < 12; p++) {
      const count = state.pits[p];
      for (let k = 0; k < count; k++) {
        if (cursor >= this.seedMeshes.length) break;
        const mesh = this.seedMeshes[cursor++];
        const slot = this.getPitSeedSlot(p, k);
        mesh.position.copy(slot);
        mesh.rotation.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        );
        this.pitSeeds[p].push(mesh);
      }
    }

    for (let s = 0; s < 2; s++) {
      const count = state.stores[s];
      for (let k = 0; k < count; k++) {
        if (cursor >= this.seedMeshes.length) break;
        const mesh = this.seedMeshes[cursor++];
        const slot = this.getStoreSeedSlot(s, k);
        mesh.position.copy(slot);
        mesh.rotation.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        );
        this.storeSeeds[s].push(mesh);
      }
    }
  }

  setTurnContext(turn, legalMoves, interactive, assistEnabled = false, advisorPitIndex = -1) {
    this.currentTurn = turn;
    this.legalMoves = new Set(legalMoves);
    this.interactive = interactive;
    this.assistEnabled = assistEnabled;
    this.updatePreviewHighlights(advisorPitIndex);
  }

  /**
   * Plays a smooth, unhurried opening cinematic showcasing the chosen map
   * environment, monuments, carved traditional table & benches before play.
   */
  playMatchIntro(durationSec = 10.5) {
    if (this.introState) {
      this.skipIntro();
    }
    this.isLerpingCam = false;
    this.applyCameraPreset(this.cameraMode, false);
    const endCamPos = this.targetCamPos.clone();
    const focus = this.toLocalPerspective(new THREE.Vector3(...(MAP_INTRO_FOCUS[this.activeMapId] || [0, 1.2, -11])));
    const startCam = this.toLocalPerspective(new THREE.Vector3(-24, 20, 23));
    const wideCam = this.toLocalPerspective(new THREE.Vector3(19, 17, 21));
    const midCam = this.toLocalPerspective(new THREE.Vector3(10, 14, 16));
    const detailCam = this.toLocalPerspective(new THREE.Vector3(5, 11.5, 12.5));
    const cameraPath = new THREE.CatmullRomCurve3([startCam, wideCam, midCam, detailCam, endCamPos], false, 'centripetal');
    const targetPath = new THREE.CatmullRomCurve3([
      this.toLocalPerspective(new THREE.Vector3(0, 0.35, -6)),
      this.toLocalPerspective(new THREE.Vector3(0, 0.8, -8)),
      focus.clone().lerp(this.toLocalPerspective(new THREE.Vector3(0, 0.7, -2)), 0.38),
      this.toLocalPerspective(new THREE.Vector3(0, 0.65, -1)),
      new THREE.Vector3(0, 0.35, 0),
    ], false, 'centripetal');
    this.camera.position.copy(startCam);
    this.controls.target.copy(targetPath.getPoint(0));

    return new Promise((resolve) => {
      this.introState = {
        startTime: performance.now(),
        duration: durationSec,
        endCamPos,
        cameraPath,
        targetPath,
        stageEl: document.getElementById('intro-stage'),
        resolve,
      };
    });
  }

  skipIntro() {
    if (!this.introState) return;
    const { resolve, endCamPos } = this.introState;
    this.introState = null;
    this.camera.position.copy(endCamPos);
    this.controls.target.set(0, 0.35, 0);
    this.controls.update();
    resolve?.();
  }

  setHandStyle(style) {
    this.hands?.setStyle(style);
  }

  setLocalPerspectivePlayer(player) {
    this.localPerspectivePlayer = player === 1 ? 1 : 0;
  }

  toLocalPerspective(point) {
    if (this.localPerspectivePlayer === 1) {
      point.x *= -1;
      point.z *= -1;
    }
    return point;
  }

  applyHandCustomization(customPayload) {
    this.hands?.applyPlayerCustom(customPayload);
  }

  /**
   * Launch a smooth parabolic flight animation for a single seed mesh
   */
  tweenSeed(mesh, targetPos, duration, arcHeight, delay = 0, onLand = null) {
    const startPos = mesh.position.clone();
    this.activeAnims.push({
      mesh,
      startPos,
      targetPos: targetPos.clone(),
      duration,
      arcHeight,
      delay,
      elapsed: 0,
      landed: false,
      onLand,
      spinX: (Math.random() - 0.5) * 9,
      spinY: (Math.random() - 0.5) * 9,
    });
  }

  spawnCaptureBurst(worldPos, count = 12) {
    const geo = new THREE.SphereGeometry(0.06, 6, 6);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffd24c : 0xff9f43,
        transparent: true,
        opacity: 1,
      });
      const p = new THREE.Mesh(geo, mat);
      p.position.copy(worldPos);
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.4;
      this.scene.add(p);
      this.particles.push({
        mesh: p,
        vel: new THREE.Vector3(Math.cos(angle) * spd, 2.2 + Math.random() * 2.4, Math.sin(angle) * spd),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
      });
    }

    // Expanding golden shockwave ring
    const ringGeo = new THREE.RingGeometry(0.45, 0.62, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd24c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(worldPos.x, this.boardTopWorldY + 0.02, worldPos.z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0, maxLife: 0.55 });
  }

  /**
   * Animate a complete move with realistic 3D articulated hands
   * (hand reaches in -> scoops -> sows one by one -> sweeps captures to grenier)
   */
  async animateMove(player, originPit, sim, finalState) {
    this.isAnimating = true;
    this.updatePreviewHighlights(-1);

    const carried = this.pitSeeds[originPit].splice(0);
    const stepDelay = carried.length > 8 ? 0.11 : 0.155;
    const flightDur = 0.22;

    // 1. Approach slowly with the palm open and centered above the origin pit.
    const originPos = this.pitCenters[originPit].clone();
    originPos.y = this.boardTopWorldY + 1.02;
    this.hands.moveTo(player, originPos, 0.02);
    await new Promise((r) => setTimeout(r, 300));

    // Lower the open fingers into the hollow before curling them around the seeds.
    originPos.y = this.boardTopWorldY + 0.4;
    this.hands.moveTo(player, originPos, 0.08);
    await new Promise((r) => setTimeout(r, 190));

    originPos.y = this.boardTopWorldY + 0.08;
    this.hands.moveTo(player, originPos, 0.5);
    await new Promise((r) => setTimeout(r, 170));

    // Close the fingers around the seeds while the hand is inside the case.
    this.hands.moveTo(player, originPos, 0.96);
    await new Promise((r) => setTimeout(r, 190));

    // Pull the collected seeds into the cupped palm (synced per-frame in animate()).
    const heldInHand = new Set(carried);
    this.heldSeedsSync = { player, set: heldInHand };
    this.callbacks.onSeedPickup?.(carried.length, player);

    // Lift the closed hand out of the pit with the seeds held against the palm.
    originPos.y = this.boardTopWorldY + 0.92;
    this.hands.moveTo(player, originPos, 0.92);
    await new Promise((r) => setTimeout(r, 250));

    // 2. Hand glides over each pit along sim.path dropping seeds one by one FROM THE HAND
    const totalSowTime = carried.length * stepDelay + flightDur;
    await new Promise((resolve) => {
      carried.forEach((mesh, idx) => {
        const destPit = sim.path[idx];
        const slotIdx = this.pitSeeds[destPit].length;
        this.pitSeeds[destPit].push(mesh);
        const target = this.getPitSeedSlot(destPit, slotIdx);

        setTimeout(() => {
          const hp = this.pitCenters[destPit].clone();
          hp.y = this.boardTopWorldY + 0.78;
          // Gradually open the hand as seeds run out; completely open on last seed
          const remainingRatio = 1 - (idx + 1) / Math.max(1, carried.length);
          const curlAmount = idx === carried.length - 1 ? 0.04 : 0.42 + remainingRatio * 0.52;
          this.hands.moveTo(player, hp, curlAmount);

          // Release this specific seed from the hand into the destination pit!
          heldInHand.delete(mesh);
          this.tweenSeed(mesh, target, flightDur, 0.35, 0, () => {
            this.callbacks.onSeedDrop?.(this.pitSeeds[destPit].length);
          });
        }, idx * stepDelay * 1000);
      });

      setTimeout(() => {
        this.heldSeedsSync = null;
        resolve();
      }, (totalSowTime + 0.14) * 1000);
    });

    // 3. Animate captured seeds flying in golden arcs into player's grenier!
    if (sim.capturedCount > 0) {
      this.callbacks.onCaptureBurst?.(sim.capturedCount, player);

      const capFlight = 0.38;
      let delayIdx = 0;

      // Hand closes to sweep captured seeds, then opens wide over the store
      const storeHover = this.storeCenters[player].clone();
      storeHover.y = this.boardTopWorldY + 0.88;
      this.hands.moveTo(player, storeHover, 0.92);

      await new Promise((resolve) => {
        for (const capPit of sim.capturedPits) {
          const center = this.pitCenters[capPit].clone();
          center.y += 0.45;
          this.spawnCaptureBurst(center, 10);

          const grabbed = this.pitSeeds[capPit].splice(0);
          for (const mesh of grabbed) {
            const storeSlotIdx = this.storeSeeds[player].length;
            this.storeSeeds[player].push(mesh);
            const target = this.getStoreSeedSlot(player, storeSlotIdx);
            this.tweenSeed(mesh, target, capFlight, 2.25, delayIdx * 0.055);
            delayIdx++;
          }
        }

        setTimeout(() => {
          this.hands.moveTo(player, storeHover, 0.04);
        }, Math.max(80, delayIdx * 0.055 * 1000));

        setTimeout(resolve, (delayIdx * 0.055 + capFlight + 0.22) * 1000);
      });
    } else {
      // Hold the relaxed open palm briefly so the player sees the release
      await new Promise((r) => setTimeout(r, 150));
    }

    // 4. Retract open hand gracefully off the board
    this.hands.hide(player);
    this.currentState = finalState;
    this.isAnimating = false;
  }

  /**
   * Show green/red capture previews & 3D arc ONLY in Apprenti mode!
   */
  updatePreviewHighlights(pitIndex) {
    for (let i = 0; i < 12; i++) {
      this.previewRings[i].material.opacity = 0;
    }

    // Clear previous 3D arc trail
    while (this.previewArcGroup.children.length > 0) {
      const child = this.previewArcGroup.children.pop();
      child.geometry?.dispose();
      child.material?.dispose();
    }

    // Strictly disable visual color hints outside Apprenti mode
    if (!this.assistEnabled || !this.interactive || this.isAnimating || !this.currentState) {
      return;
    }

    // Auto-compute all legal move outcomes so mobile learners see possibilities immediately!
    let targetPit = pitIndex;
    if (targetPit < 0 || !this.legalMoves.has(targetPit)) {
      let bestPit = -1;
      let bestCap = 0;
      for (const m of this.legalMoves) {
        const s = simulateMove(this.currentState.pits, this.currentTurn, m);
        if (!s) continue;
        if (s.capturedCount > 0) {
          this.previewRings[m].material.color.setHex(0xff5252);
          this.previewRings[m].material.opacity = 0.85;
          if (s.capturedCount > bestCap) {
            bestCap = s.capturedCount;
            bestPit = m;
          }
        } else {
          this.previewRings[m].material.color.setHex(0x4ade80);
          this.previewRings[m].material.opacity = 0.34;
        }
      }
      // Show the 3D golden/red guide arrow for the best capture automatically!
      if (bestPit >= 0) {
        targetPit = bestPit;
      } else {
        return;
      }
    }

    const sim = simulateMove(this.currentState.pits, this.currentTurn, targetPit);
    if (!sim) return;

    const visited = new Set(sim.path);
    const captured = new Set(sim.capturedPits);

    for (const idx of visited) {
      const mat = this.previewRings[idx].material;
      if (captured.has(idx)) {
        mat.color.setHex(0xff5252);
        mat.opacity = 0.88;
      } else if (idx === sim.lastPit) {
        mat.color.setHex(0xffd24c);
        mat.opacity = 0.86;
      } else {
        mat.color.setHex(0x4ade80);
        mat.opacity = 0.45;
      }
    }

    // Draw graceful golden parabolic preview arc from origin/best pit to final landing pit
    const start = this.pitCenters[targetPit].clone();
    start.y = this.boardTopWorldY + 0.14;
    const end = this.pitCenters[sim.lastPit].clone();
    end.y = this.boardTopWorldY + 0.14;
    const mid = start.clone().lerp(end, 0.5);
    mid.y += Math.max(1.05, Math.min(2.3, start.distanceTo(end) * 0.28));

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.032, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: sim.capturedCount > 0 ? 0xff6b4a : 0xffd24c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.previewArcGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    // Glowing orb marker at the landing pit peak
    const dotGeo = new THREE.SphereGeometry(0.11, 12, 10);
    const dotMat = new THREE.MeshBasicMaterial({
      color: sim.capturedCount > 0 ? 0xff5252 : 0xffe066,
      transparent: true,
      opacity: 0.9,
    });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.copy(end);
    dot.position.y += 0.12;
    this.previewArcGroup.add(dot);
  }

  applyCameraPreset(mode = 'tactical', instant = false) {
    this.cameraMode = mode;
    const isOverhead = mode === 'parallel' || mode === 'top';
    // An overhead camera needs its screen-up axis along the board, not world Y.
    // Reverse that axis for the guest so their own row stays at the bottom.
    this.camera.up.set(
      0,
      isOverhead ? 0 : 1,
      isOverhead ? (this.localPerspectivePlayer === 1 ? 1 : -1) : 0
    );
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const isPortrait = aspect < 0.85;

    let dist = isPortrait ? 19.5 : 13.8;
    if (aspect < 0.55) dist = 22.8;

    if (mode === 'parallel') {
      // Perfectly flat, perpendicular view: board plane is 100% parallel to the screen
      // Auto-fits the full board width & height on EVERY PC, tablet & phone screen!
      const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
      const padW = BOARD_LEN * 1.12;
      const padH = BOARD_WID * 1.38;
      const distForWidth = padW / (2 * Math.tan(hFovRad / 2));
      const distForHeight = padH / (2 * Math.tan(vFovRad / 2));
      const exactY = Math.max(distForWidth, distForHeight) + this.boardTopWorldY;
      // Tiny positive Z offset keeps the board strictly oriented with player row at bottom
      this.targetCamPos.set(0, exactY, 0.001);
    } else if (mode === 'phone') {
      // Zoomed & tightly centered view tailored for phones (easy big taps!)
      const zDist = isPortrait ? 12.8 : 9.4;
      this.targetCamPos.set(0, zDist * 0.92, zDist * 0.42);
    } else if (mode === 'top') {
      // Crisp overhead zenithal view (zero blind spots)
      const tDist = isPortrait ? 18.8 : 13.2;
      this.targetCamPos.set(0, tDist, 0.6);
    } else if (mode === 'cinema') {
      // Dramatic royal 3/4 view showcasing buildings & engraved brass
      this.targetCamPos.set(
        isPortrait ? 4.8 : 6.4,
        isPortrait ? 10.6 : 7.0,
        isPortrait ? dist * 0.72 : dist * 0.72
      );
    } else {
      // Tactical golden-angle view showing every pit clearly
      this.targetCamPos.set(0, isPortrait ? 14.2 : 10.4, isPortrait ? dist * 0.54 : dist * 0.6);
    }

    this.toLocalPerspective(this.targetCamPos);

    if (instant) {
      this.camera.position.copy(this.targetCamPos);
      this.controls.update();
      this.isLerpingCam = false;
    } else {
      this.isLerpingCam = true;
    }
  }

  setCameraLocked(locked) {
    this.cameraLocked = !!locked;
    this.controls.enabled = !this.cameraLocked;
    this.canvas.style.cursor = this.cameraLocked ? 'default' : 'grab';
    return this.cameraLocked;
  }

  toggleCameraLock() {
    return this.setCameraLocked(!this.cameraLocked);
  }

  triggerCoinFlip() {
    if (!this.flipCoin) return;
    this.flipCoin.visible = true;
    this.flipCoin.position.set(0, 2.35, 0);
    this.flipCoin.rotation.set(0.18, 0.25, -0.2);
    this.flipCoinBaseRotation = this.flipCoin.rotation.clone();
    this.flipCoin.scale.setScalar(2);
    this.coinFlipTime = 0;
  }

  toggleCameraMode() {
    const order = ['tactical', 'parallel', 'phone', 'top', 'cinema'];
    const labels = {
      tactical: 'Vue Classique',
      parallel: 'Vue Parallèle',
      phone: 'Zoom Mobile',
      top: 'Vue du Dessus',
      cinema: 'Vue Cinéma',
    };
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    const next = order[nextIdx];
    this.applyCameraPreset(next, false);
    return { mode: next, label: labels[next] };
  }

  getSnapshotDataUrl() {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }

  updateProjectedLabels() {
    if (!this.callbacks.onLabelsUpdate || !this.currentState) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const projected = [];

    for (let i = 0; i < 12; i++) {
      const c = this.pitCenters[i];
      // Offset badge slightly toward outer edge of each row
      const zOff = i < 6 ? PIT_RADIUS + 0.34 : -(PIT_RADIUS + 0.34);
      const p = new THREE.Vector3(c.x, this.boardTopWorldY + 0.08, c.z + zOff);
      p.project(this.camera);

      const isLegal = this.interactive && !this.isAnimating && this.legalMoves.has(i);
      let capHint = 0;
      if (isLegal && this.assistEnabled) {
        const sim = simulateMove(this.currentState.pits, this.currentTurn, i);
        if (sim && sim.capturedCount > 0) capHint = sim.capturedCount;
      }

      projected.push({
        index: i,
        x: (p.x * 0.5 + 0.5) * w,
        y: (-p.y * 0.5 + 0.5) * h,
        count: this.currentState.pits[i],
        legal: isLegal,
        hovered: this.hoveredPit === i,
        capHint,
      });
    }

    this.callbacks.onLabelsUpdate(projected);
  }

  restoreRendererState(reapplyThemes = false) {
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    if (reapplyThemes) {
      if (this.currentMapTheme) this.applyMapTheme(this.currentMapTheme);
      if (this.currentBoardTheme) this.applyBoardTheme(this.currentBoardTheme);
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  bindEvents() {
    this.onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.applyCameraPreset(this.cameraMode, false);
    };
    window.addEventListener('resize', this.onResize);

    this.onVisibilityChange = () => {
      if (document.hidden) {
        this.clock.stop();
        return;
      }
      this.clock.start();
      this.restoreRendererState(this.webglContextLost);
      this.webglContextLost = false;
    };
    this.onWebGLContextLost = (event) => {
      event.preventDefault();
      this.webglContextLost = true;
    };
    this.onWebGLContextRestored = () => {
      this.restoreRendererState(true);
      this.webglContextLost = false;
    };
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('webglcontextlost', this.onWebGLContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onWebGLContextRestored);

    const getPitAtEvent = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pitHitTargets);
      return hits.length > 0 ? hits[0].object.userData.pitIndex : -1;
    };

    this.onPointerMove = (e) => {
      if (e.pointerType === 'touch') return; // Touch uses clean two-tap preview in Apprenti mode
      if (!this.interactive || this.isAnimating) {
        if (this.hoveredPit !== -1) {
          this.hoveredPit = -1;
          this.updatePreviewHighlights(-1);
        }
        return;
      }
      const pit = getPitAtEvent(e);
      if (pit !== this.hoveredPit) {
        this.hoveredPit = pit;
        this.canvas.style.cursor = this.legalMoves.has(pit) ? 'pointer' : 'grab';
        this.updatePreviewHighlights(pit);
      }
    };

    this.onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this.onPointerUp = (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      // Ignore drags meant to orbit the camera
      if (Math.hypot(dx, dy) > 10) return;
      if (!this.interactive || this.isAnimating) return;

      const pit = getPitAtEvent(e);
      if (pit >= 0 && this.legalMoves.has(pit)) {
        // Single tap always plays immediately — all Apprenti hints are already visible!
        this.hoveredPit = -1;
        this.updatePreviewHighlights(-1);
        this.callbacks.onPitClick?.(pit);
      }
    };

    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
  }

  animate() {
    this.rafId = requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    // Accumulate only rendered time. Clock.elapsedTime jumps forward while a
    // mobile browser suspends the tab, which caused lighting/flicker changes.
    this.animationTime += dt;
    const t = this.animationTime;

    // A map-specific panorama travels around the landmark, then settles over the board.
    if (this.introState) {
      const elapsed = (performance.now() - this.introState.startTime) / 1000;
      const u = Math.min(1, elapsed / this.introState.duration);
      const pathU = u * u * (3 - 2 * u);
      this.camera.position.copy(this.introState.cameraPath.getPoint(pathU));
      this.controls.target.copy(this.introState.targetPath.getPoint(pathU));
      if (this.introState.stageEl) {
        this.introState.stageEl.textContent = u < 0.32 ? 'VUE PANORAMIQUE' : u < 0.72 ? 'DÉCOUVERTE DU LIEU' : 'LE PLATEAU ENTRE EN SCÈNE';
      }

      if (u >= 1) {
        this.skipIntro();
      }
    } else {
      // Gentle camera preset transition
      if (this.isLerpingCam) {
        this.camera.position.lerp(this.targetCamPos, dt * 4.5);
        if (this.camera.position.distanceTo(this.targetCamPos) < 0.05) {
          this.isLerpingCam = false;
        }
      }

      // Keep camera target smoothly centered (no board shake on capture/win)
      this.controls.target.lerp(new THREE.Vector3(0, 0.35, 0), dt * 8);
    }

    this.controls.update();

    // Animate glowing rings for legal pits
    for (let i = 0; i < 12; i++) {
      const mat = this.pitRings[i].material;
      if (this.interactive && !this.isAnimating && this.legalMoves.has(i)) {
        if (this.hoveredPit === i) {
          mat.color.setHex(0xffe066);
          mat.opacity = 0.92;
        } else {
          mat.color.setHex(0xdba53a);
          mat.opacity = 0.24 + Math.sin(t * 3.2 + i * 0.4) * 0.14;
        }
      } else {
        mat.opacity = Math.max(0, mat.opacity - dt * 5);
      }
    }

    // Parabolic seed flight animations
    for (let i = this.activeAnims.length - 1; i >= 0; i--) {
      const a = this.activeAnims[i];
      a.elapsed += dt;
      if (a.elapsed < a.delay) continue;

      const u = Math.min(1, (a.elapsed - a.delay) / a.duration);
      const ease = 1 - Math.pow(1 - u, 2.2);

      a.mesh.position.lerpVectors(a.startPos, a.targetPos, ease);
      // Graceful gravity parabola + tiny bounce at end
      const arc = Math.sin(u * Math.PI) * a.arcHeight;
      const bounce = u > 0.85 ? Math.sin(((u - 0.85) / 0.15) * Math.PI) * 0.08 : 0;
      a.mesh.position.y += arc + bounce;
      a.mesh.rotation.x += a.spinX * dt;
      a.mesh.rotation.y += a.spinY * dt;

      if (u >= 1 && !a.landed) {
        a.landed = true;
        a.mesh.position.copy(a.targetPos);
        a.onLand?.();
        this.activeAnims.splice(i, 1);
      }
    }

    // Capture sparkle particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 6.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(1 - (p.life / p.maxLife) * 0.6);
    }

    // Expanding capture shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const u = sw.life / sw.maxLife;
      const scale = 1 + u * 2.2;
      sw.mesh.scale.set(scale, scale, 1);
      sw.mesh.material.opacity = (1 - u) * 0.82;
    }

    // Living oil lamp flicker
    if (this.lampLight && this.lampFlame) {
      const flicker = 1 + Math.sin(t * 11.3) * 0.08 + Math.sin(t * 19.7) * 0.05;
      this.lampLight.intensity = (this.baseLampInt || 5.2) * flicker;
      this.lampFlame.scale.set(0.85, 1.85 + Math.sin(t * 14.0) * 0.16, 0.85);
      this.lampFlame.rotation.z = Math.sin(t * 7.5) * 0.08;
    }

    // Update articulated 3D hands
    if (this.hands) {
      this.hands.update(dt);
      // Lock any seeds currently carried directly inside the palm (exact frame sync, zero stutter!)
      if (this.heldSeedsSync && this.hands.hands[this.heldSeedsSync.player]) {
        const hp = this.hands.hands[this.heldSeedsSync.player].root.position;
        let i = 0;
        const count = Math.max(1, this.heldSeedsSync.set.size);
        for (const m of this.heldSeedsSync.set) {
          const a = (i / count) * Math.PI * 2;
          const r = Math.min(0.18, 0.06 + (i % 3) * 0.05);
          m.position.set(
            hp.x + Math.cos(a) * r,
            hp.y - 0.16 + Math.floor(i / 4) * 0.06,
            hp.z + Math.sin(a) * r
          );
          i++;
        }
      }
    }

    // Animate living thematic props (floating pirogue, swaying palms)
    if (this.mapProps) {
      this.mapProps.update(t);
    }

    // Gentle ripple shine on water maps (Ganvié / Ouidah)
    if (this.waterMesh && this.waterMesh.visible) {
      this.waterMesh.position.y = GROUND_Y + 0.08 + Math.sin(t * 1.1) * 0.025;
    }

    // Animate royal golden coin flip at start of match
    if (this.flipCoin && this.coinFlipTime >= 0) {
      this.coinFlipTime += dt;
      const shellBaseY = this.boardTopWorldY;
      const startY = 2.35;
      const launchVelocity = 4.6;
      const gravity = 10.5;
      const shellHalfHeight = 0.49;
      const landingY = shellBaseY + shellHalfHeight;
      const impactTime = (launchVelocity + Math.sqrt(
        launchVelocity * launchVelocity + 2 * gravity * (startY - landingY)
      )) / gravity;
      const spinX = 17.5;
      const spinZ = 4.8;

      if (this.coinFlipTime <= impactTime) {
        const t = this.coinFlipTime;
        this.flipCoin.position.y = startY + launchVelocity * t - 0.5 * gravity * t * t;
        this.flipCoin.rotation.x = this.flipCoinBaseRotation.x + spinX * t;
        this.flipCoin.rotation.z = this.flipCoinBaseRotation.z + spinZ * t;
      } else {
        const afterImpact = this.coinFlipTime - impactTime;
        const bounceDuration = 0.48;
        const bounceU = Math.min(1, afterImpact / bounceDuration);
        const squash = Math.exp(-afterImpact * 24);
        const bounce = Math.sin(bounceU * Math.PI) * 0.13 * (1 - bounceU);
        const scaleY = 1 - 0.28 * squash;
        this.flipCoin.scale.set(2 * (1 + 0.11 * squash), 2 * scaleY, 2 * (1 + 0.07 * squash));
        this.flipCoin.position.y = shellBaseY + shellHalfHeight * scaleY + bounce;
        this.flipCoin.rotation.x = this.flipCoinBaseRotation.x + spinX * impactTime + Math.sin(afterImpact * 18) * 0.22 * Math.exp(-afterImpact * 7);
        this.flipCoin.rotation.z = this.flipCoinBaseRotation.z + spinZ * impactTime + Math.sin(afterImpact * 14) * 0.12 * Math.exp(-afterImpact * 8);
      }

      if (this.coinFlipTime >= impactTime + 0.72) {
        this.coinFlipTime = -1;
        this.spawnCaptureBurst(new THREE.Vector3(0, 1.6, 0), 14);
        this.flipCoin.visible = false;
      }
    }

    // Drifting golden dust motes
    if (this.dustPoints) {
      const positions = this.dustPoints.geometry.attributes.position.array;
      for (let i = 0; i < this.dustPhases.length; i++) {
        const j = i * 3;
        const phase = this.dustPhases[i];
        const drift = this.dustDrift[i];
        positions[j] = this.dustBasePositions[j] + Math.sin(t * 0.19 + phase) * drift;
        positions[j + 1] = this.dustBasePositions[j + 1] + Math.sin(t * 0.32 + phase * 1.7) * 0.12;
        positions[j + 2] = this.dustBasePositions[j + 2] + Math.cos(t * 0.16 + phase) * drift * 0.7;
      }
      this.dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
    this.updateProjectedLabels();
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onWebGLContextRestored);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
