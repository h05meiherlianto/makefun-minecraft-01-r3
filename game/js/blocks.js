import * as THREE from '../vendor/three.module.js';
import { mulberry32 } from './rng.js';

// Nine hand-painted block types. One tile each in a 4x4 procedural atlas.
export const BLOCKS = [
  null,
  { id: 1, key: 'sunbrick', name: 'Sunbrick', color: '#e0a63f', glow: false },
  { id: 2, key: 'cloudstone', name: 'Cloudstone', color: '#c2d7e6', glow: false },
  { id: 3, key: 'moss', name: 'Mosscap', color: '#639f66', glow: false },
  { id: 4, key: 'amberwood', name: 'Amberwood', color: '#a06b3e', glow: false },
  { id: 5, key: 'skyglass', name: 'Skyglass', color: '#79d6dd', glow: false },
  { id: 6, key: 'frostleaf', name: 'Frostleaf', color: '#cfe6f1', glow: false },
  { id: 7, key: 'emberrock', name: 'Emberrock', color: '#4a3a42', glow: true },
  { id: 8, key: 'starquartz', name: 'Starquartz', color: '#8a73e8', glow: true },
  { id: 9, key: 'prismite', name: 'Prismite', color: '#e996bd', glow: false },
];

export const HOTBAR = BLOCKS.slice(1);
export const BLOCK_COUNT = HOTBAR.length;

const TILE_PX = 48;
const GRID = 4;
const ATLAS_PX = TILE_PX * GRID;

function paintTile(ctx, ox, oy, block) {
  const rng = mulberry32(9173 + block.id * 733);
  const cell = TILE_PX / 12;
  const px = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x * cell, oy + y * cell, w * cell, h * cell);
  };
  const speckle = (colors, count, w = 1, h = 1) => {
    for (let i = 0; i < count; i++) {
      px(
        Math.floor(rng() * 12),
        Math.floor(rng() * 12),
        w,
        h,
        colors[Math.floor(rng() * colors.length)]
      );
    }
  };

  switch (block.key) {
    case 'sunbrick': {
      px(0, 0, 12, 12, '#d99f3b');
      for (let row = 0; row < 3; row++) {
        px(0, row * 4 + 3, 12, 1, '#a87327');
        px(0, row * 4, 12, 1, row === 0 ? '#f2c45c' : '#e5b34b');
        const offset = row % 2 === 0 ? 3 : 8;
        px(offset, row * 4, 1, 3, '#9c6a23');
        px(offset + 4 > 11 ? 0 : offset - 5, row * 4, 1, 3, '#a87327');
      }
      speckle(['#ffe08f', '#f8c96e', '#b87f2c'], 16);
      break;
    }
    case 'cloudstone': {
      px(0, 0, 12, 12, '#c8dae8');
      speckle(['#b3c9db', '#dcebf6', '#abc2d4', '#e8f3fb'], 34, 1, 1);
      for (let i = 0; i < 4; i++) {
        const y = 1 + Math.floor(rng() * 10);
        px(Math.floor(rng() * 8), y, 3, 1, '#b9cfe0');
      }
      break;
    }
    case 'moss': {
      px(0, 0, 12, 12, '#5d9b62');
      speckle(['#4a8150', '#74b877', '#87c986', '#3f7045'], 40);
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(rng() * 12);
        const y = Math.floor(rng() * 9);
        px(x, y, 1, 2 + Math.floor(rng() * 2), rng() < 0.5 ? '#8fd18d' : '#467a4b');
      }
      px(0, 11, 12, 1, '#3e6d43');
      break;
    }
    case 'amberwood': {
      px(0, 0, 12, 12, '#9c6638');
      for (let x = 0; x < 12; x += 2) {
        px(x, 0, 1, 12, x % 4 === 0 ? '#7c4c29' : '#8a552e');
      }
      speckle(['#bd8350', '#6e421f', '#c48f5b'], 18);
      px(4, 4, 2, 2, '#6b4020');
      px(9, 8, 2, 1, '#6b4020');
      px(0, 0, 1, 12, '#5f3a1d');
      px(11, 0, 1, 12, '#5f3a1d');
      break;
    }
    case 'skyglass': {
      px(0, 0, 12, 12, '#71d2da');
      for (let i = 0; i < 5; i++) {
        const x = Math.floor(rng() * 10);
        const y = Math.floor(rng() * 10);
        px(x, y, 2, 1, '#a9eef1');
        px(x + 1, y + 1, 1, 1, '#c8f8f9');
      }
      px(2, 8, 4, 1, '#4fa9b5');
      px(7, 3, 3, 1, '#4fa9b5');
      speckle(['#8ee4e9', '#5bbbc6', '#d5fbfc'], 14);
      break;
    }
    case 'frostleaf': {
      px(0, 0, 12, 12, '#d4e9f3');
      speckle(['#eaf9ff', '#bcd9e7', '#a9cada', '#f8ffff'], 36);
      for (let i = 0; i < 5; i++) {
        const x = 1 + Math.floor(rng() * 9);
        const y = Math.floor(rng() * 9);
        px(x, y, 1, 2, '#a3c6d8');
        px(x + 1, y, 1, 1, '#ffffff');
      }
      break;
    }
    case 'emberrock': {
      px(0, 0, 12, 12, '#41333b');
      speckle(['#2d232a', '#524148', '#5c474f', '#33272e'], 34);
      for (let i = 0; i < 4; i++) {
        const x = 1 + Math.floor(rng() * 9);
        const y = 1 + Math.floor(rng() * 9);
        px(x, y, 1, 1, '#ff8a3c');
        px(x + 1, y, 1, 1, '#ffc568');
      }
      px(3, 5, 4, 1, '#2a2027');
      px(6, 9, 3, 1, '#2a2027');
      break;
    }
    case 'starquartz': {
      px(0, 0, 12, 12, '#6e59c4');
      for (let i = 0; i < 3; i++) {
        const cx = 2 + Math.floor(rng() * 8);
        const cy = 2 + Math.floor(rng() * 8);
        px(cx, cy - 1, 1, 3, '#b7a4ff');
        px(cx - 1, cy, 3, 1, '#b7a4ff');
        px(cx, cy, 1, 1, '#f4eeff');
      }
      speckle(['#9a84f0', '#4c3b96', '#d9cbff'], 22);
      break;
    }
    case 'prismite': {
      px(0, 0, 12, 12, '#e68fb8');
      for (let i = -4; i < 12; i += 4) {
        for (let y = 0; y < 12; y++) {
          const x = i + y;
          if (x >= 0 && x < 12) {
            px(x, y, 1, 1, y % 8 < 4 ? '#f5b1ce' : '#8fe2c5');
          }
        }
      }
      speckle(['#ffd3e4', '#76cdb2', '#c86f9a'], 16);
      break;
    }
    default:
      px(0, 0, 12, 12, block.color);
  }

  // chiseled edge so blocks read as solid cubes
  ctx.strokeStyle = 'rgba(8, 16, 24, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox + 1, oy + 1, TILE_PX - 2, TILE_PX - 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox + 3, oy + 3, TILE_PX - 6, TILE_PX - 6);
}

export function createBlockAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_PX;
  canvas.height = ATLAS_PX;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (const block of HOTBAR) {
    const index = block.id - 1;
    const col = index % GRID;
    const row = Math.floor(index / GRID);
    paintTile(ctx, col * TILE_PX, row * TILE_PX, block);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;

  const uv = new Map();
  for (const block of HOTBAR) {
    const index = block.id - 1;
    const col = index % GRID;
    const row = Math.floor(index / GRID);
    uv.set(block.id, {
      u0: col / GRID,
      u1: (col + 1) / GRID,
      v0: 1 - (row + 1) / GRID,
      v1: 1 - row / GRID,
    });
  }

  return { canvas, texture, uv };
}
