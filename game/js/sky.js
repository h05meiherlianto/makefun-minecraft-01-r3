import * as THREE from '../vendor/three.module.js';
import { mulberry32 } from './rng.js';

export function createSky(scene, seed) {
  const rng = mulberry32((seed + 991) >>> 0);
  const sunDir = new THREE.Vector3(0.42, 0.72, 0.34).normalize();

  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x3f7cba) },
      horizonColor: { value: new THREE.Color(0xd6e8f5) },
      lowColor: { value: new THREE.Color(0xf6e3c8) },
      sunColor: { value: new THREE.Color(0xfff1c8) },
      sunDir: { value: sunDir.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 lowColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      varying vec3 vWorld;
      void main() {
        vec3 dir = normalize(vWorld);
        float h = dir.y;
        vec3 col = mix(horizonColor, topColor, smoothstep(0.02, 0.72, h));
        col = mix(lowColor, col, smoothstep(-0.32, 0.02, h));
        float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
        col += sunColor * pow(sunAmt, 260.0) * 1.4;
        col += sunColor * pow(sunAmt, 8.0) * 0.12;
        col = mix(col, vec3(1.0, 0.89, 0.7), pow(sunAmt, 3.0) * (1.0 - smoothstep(0.0, 0.4, h)) * 0.22);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x596a7c, 1.35);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d4, 2.15);
  sun.position.copy(sunDir).multiplyScalar(90);
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x9fc7ff, 0.5);
  fill.position.set(-60, 25, -50);
  scene.add(fill);

  // soft, hand-drawn cloud puff sprite
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 256;
  cloudCanvas.height = 128;
  const ctx = cloudCanvas.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const x = 38 + rng() * 180;
    const y = 48 + rng() * 40;
    const r = 18 + rng() * 34;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.5)');
    grad.addColorStop(0.6, 'rgba(240,249,255,0.24)');
    grad.addColorStop(1, 'rgba(230,245,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;

  const layers = [0.5, 0.36, 0.24].map(
    (opacity) =>
      new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        opacity,
        depthWrite: false,
        fog: false,
      })
  );

  const clouds = [];
  for (let i = 0; i < 34; i++) {
    const mat = layers[i % layers.length];
    const sprite = new THREE.Sprite(mat);
    const angle = rng() * Math.PI * 2;
    const radius = 55 + rng() * 190;
    const s = 18 + rng() * 46;
    sprite.scale.set(s * 2.1, s, 1);
    sprite.position.set(Math.cos(angle) * radius, -18 + rng() * 62, Math.sin(angle) * radius);
    sprite.userData.speed = 0.6 + rng() * 1.4;
    scene.add(sprite);
    clouds.push(sprite);
  }

  // sun halo sprite
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256;
  haloCanvas.height = 256;
  const hctx = haloCanvas.getContext('2d');
  const hg = hctx.createRadialGradient(128, 128, 2, 128, 128, 128);
  hg.addColorStop(0, 'rgba(255,250,225,0.95)');
  hg.addColorStop(0.18, 'rgba(255,233,170,0.5)');
  hg.addColorStop(0.55, 'rgba(255,206,130,0.12)');
  hg.addColorStop(1, 'rgba(255,190,110,0)');
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 256, 256);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(haloCanvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.8,
    })
  );
  halo.scale.setScalar(260);
  halo.position.copy(sunDir).multiplyScalar(440);
  scene.add(halo);

  return {
    sunDir,
    update(dt) {
      for (const cloud of clouds) {
        cloud.position.x += cloud.userData.speed * dt;
        if (cloud.position.x > 240) cloud.position.x = -240;
      }
    },
  };
}
