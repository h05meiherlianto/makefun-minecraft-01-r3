import * as THREE from '../vendor/three.module.js';

const MAX = 700;

export class Fx {
  constructor(scene) {
    this.particles = [];
    this.cursor = 0;
    const positions = new Float32Array(MAX * 3);
    const colors = new Float32Array(MAX * 3);
    for (let i = 0; i < MAX; i++) {
      positions[i * 3 + 1] = -9999;
      this.particles.push({ life: 0, maxLife: 1, pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 1 });
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.material = new THREE.PointsMaterial({
      size: 0.19,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  burst(origin, color, count = 16, spread = 1.2, up = 2.2) {
    const c = new THREE.Color(color);
    const posAttr = this.geometry.attributes.position;
    const colAttr = this.geometry.attributes.color;
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      p.life = 0.5 + Math.random() * 0.7;
      p.maxLife = p.life;
      p.pos.set(origin.x, origin.y, origin.z);
      p.vel.set(
        (Math.random() - 0.5) * spread * 2.2,
        Math.random() * up,
        (Math.random() - 0.5) * spread * 2.2
      );
      posAttr.setXYZ(idx, p.pos.x, p.pos.y, p.pos.z);
      const tint = 0.8 + Math.random() * 0.3;
      colAttr.setXYZ(idx, c.r * tint, c.g * tint, c.b * tint);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  update(dt) {
    const posAttr = this.geometry.attributes.position;
    let changed = false;
    for (let i = 0; i < MAX; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        posAttr.setY(i, -9999);
        changed = true;
        continue;
      }
      p.vel.y -= 13 * dt;
      p.vel.multiplyScalar(1 - Math.min(0.6, dt * 1.5));
      p.pos.addScaledVector(p.vel, dt);
      posAttr.setXYZ(i, p.pos.x, p.pos.y, p.pos.z);
      changed = true;
    }
    if (changed) posAttr.needsUpdate = true;
  }
}
