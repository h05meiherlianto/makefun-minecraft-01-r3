import * as THREE from '../vendor/three.module.js';

const GRAVITY = 30;
const WALK_SPEED = 5.0;
const SPRINT_SPEED = 8.3;
const JUMP_SPEED = 9.1;

export class Player {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3(0, 20, 0);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.08;
    this.onGround = false;
    this.height = 1.8;
    this.radius = 0.32;
    this.eyeHeight = 1.62;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.safe = new THREE.Vector3(0, 20, 0);
    this.safeClock = 0;
    this._center = new THREE.Vector3();
    this._eye = new THREE.Vector3();
    this._dir = new THREE.Vector3();
  }

  spawnAt(point, yaw = 0) {
    this.pos.copy(point);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = -0.06;
    this.onGround = false;
    this.safe.copy(point);
    this.updateCamera();
  }

  center(out = this._center) {
    return out.set(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z);
  }

  eyePosition(out = this._eye) {
    return out.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
  }

  lookDir(out = this._dir) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  collidesAt(pos) {
    const minX = Math.floor(pos.x - this.radius + 0.0001);
    const maxX = Math.floor(pos.x + this.radius - 0.0001);
    const minY = Math.floor(pos.y + 0.0001);
    const maxY = Math.floor(pos.y + this.height - 0.0001);
    const minZ = Math.floor(pos.z - this.radius + 0.0001);
    const maxZ = Math.floor(pos.z + this.radius - 0.0001);
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.world.getBlock(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  intersectsBlock(bx, by, bz) {
    const minX = bx;
    const maxX = bx + 1;
    const minY = by;
    const maxY = by + 1;
    const minZ = bz;
    const maxZ = bz + 1;
    return (
      this.pos.x + this.radius > minX + 0.001 &&
      this.pos.x - this.radius < maxX - 0.001 &&
      this.pos.y + this.height > minY + 0.001 &&
      this.pos.y < maxY - 0.001 &&
      this.pos.z + this.radius > minZ + 0.001 &&
      this.pos.z - this.radius < maxZ - 0.001
    );
  }

  moveAxis(axis, amount) {
    if (amount === 0) return false;
    const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.04));
    const inc = amount / steps;
    for (let i = 0; i < steps; i++) {
      this.pos[axis] += inc;
      if (this.collidesAt(this.pos)) {
        this.pos[axis] -= inc;
        if (axis === 'y') {
          if (inc < 0) this.onGround = true;
          this.vel.y = 0;
        } else {
          this.vel[axis] = 0;
        }
        return true;
      }
    }
    return false;
  }

  update(dt, input) {
    const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const local = new THREE.Vector3(strafe, 0, -forward);
    if (local.lengthSq() > 0) {
      local.normalize();
      local.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    }

    const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
    const accel = this.onGround ? 16 : 4.2;
    const t = 1 - Math.exp(-accel * dt);
    this.vel.x += (local.x * speed - this.vel.x) * t;
    this.vel.z += (local.z * speed - this.vel.z) * t;

    this.wasGround = this.onGround;
    this.onGround = false;

    if (input.jump && this.wasGround) {
      this.vel.y = JUMP_SPEED;
      this.onGround = false;
    }

    this.vel.y = Math.max(-42, this.vel.y - GRAVITY * dt);

    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('z', this.vel.z * dt);
    this.moveAxis('y', this.vel.y * dt);

    // stick to the floor when walking down small slopes
    if (!this.onGround && this.vel.y <= 0 && this.collidesAt(new THREE.Vector3(this.pos.x, this.pos.y - 0.03, this.pos.z))) {
      this.onGround = true;
      this.vel.y = 0;
    }

    const planar = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && planar > 0.5) {
      this.bobPhase += dt * (5.5 + planar * 0.55);
      this.bobAmount += (Math.min(1, planar / SPRINT_SPEED) - this.bobAmount) * Math.min(1, dt * 6);
    } else {
      this.bobAmount += (0 - this.bobAmount) * Math.min(1, dt * 6);
    }

    this.safeClock += dt;
    if (this.onGround && this.safeClock > 0.4) {
      this.safe.copy(this.pos);
      this.safeClock = 0;
    }

    const fell = this.pos.y < -26;
    this.updateCamera();
    return { fell, moving: planar > 0.5, onGround: this.onGround };
  }

  updateCamera() {
    const bob = Math.sin(this.bobPhase * 2) * 0.035 * this.bobAmount;
    const sway = Math.cos(this.bobPhase) * 0.02 * this.bobAmount;
    this.camera.position.set(this.pos.x + sway, this.pos.y + this.eyeHeight + bob, this.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  /** Amanatides & Woo voxel traversal. Returns the first solid block face hit. */
  raycast(maxDist = 6.2) {
    const origin = this.eyePosition(new THREE.Vector3());
    const dir = this.lookDir(new THREE.Vector3());

    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;

    const tDeltaX = dir.x !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = dir.y !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = dir.z !== 0 ? Math.abs(1 / dir.z) : Infinity;

    let tMaxX = dir.x !== 0 ? (dir.x > 0 ? x + 1 - origin.x : origin.x - x) / Math.abs(dir.x) : Infinity;
    let tMaxY = dir.y !== 0 ? (dir.y > 0 ? y + 1 - origin.y : origin.y - y) / Math.abs(dir.y) : Infinity;
    let tMaxZ = dir.z !== 0 ? (dir.z > 0 ? z + 1 - origin.z : origin.z - z) / Math.abs(dir.z) : Infinity;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let t = 0;

    while (t <= maxDist) {
      if (this.world.getBlock(x, y, z)) {
        return { x, y, z, nx, ny, nz, distance: t };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
    return null;
  }
}
