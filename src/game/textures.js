import * as THREE from 'three';

/**
 * Deterministic pseudo-random helper for repeatable organic textures
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * High-res carved African Iroko / Teak wood PBR texture set
 */
export function createWoodTextures() {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  diffCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  diffCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const dCtx = diffCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const dImg = dCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;

      // Flowing horizontal Iroko wood grain with cathedral bends
      const warp = fbm(nx * 2.5, ny * 6.0, 4) * 1.45;
      const fine = fbm(nx * 18.0, ny * 90.0, 3);
      const rings = Math.sin((ny * 18.0 + warp * 3.1) * Math.PI * 2);
      const grain = (rings * 0.5 + 0.5) * 0.72 + fine * 0.28;

      // Pores along the fiber
      const pore = hash2(Math.floor(x * 0.65), y) > 0.965 ? -0.22 : 0;
      const t = Math.max(0, Math.min(1, grain + pore));

      // Warm dark royal Iroko palette (deep espresso -> warm amber mahogany)
      const r = Math.round(54 + t * 92);
      const g = Math.round(28 + t * 52);
      const b = Math.round(14 + t * 24);

      const idx = (y * size + x) * 4;
      dImg.data[idx] = r;
      dImg.data[idx + 1] = g;
      dImg.data[idx + 2] = b;
      dImg.data[idx + 3] = 255;

      const bump = Math.round(Math.max(0, Math.min(255, (t * 0.8 + fine * 0.2) * 255)));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bump;
      bImg.data[idx + 3] = 255;

      // Hand-rubbed satin patina: darker veins slightly glossier
      const rough = Math.round(88 + (1 - t) * 76 + (pore < 0 ? 45 : 0));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rough);
      rImg.data[idx + 3] = 255;
    }
  }

  dCtx.putImageData(dImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(diffCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap].forEach((tex) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
  });

  return { map, bumpMap, roughnessMap };
}

/**
 * Woven raffia palm mat (natte traditionnelle béninoise)
 */
export function createRaffiaTextures() {
  const size = 512;
  const diff = document.createElement('canvas');
  const bump = document.createElement('canvas');
  diff.width = bump.width = size;
  diff.height = bump.height = size;
  const dCtx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');

  // Warm natural straw base
  dCtx.fillStyle = '#c8a675';
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#555';
  bCtx.fillRect(0, 0, size, size);

  const stripW = 16;
  const rows = size / stripW;
  const cols = size / stripW;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const over = (r + c) % 2 === 0;
      const x = c * stripW;
      const y = r * stripW;
      const shade = (hash2(c, r) - 0.5) * 18;

      // Occasional traditional dyed accent stripes (terracotta & dark brown)
      const isBandRed = r % 16 === 4 || r % 16 === 5;
      const isBandDark = r % 16 === 6;

      let red = 204 + shade;
      let green = 168 + shade * 0.9;
      let blue = 114 + shade * 0.6;

      if (over && isBandRed) {
        red = 148 + shade;
        green = 58 + shade * 0.4;
        blue = 38 + shade * 0.3;
      } else if (over && isBandDark) {
        red = 72 + shade * 0.5;
        green = 48 + shade * 0.4;
        blue = 30 + shade * 0.3;
      }

      const grad = over
        ? dCtx.createLinearGradient(x, y, x, y + stripW)
        : dCtx.createLinearGradient(x, y, x + stripW, y);
      grad.addColorStop(0, `rgb(${red * 0.72},${green * 0.72},${blue * 0.72})`);
      grad.addColorStop(0.5, `rgb(${Math.min(255, red * 1.08)},${Math.min(255, green * 1.08)},${Math.min(255, blue * 1.08)})`);
      grad.addColorStop(1, `rgb(${red * 0.68},${green * 0.68},${blue * 0.68})`);

      dCtx.fillStyle = grad;
      dCtx.fillRect(x, y, stripW, stripW);

      // Subtle fiber line
      dCtx.strokeStyle = 'rgba(60, 35, 15, 0.14)';
      dCtx.lineWidth = 1;
      dCtx.beginPath();
      if (over) {
        dCtx.moveTo(x, y + stripW * 0.33);
        dCtx.lineTo(x + stripW, y + stripW * 0.33);
        dCtx.moveTo(x, y + stripW * 0.66);
        dCtx.lineTo(x + stripW, y + stripW * 0.66);
      } else {
        dCtx.moveTo(x + stripW * 0.33, y);
        dCtx.lineTo(x + stripW * 0.33, y + stripW);
        dCtx.moveTo(x + stripW * 0.66, y);
        dCtx.lineTo(x + stripW * 0.66, y + stripW);
      }
      dCtx.stroke();

      // Bump gradient for tactile weaving relief
      const bGrad = over
        ? bCtx.createLinearGradient(x, y, x, y + stripW)
        : bCtx.createLinearGradient(x, y, x + stripW, y);
      bGrad.addColorStop(0, '#3a3a3a');
      bGrad.addColorStop(0.5, over ? '#f0f0f0' : '#d2d2d2');
      bGrad.addColorStop(1, '#3a3a3a');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x, y, stripW, stripW);
    }
  }

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3.2, 2.4);
    t.anisotropy = 8;
  });

  return { map, bumpMap };
}

/**
 * Traditional Beninese woven royal cloth (pagne tissé / Kente-inspired)
 */
export function createPagneTextures() {
  const size = 512;
  const diff = document.createElement('canvas');
  const bump = document.createElement('canvas');
  diff.width = bump.width = size;
  diff.height = bump.height = size;
  const ctx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');

  // Rich Benin heritage palette: forest green, royal gold, crimson, deep indigo, ivory
  const palette = ['#0d5c38', '#d99b1c', '#9e231f', '#1a2744', '#e8d6b0'];

  const bands = 12;
  const bandH = size / bands;
  for (let i = 0; i < bands; i++) {
    const color = palette[i % palette.length];
    ctx.fillStyle = color;
    ctx.fillRect(0, i * bandH, size, bandH);

    // Woven geometric diamond & chevron motifs inside each band
    const accent = i % 2 === 0 ? '#f0c44d' : '#f2ead7';
    const step = 32;
    ctx.fillStyle = accent;
    for (let x = 0; x < size; x += step) {
      if (i % 3 === 0) {
        // Diamond
        ctx.beginPath();
        ctx.moveTo(x + step * 0.5, i * bandH + 6);
        ctx.lineTo(x + step - 6, i * bandH + bandH * 0.5);
        ctx.lineTo(x + step * 0.5, i * bandH + bandH - 6);
        ctx.lineTo(x + 6, i * bandH + bandH * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (i % 3 === 1) {
        // Alternating royal bars
        ctx.fillStyle = x % 64 === 0 ? '#0d5c38' : '#1a1109';
        ctx.fillRect(x + 4, i * bandH + 6, step - 8, bandH - 12);
      } else {
        // Tiny woven squares
        ctx.fillStyle = x % 64 === 0 ? '#f0c44d' : '#9e231f';
        ctx.fillRect(x + 8, i * bandH + bandH * 0.28, step - 16, bandH * 0.44);
      }
    }

    // Crisp gold divider stripes between bands
    ctx.fillStyle = '#d49a2a';
    ctx.fillRect(0, i * bandH, size, 3);
    ctx.fillStyle = '#18100a';
    ctx.fillRect(0, i * bandH + 3, size, 2);
  }

  // Fine cloth warp/weft overlay
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < size; y += 4) {
    ctx.fillRect(0, y, size, 1);
    bCtx.fillStyle = y % 8 === 0 ? '#b8b8b8' : '#585858';
    bCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 0, 1, size);
  }

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.anisotropy = 8;
  });

  return { map, bumpMap };
}

/**
 * Sun-baked terracotta / laterite clay courtyard texture
 */
export function createCourtyardTextures() {
  const size = 512;
  const diff = document.createElement('canvas');
  const bump = document.createElement('canvas');
  diff.width = bump.width = size;
  diff.height = bump.height = size;
  const dCtx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');
  const dImg = dCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.015, y * 0.015, 4);
      const speck = hash2(x, y) * 0.14;
      const t = Math.min(1, n * 0.86 + speck);
      const idx = (y * size + x) * 4;

      // Warm Beninese laterite earth / terracotta courtyard
      dImg.data[idx] = Math.round(92 + t * 54);
      dImg.data[idx + 1] = Math.round(58 + t * 34);
      dImg.data[idx + 2] = Math.round(38 + t * 22);
      dImg.data[idx + 3] = 255;

      const bVal = Math.round(t * 255);
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  dCtx.putImageData(dImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 4);
    t.anisotropy = 4;
  });

  return { map, bumpMap };
}

/**
 * Natural organic mottled texture for Adji seeds (Caesalpinia bonduc)
 */
export function createSeedTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.04, y * 0.04, 3);
      const ring = Math.sin(y * 0.09 + n * 4.5) * 0.5 + 0.5;
      const v = Math.round(188 + n * 42 + ring * 20);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, v);
      img.data[idx + 1] = Math.min(255, Math.round(v * 0.96));
      img.data[idx + 2] = Math.min(255, Math.round(v * 0.88));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Engraved Dahomean royal brass frieze (bas-relief style for board sides)
 * Features geometric chevrons, sun medallions, and royal Abomey borders.
 */
export function createDahomeyBrassTexture() {
  const w = 1024;
  const h = 128;
  const diff = document.createElement('canvas');
  const bump = document.createElement('canvas');
  diff.width = bump.width = w;
  diff.height = bump.height = h;
  const ctx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');

  // Deep patinated bronze background
  ctx.fillStyle = '#3d2810';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#262626';
  bCtx.fillRect(0, 0, w, h);

  // Top & bottom raised brass rails
  const drawRail = (y, hh) => {
    ctx.fillStyle = '#e0b048';
    ctx.fillRect(0, y, w, hh);
    bCtx.fillStyle = '#efefef';
    bCtx.fillRect(0, y, w, hh);
  };
  drawRail(4, 10);
  drawRail(18, 4);
  drawRail(h - 22, 4);
  drawRail(h - 14, 10);

  // Repeating royal geometric frieze: diamond suns + chevron wings
  const motifW = 128;
  const count = w / motifW;
  for (let i = 0; i < count; i++) {
    const cx = i * motifW + motifW * 0.5;
    const cy = h * 0.5;

    // Outer chevron frame
    ctx.strokeStyle = '#c8922d';
    ctx.lineWidth = 4;
    bCtx.strokeStyle = '#c8c8c8';
    bCtx.lineWidth = 4;
    [ctx, bCtx].forEach((c) => {
      c.beginPath();
      c.moveTo(cx - 52, cy);
      c.lineTo(cx, cy - 34);
      c.lineTo(cx + 52, cy);
      c.lineTo(cx, cy + 34);
      c.closePath();
      c.stroke();
    });

    // Inner gleaming sun rosette
    ctx.fillStyle = '#f0c85e';
    bCtx.fillStyle = '#ffffff';
    [ctx, bCtx].forEach((c) => {
      c.beginPath();
      c.arc(cx, cy, 14, 0, Math.PI * 2);
      c.fill();
    });

    // Center recessed dot
    ctx.fillStyle = '#4a3112';
    bCtx.fillStyle = '#303030';
    [ctx, bCtx].forEach((c) => {
      c.beginPath();
      c.arc(cx, cy, 5, 0, Math.PI * 2);
      c.fill();
    });

    // Flanking triangular royal spears
    ctx.fillStyle = '#d49d35';
    bCtx.fillStyle = '#d6d6d6';
    [ctx, bCtx].forEach((c) => {
      // Left dot/line
      c.beginPath();
      c.arc(cx - 64, cy, 6, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(cx - 38, cy - 26);
      c.lineTo(cx - 24, cy - 26);
      c.lineTo(cx - 31, cy - 12);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(cx + 38, cy + 26);
      c.lineTo(cx + 24, cy + 26);
      c.lineTo(cx + 31, cy + 12);
      c.closePath();
      c.fill();
    });
  }

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((t) => {
    t.anisotropy = 8;
  });
  return { map, bumpMap };
}

/**
 * Warm golden-hour Beninese sunset sky dome gradient texture
 */
export function createSunsetSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#14172a'); // Deep twilight indigo zenith
  grad.addColorStop(0.32, '#2d1e2b'); // Warm plum dusk
  grad.addColorStop(0.55, '#6e321e'); // Terracotta sunset glow
  grad.addColorStop(0.72, '#b86228'); // Amber horizon
  grad.addColorStop(1.0, '#24140a'); // Dark earth bounce
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

