import * as THREE from '../vendor/three.module.js';
import { BLOCKS } from './blocks.js';
import { mulberry32, hash2 } from './rng.js';

const CHUNK = 16;
const MAX_Y = 48;

const FACES = [
  { n: [1, 0, 0], verts: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.84 },
  { n: [-1, 0, 0], verts: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.76 },
  { n: [0, 1, 0], verts: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { n: [0, -1, 0], verts: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.52 },
  { n: [0, 0, 1], verts: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9 },
  { n: [0, 0, -1], verts: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.78 },
];
const FACE_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_CURVE = [0.52, 0.7, 0.85, 1.0];

// Theme: surface, sub-surface, underside, rare vein, landmark pillar/cap.
const THEMES = {
  hearth: { top: 3, sub: 2, under: 2, ore: 8, pillar: 4, cap: 8 },
  ember: { top: 7, sub: 7, under: 7, ore: 8, pillar: 7, cap: 8 },
  gloam: { top: 3, sub: 2, under: 7, ore: 4, pillar: 4, cap: 3 },
  frost: { top: 6, sub: 5, under: 5, ore: 2, pillar: 5, cap: 8 },
  prism: { top: 9, sub: 2, under: 9, ore: 5, pillar: 9, cap: 4 },
};

export const ISLAND_DEFS = [
  { key: 'hearth', name: 'Hearthrise', x: 0, z: 0, top: 8, radius: 13, theme: 'hearth', home: true },
  { key: 'ember', name: 'Ember Reach', x: 21, z: -21, top: 10, radius: 9, theme: 'ember' },
  { key: 'gloam', name: 'Gloam Hollow', x: -21, z: -21, top: 7, radius: 9, theme: 'gloam' },
  { key: 'frost', name: 'Frostspire', x: -23, z: 21, top: 9, radius: 8, theme: 'frost' },
  { key: 'prism', name: 'Prism Deck', x: 24, z: 22, top: 8, radius: 9, theme: 'prism' },
];

const MINI_ISLES = [
  { x: -46, z: 2, top: 17, radius: 3.2, theme: 'gloam' },
  { x: 45, z: -39, top: 21, radius: 2.6, theme: 'frost' },
  { x: 3, z: 51, top: 16, radius: 3.0, theme: 'prism' },
  { x: -8, z: -51, top: 23, radius: 2.4, theme: 'ember' },
  { x: 61, z: 17, top: 13, radius: 2.2, theme: 'hearth' },
  { x: -55, z: 42, top: 22, radius: 2.8, theme: 'frost' },
  { x: 36, z: 40, top: 27, radius: 2.0, theme: 'ember' },
];

const PILLARS = {
  hearth: { dx: 5, dz: -4, h: 8, block: 4, cap: 8 },
  ember: { dx: 2, dz: 2, h: 4, block: 7, cap: 8 },
  gloam: { dx: -3, dz: 1, h: 4, block: 4, cap: 3 },
  frost: { dx: 0, dz: -2, h: 5, block: 5, cap: 8 },
  prism: { dx: 2, dz: -2, h: 4, block: 9, cap: 4 },
};

const SUNSTONE_SPOTS = [
  [0.36, 0.04],
  [-0.2, 0.34],
  [-0.3, -0.3],
];
export const SUNSTONE_TOTAL = 12;

function keyOf(x, y, z) {
  return `${x},${y},${z}`;
}

function chunkKey(cx, cy, cz) {
  return `${cx},${cy},${cz}`;
}

export class World {
  constructor(scene, seed, atlas) {
    this.seed = seed;
    this.atlas = atlas;
    this.chunks = new Map();
    this.dirty = new Set();
    this.islands = [];
    this.sunstones = [];
    this.collected = 0;
    this.waves = 0;
    this.group = new THREE.Group();
    this.group.name = 'voxels';
    scene.add(this.group);
    this.material = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
    this.sunstoneGroup = new THREE.Group();
    this.sunstoneGroup.name = 'sunstones';
    scene.add(this.sunstoneGroup);
    this.glowTexture = makeGlowTexture();
    this.build();
  }

  /* ------------------------------- blocks ------------------------------- */

  addBlockRaw(x, y, z, id) {
    if (!id) return;
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const k = chunkKey(cx, cy, cz);
    let chunk = this.chunks.get(k);
    if (!chunk) {
      chunk = { cx, cy, cz, blocks: new Map(), mesh: null };
      this.chunks.set(k, chunk);
    }
    chunk.blocks.set(keyOf(x, y, z), id);
  }

  getBlock(x, y, z) {
    if (y > MAX_Y || y < -40) return 0;
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const chunk = this.chunks.get(chunkKey(cx, cy, cz));
    if (!chunk) return 0;
    return chunk.blocks.get(keyOf(x, y, z)) || 0;
  }

  setBlock(x, y, z, id) {
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const k = chunkKey(cx, cy, cz);
    let chunk = this.chunks.get(k);
    if (!chunk) {
      if (!id) return;
      chunk = { cx, cy, cz, blocks: new Map(), mesh: null };
      this.chunks.set(k, chunk);
    }
    const kk = keyOf(x, y, z);
    if (id) chunk.blocks.set(kk, id);
    else chunk.blocks.delete(kk);

    this.dirty.add(k);
    const lx = x - cx * CHUNK;
    const ly = y - cy * CHUNK;
    const lz = z - cz * CHUNK;
    if (lx === 0) this.dirty.add(chunkKey(cx - 1, cy, cz));
    if (lx === CHUNK - 1) this.dirty.add(chunkKey(cx + 1, cy, cz));
    if (ly === 0) this.dirty.add(chunkKey(cx, cy - 1, cz));
    if (ly === CHUNK - 1) this.dirty.add(chunkKey(cx, cy + 1, cz));
    if (lz === 0) this.dirty.add(chunkKey(cx, cy, cz - 1));
    if (lz === CHUNK - 1) this.dirty.add(chunkKey(cx, cy, cz + 1));
  }

  forEachBlock(fn) {
    for (const chunk of this.chunks.values()) {
      for (const [k, id] of chunk.blocks) {
        const [x, y, z] = k.split(',').map(Number);
        fn(x, y, z, id);
      }
    }
  }

  surfaceAt(x, z, startY = 32) {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    for (let y = startY; y >= -40; y--) {
      if (this.getBlock(bx, y, bz)) return y;
    }
    return null;
  }

  /* ----------------------------- generation ----------------------------- */

  build() {
    const rng = mulberry32(this.seed >>> 0);
    this.islands = ISLAND_DEFS.map((def, index) => ({
      ...def,
      index,
      phase: rng() * Math.PI * 2,
      rim: def.radius,
      minRim: Math.max(3.2, def.radius * 0.36),
      tops: new Map(),
      bottoms: new Map(),
    }));

    for (const island of this.islands) this.generateIsland(island);
    for (const mini of MINI_ISLES) this.generateMiniIsle(mini, rng);
    for (const island of this.islands) this.decorateIsland(island, rng);
    this.spawnSunstones(rng);

    this.home = this.islands[0];
    const homeSurface = this.surfaceAt(2, 2, 24) ?? this.home.top;
    this.spawn = new THREE.Vector3(2.5, homeSurface + 1.02, 2.5);

    // Keep the landing spot walkable: decorative boulders and props can otherwise
    // box the player into a 1x1 pocket on spawn.
    const sx = Math.floor(this.spawn.x);
    const sz = Math.floor(this.spawn.z);
    const sy = Math.floor(this.spawn.y);
    for (let x = sx - 2; x <= sx + 2; x++) {
      for (let z = sz - 2; z <= sz + 2; z++) {
        for (let y = sy; y <= sy + 3; y++) {
          if (this.getBlock(x, y, z)) this.setBlock(x, y, z, 0);
        }
      }
    }

    for (const k of this.chunks.keys()) this.dirty.add(k);
    this.flushDirty(9999);
  }

  generateIsland(island) {
    const theme = THEMES[island.theme];
    const R = island.radius;
    const r = Math.ceil(R);
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const dist = Math.hypot(dx, dz);
        const t = dist / R;
        if (t >= 1.02) continue;
        const theta = Math.atan2(dz, dx);
        const edge = 1 + 0.085 * Math.sin(theta * 3 + island.phase) + 0.05 * Math.sin(theta * 7 - island.phase * 1.7);
        if (t >= edge) continue;
        const tt = t / edge;
        const shape = 1 - tt * tt;
        const n1 = hash2(dx + island.index * 97, dz - island.index * 41, this.seed);
        const n2 = hash2(dx * 3 + 11, dz * 5 - 7, this.seed + 13);
        const surface = Math.floor(shape * 2.7 + n1 * 1.25);
        const depth = Math.floor(0.6 + Math.pow(shape, 0.78) * (R * 0.6) + n2 * 2.1);
        const top = island.top + surface;
        const bottom = island.top - depth;
        const lx = island.x + dx;
        const lz = island.z + dz;

        for (let y = bottom; y <= top; y++) {
          if (y < island.top - 3) {
            const hole = hash2(dx + y * 9, dz - y * 4, this.seed + 55);
            if (hole < 0.032 && tt > 0.4) continue;
          }
          let id;
          if (y === top) id = theme.top;
          else if (y > top - 2) id = theme.sub;
          else if (y <= bottom + 1) id = theme.under;
          else id = 2;
          if (y < top - 2) {
            const vein = hash2(dx * 7 + y * 3, dz * 5 - y * 11, this.seed + 77);
            if (vein < 0.045) id = theme.ore;
          }
          this.addBlockRaw(lx, y, lz, id);
        }
        island.tops.set(`${dx},${dz}`, top);
        island.bottoms.set(`${dx},${dz}`, bottom);
      }
    }
  }

  generateMiniIsle(mini, rng) {
    const theme = THEMES[mini.theme];
    const R = mini.radius;
    const r = Math.ceil(R);
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const t = Math.hypot(dx, dz) / R;
        if (t > 1) continue;
        const shape = 1 - t * t;
        const surface = Math.floor(shape * 1.6 + rng() * 1.1);
        const depth = Math.floor(0.8 + shape * 3.6 + rng() * 2);
        const top = mini.top + surface;
        const bottom = mini.top - depth;
        for (let y = bottom; y <= top; y++) {
          const id = y === top ? theme.top : y <= bottom + 1 ? theme.under : 2;
          this.addBlockRaw(mini.x + dx, y, mini.z + dz, id);
        }
      }
    }
  }

  decorateIsland(island, rng) {
    const theme = THEMES[island.theme];
    const pillar = PILLARS[island.key];
    const topAt = (dx, dz) => island.tops.get(`${Math.round(dx)},${Math.round(dz)}`);

    // landmark pillar
    const base = topAt(pillar.dx, pillar.dz);
    if (base !== undefined) {
      for (let i = 1; i <= pillar.h; i++) {
        this.addBlockRaw(island.x + pillar.dx, base + i, island.z + pillar.dz, pillar.block);
      }
      this.addBlockRaw(island.x + pillar.dx, base + pillar.h + 1, island.z + pillar.dz, pillar.cap);
      if (pillar.h >= 6) {
        // little beacon arms
        this.addBlockRaw(island.x + pillar.dx + 1, base + pillar.h - 1, island.z + pillar.dz, 5);
        this.addBlockRaw(island.x + pillar.dx - 1, base + pillar.h - 1, island.z + pillar.dz, 5);
      }
    }

    // hanging roots make the underside read as a floating island
    const rootCount = island.home ? 14 : 7;
    for (let i = 0; i < rootCount; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * island.radius * 0.65;
      const dx = Math.round(Math.cos(angle) * dist);
      const dz = Math.round(Math.sin(angle) * dist);
      const bottom = island.bottoms.get(`${dx},${dz}`);
      if (bottom === undefined) continue;
      const len = 2 + Math.floor(rng() * 4);
      for (let j = 1; j <= len; j++) {
        this.addBlockRaw(island.x + dx, bottom - j, island.z + dz, j === len ? theme.top : 4);
      }
    }

    // a couple of surface boulders
    for (let i = 0; i < 5; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = rng() * island.radius * 0.62;
      const dx = Math.round(Math.cos(angle) * dist);
      const dz = Math.round(Math.sin(angle) * dist);
      const top = topAt(dx, dz);
      if (top === undefined) continue;
      this.addBlockRaw(island.x + dx, top + 1, island.z + dz, theme.under);
      if (rng() < 0.5) this.addBlockRaw(island.x + dx + 1, top + 1, island.z + dz, theme.under);
    }

    island.pillarTop = base !== undefined ? base + pillar.h + 2 : island.top + 2;
  }

  spawnSunstones(rng) {
    const coreGeo = new THREE.OctahedronGeometry(0.42, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffc84d,
      emissive: 0xff9c2c,
      emissiveIntensity: 1.5,
      roughness: 0.24,
      metalness: 0.15,
      flatShading: true,
    });
    const beamGeo = new THREE.CylinderGeometry(0.07, 0.2, 16, 6, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd067,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haloMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffcf6b,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shared = { coreGeo, coreMat, beamGeo, beamMat, haloMat };

    for (const island of this.islands) {
      if (island.home) continue;
      for (const [fx, fz] of SUNSTONE_SPOTS) {
        const dx = Math.round(fx * island.radius);
        const dz = Math.round(fz * island.radius);
        const top = island.tops.get(`${dx},${dz}`);
        if (top === undefined) continue;
        const x = island.x + dx + 0.5;
        const z = island.z + dz + 0.5;
        // starquartz pedestal
        this.addBlockRaw(island.x + dx, top + 1, island.z + dz, 8);
        this.addBlockRaw(island.x + dx, top, island.z + dz, 8);
        const y = top + 2.5;

        const group = new THREE.Group();
        group.position.set(x, y, z);
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.scale.y = 1.5;
        group.add(core);
        const halo = new THREE.Sprite(haloMat);
        halo.scale.setScalar(2.4);
        group.add(halo);
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.y = 8;
        group.add(beam);
        this.sunstoneGroup.add(group);

        this.sunstones.push({
          group,
          core,
          halo,
          baseY: y,
          phase: rng() * Math.PI * 2,
          collected: false,
          island: island.key,
        });
      }
    }
  }

  /* ------------------------------- meshing ------------------------------- */

  buildChunkMesh(chunk) {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    let vi = 0;

    for (const [k, id] of chunk.blocks) {
      const [x, y, z] = k.split(',').map(Number);
      const tile = this.atlas.uv.get(id);
      if (!tile) continue;
      const tint = 0.965 + hash2(x * 3 + y * 5, z * 7 - y, this.seed) * 0.055;

      for (const face of FACES) {
        const [nx, ny, nz] = face.n;
        if (this.getBlock(x + nx, y + ny, z + nz)) continue;
        const axis = nx !== 0 ? 0 : ny !== 0 ? 1 : 2;
        const t1 = axis === 0 ? 1 : 0;
        const t2 = axis === 2 ? 1 : 2;

        for (let c = 0; c < 4; c++) {
          const v = face.verts[c];
          const d1 = v[t1] === 1 ? 1 : -1;
          const d2 = v[t2] === 1 ? 1 : -1;
          const o1 = [x + nx, y + ny, z + nz];
          o1[t1] += d1;
          const o2 = [x + nx, y + ny, z + nz];
          o2[t2] += d2;
          const oc = [x + nx, y + ny, z + nz];
          oc[t1] += d1;
          oc[t2] += d2;
          const b1 = this.getBlock(o1[0], o1[1], o1[2]) ? 1 : 0;
          const b2 = this.getBlock(o2[0], o2[1], o2[2]) ? 1 : 0;
          const bc = this.getBlock(oc[0], oc[1], oc[2]) ? 1 : 0;
          const ao = b1 && b2 ? 0 : 3 - (b1 + b2 + bc);
          const light = face.shade * AO_CURVE[ao] * tint;

          positions.push(x + v[0], y + v[1], z + v[2]);
          normals.push(nx, ny, nz);
          colors.push(light, light, light);
          const u = FACE_UV[c][0] ? tile.u1 : tile.u0;
          const w = FACE_UV[c][1] ? tile.v1 : tile.v0;
          uvs.push(u, w);
        }

        indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
        vi += 4;
      }
    }

    const old = chunk.mesh;
    if (old) {
      this.group.remove(old);
      old.geometry.dispose();
      chunk.mesh = null;
    }
    if (vi === 0) return;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    const mesh = new THREE.Mesh(geometry, this.material);
    chunk.mesh = mesh;
    this.group.add(mesh);
  }

  flushDirty(limit = 6) {
    if (!this.dirty.size) return;
    let n = 0;
    for (const key of this.dirty) {
      this.dirty.delete(key);
      const chunk = this.chunks.get(key);
      if (chunk) this.buildChunkMesh(chunk);
      if (++n >= limit) break;
    }
  }

  /* ------------------------------- sunstones ----------------------------- */

  update(dt, playerCenter, onCollect) {
    for (const s of this.sunstones) {
      if (s.collected) continue;
      s.phase += dt;
      s.group.position.y = s.baseY + Math.sin(s.phase * 1.6) * 0.16;
      s.core.rotation.y += dt * 1.4;
      s.core.rotation.x = Math.sin(s.phase * 0.8) * 0.16;
      s.halo.scale.setScalar(2.3 + Math.sin(s.phase * 2.6) * 0.22);
      const d = playerCenter.distanceToSquared(s.group.position);
      if (d < 3.4) {
        s.collected = true;
        s.group.visible = false;
        this.collected++;
        if (onCollect) onCollect(s);
      }
    }
  }

  remaining() {
    return this.sunstones.length - this.collected;
  }

  /* -------------------------------- crumble ------------------------------ */

  crumble() {
    this.waves++;
    let removed = 0;
    const debris = [];
    const touchedChunks = new Set();

    for (const island of this.islands) {
      const width = island.radius >= 12 ? 1.3 : 1.05;
      const inner = Math.max(island.minRim, island.rim - width);
      if (island.rim - inner < 0.25) continue;
      const lo = inner;
      const hi = island.rim;

      for (const [ck, chunk] of this.chunks) {
        for (const [k, id] of chunk.blocks) {
          const [x, y, z] = k.split(',').map(Number);
          const dx = x + 0.5 - island.x;
          const dz = z + 0.5 - island.z;
          const dist = Math.hypot(dx, dz);
          if (dist < lo || dist >= hi) continue;
          if (y < island.top - 12 || y > island.top + 9) continue;
          chunk.blocks.delete(k);
          removed++;
          touchedChunks.add(ck);
          if (debris.length < 140 && Math.random() < 0.35) {
            debris.push({
              x: x + 0.5,
              y: y + 0.5,
              z: z + 0.5,
              color: (BLOCKS[id] && BLOCKS[id].color) || '#c2d7e6',
            });
          }
        }
      }
      island.rim = inner;
    }

    for (const ck of touchedChunks) {
      this.dirty.add(ck);
      const chunk = this.chunks.get(ck);
      if (!chunk) continue;
      if (chunk.blocks.size === 0) {
        if (chunk.mesh) {
          this.group.remove(chunk.mesh);
          chunk.mesh.geometry.dispose();
          chunk.mesh = null;
        }
        continue;
      }
      this.dirty.add(chunkKey(chunk.cx + 1, chunk.cy, chunk.cz));
      this.dirty.add(chunkKey(chunk.cx - 1, chunk.cy, chunk.cz));
      this.dirty.add(chunkKey(chunk.cx, chunk.cy + 1, chunk.cz));
      this.dirty.add(chunkKey(chunk.cx, chunk.cy - 1, chunk.cz));
      this.dirty.add(chunkKey(chunk.cx, chunk.cy, chunk.cz + 1));
      this.dirty.add(chunkKey(chunk.cx, chunk.cy, chunk.cz - 1));
    }

    return { removed, debris, waves: this.waves };
  }

  islandForPoint(point) {
    let best = null;
    let bestD = Infinity;
    for (const island of this.islands) {
      const d = Math.hypot(point.x - island.x, point.z - island.z);
      if (d < island.radius + 6 && d < bestD) {
        best = island;
        bestD = d;
      }
    }
    return best;
  }

  dispose() {
    for (const chunk of this.chunks.values()) {
      if (chunk.mesh) {
        this.group.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        chunk.mesh = null;
      }
    }
    this.chunks.clear();
    this.group.parent?.remove(this.group);
    this.sunstoneGroup.parent?.remove(this.sunstoneGroup);
    if (this.shared) {
      this.shared.coreGeo.dispose();
      this.shared.coreMat.dispose();
      this.shared.beamGeo.dispose();
      this.shared.beamMat.dispose();
      this.shared.haloMat.dispose();
    }
    this.material.dispose();
    this.glowTexture.dispose();
  }
}

function makeGlowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,225,150,0.75)');
  g.addColorStop(0.6, 'rgba(255,180,70,0.18)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
