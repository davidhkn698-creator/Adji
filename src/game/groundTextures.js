import * as THREE from 'three';

/**
 * Generates realistic PBR diffuse + bump textures for each map's ground surface
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createMapGroundTextures(mapId) {
  const size = 512;
  const diff = document.createElement('canvas');
  const bump = document.createElement('canvas');
  diff.width = bump.width = size;
  diff.height = bump.height = size;
  const dCtx = diff.getContext('2d');
  const bCtx = bump.getContext('2d');

  if (mapId === 'kpassè') {
    dCtx.fillStyle = '#4b4932';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const x = hash2(i, 61) * size;
      const y = hash2(i, 67) * size;
      const r = 2 + hash2(i, 71) * 11;
      dCtx.fillStyle = hash2(i, 73) > 0.5 ? 'rgba(120,137,79,0.35)' : 'rgba(35,48,28,0.3)';
      dCtx.beginPath(); dCtx.ellipse(x, y, r * 1.8, r, hash2(i, 79), 0, Math.PI * 2); dCtx.fill();
    }
  } else if (mapId === 'dangbe') {
    dCtx.fillStyle = '#a4784f';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 64) for (let x = 0; x < size; x += 96) {
      dCtx.fillStyle = `rgba(83,47,28,${0.12 + hash2(x, y) * 0.12})`;
      dCtx.fillRect(x + 3, y + 3, 90, 58);
      bCtx.fillStyle = '#a0a0a0'; bCtx.fillRect(x + 4, y + 4, 88, 56);
    }
  } else if (mapId === 'ganvie') {
    // Weathered teak deck planks over the lagoon
    dCtx.fillStyle = '#5c4129';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    const plankH = 32;
    for (let y = 0; y < size; y += plankH) {
      const shade = (hash2(y, 1) - 0.5) * 26;
      dCtx.fillStyle = `rgb(${98 + shade},${68 + shade * 0.8},${44 + shade * 0.6})`;
      dCtx.fillRect(0, y + 2, size, plankH - 4);
      // Plank grain lines
      for (let g = 0; g < 6; g++) {
        dCtx.fillStyle = 'rgba(30,15,5,0.12)';
        dCtx.fillRect(0, y + 4 + g * 4, size, 1);
      }
      // Seam gap
      dCtx.fillStyle = '#24170c';
      dCtx.fillRect(0, y, size, 3);
      bCtx.fillStyle = '#141414';
      bCtx.fillRect(0, y, size, 4);
      bCtx.fillStyle = '#d8d8d8';
      bCtx.fillRect(0, y + 4, size, plankH - 6);
    }
  } else if (mapId === 'ouidah') {
    // Sunlit rippled Atlantic coastal sand
    dCtx.fillStyle = '#d9b57e';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#7a7a7a';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const wave = Math.sin(y * 0.095) * 0.5 + 0.5;
      dCtx.fillStyle = `rgba(${235 - wave * 34},${202 - wave * 32},${145 - wave * 28},0.55)`;
      dCtx.fillRect(0, y, size, 1);
      const bVal = Math.round(90 + wave * 120);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 4500; i++) {
      const x = hash2(i, 2) * size;
      const y = hash2(i, 3) * size;
      dCtx.fillStyle = hash2(i, 4) > 0.5 ? 'rgba(255,248,225,0.35)' : 'rgba(130,90,45,0.28)';
      dCtx.fillRect(x, y, 2, 2);
    }
  } else if (mapId === 'cotonou') {
    // Sleek dark architectural terrazzo / marble courtyard tiles
    dCtx.fillStyle = '#18202c';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#a0a0a0';
    bCtx.fillRect(0, 0, size, size);
    const tile = 64;
    for (let r = 0; r < size; r += tile) {
      for (let c = 0; c < size; c += tile) {
        const s = (hash2(c, r) - 0.5) * 18;
        dCtx.fillStyle = `rgb(${28 + s},${36 + s},${48 + s})`;
        dCtx.fillRect(c + 2, r + 2, tile - 4, tile - 4);
        dCtx.strokeStyle = 'rgba(234,179,56,0.14)';
        dCtx.lineWidth = 2;
        dCtx.strokeRect(c + 1, r + 1, tile - 2, tile - 2);
        bCtx.fillStyle = '#1c1c1c';
        bCtx.fillRect(c, r, tile, 2);
        bCtx.fillRect(c, r, 2, tile);
      }
    }
    // Subtle mineral speckles
    for (let i = 0; i < 2000; i++) {
      const x = hash2(i, 7) * size;
      const y = hash2(i, 9) * size;
      dCtx.fillStyle = 'rgba(255,255,255,0.06)';
      dCtx.fillRect(x, y, 2, 2);
    }
  } else if (mapId === 'natitingou') {
    // Hand-dressed Atacora stone slabs & mountain clay mortar
    dCtx.fillStyle = '#756150';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#2c2c2c';
    bCtx.fillRect(0, 0, size, size);
    const rows = 8;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * 42;
      for (let c = -1; c < 6; c++) {
        const x = c * 96 + offset;
        const y = r * rh;
        const s = (hash2(c + 5, r + 3) - 0.5) * 28;
        dCtx.fillStyle = `rgb(${152 + s},${124 + s * 0.85},${98 + s * 0.7})`;
        dCtx.fillRect(x + 3, y + 3, 90, rh - 6);
        bCtx.fillStyle = '#dedede';
        bCtx.fillRect(x + 4, y + 4, 88, rh - 8);
      }
    }
  } else if (mapId === 'pendjari') {
    // Sun-baked ochre savanna earth with organic cracks & pebbles
    dCtx.fillStyle = '#8d532a';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const x = hash2(i, 11) * size;
      const y = hash2(i, 13) * size;
      const rad = 6 + hash2(i, 17) * 24;
      dCtx.fillStyle = hash2(i, 19) > 0.5 ? 'rgba(182,118,58,0.16)' : 'rgba(65,32,12,0.18)';
      dCtx.beginPath();
      dCtx.arc(x, y, rad, 0, Math.PI * 2);
      dCtx.fill();
      bCtx.fillStyle = hash2(i, 23) > 0.5 ? 'rgba(200,200,200,0.2)' : 'rgba(40,40,40,0.2)';
      bCtx.beginPath();
      bCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      bCtx.fill();
    }
    // Fine cracks
    dCtx.strokeStyle = 'rgba(48,22,8,0.38)';
    bCtx.strokeStyle = '#1a1a1a';
    for (let i = 0; i < 28; i++) {
      let cx = hash2(i, 31) * size;
      let cy = hash2(i, 37) * size;
      dCtx.beginPath();
      bCtx.beginPath();
      dCtx.moveTo(cx, cy);
      bCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (hash2(i * 10 + s, 41) - 0.5) * 44;
        cy += (hash2(i * 10 + s, 43) - 0.5) * 44;
        dCtx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      dCtx.lineWidth = 2;
      bCtx.lineWidth = 2.5;
      dCtx.stroke();
      bCtx.stroke();
    }
  } else if (mapId === 'amazone') {
    // Esplanade de l'Amazone: sleek bright granite plaza pavers with radial bronze/gold joints
    dCtx.fillStyle = '#c4beb3';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#a8a8a8';
    bCtx.fillRect(0, 0, size, size);
    const tile = 64;
    for (let r = 0; r < size; r += tile) {
      for (let c = 0; c < size; c += tile) {
        const s = (hash2(c * 3, r * 5) - 0.5) * 16;
        dCtx.fillStyle = `rgb(${194 + s},${188 + s},${176 + s})`;
        dCtx.fillRect(c + 2, r + 2, tile - 4, tile - 4);
        dCtx.strokeStyle = 'rgba(120,108,88,0.28)';
        dCtx.lineWidth = 2;
        dCtx.strokeRect(c + 1, r + 1, tile - 2, tile - 2);
        bCtx.fillStyle = '#383838';
        bCtx.fillRect(c, r, tile, 2);
        bCtx.fillRect(c, r, 2, tile);
      }
    }
    // Fine granite mineral speckles
    for (let i = 0; i < 3200; i++) {
      const x = hash2(i, 21) * size;
      const y = hash2(i, 22) * size;
      dCtx.fillStyle = hash2(i, 23) > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(70,64,58,0.18)';
      dCtx.fillRect(x, y, 2, 2);
    }
  } else {
    // Abomey: warm royal pounded laterite earth courtyard
    dCtx.fillStyle = '#844b2c';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const x = hash2(i, 5) * size;
      const y = hash2(i, 6) * size;
      const rad = 4 + hash2(i, 8) * 18;
      dCtx.fillStyle = hash2(i, 12) > 0.45 ? 'rgba(156,88,48,0.18)' : 'rgba(62,28,14,0.18)';
      dCtx.beginPath();
      dCtx.arc(x, y, rad, 0, Math.PI * 2);
      dCtx.fill();
      bCtx.fillStyle = hash2(i, 15) > 0.5 ? 'rgba(210,210,210,0.16)' : 'rgba(55,55,55,0.16)';
      bCtx.beginPath();
      bCtx.arc(x, y, rad * 0.65, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(diff);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
    t.anisotropy = 8;
  });
  return { map, bumpMap };
}
