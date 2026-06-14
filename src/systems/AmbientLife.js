import * as THREE from 'three';
import { WORLD_SIZE, SEA_LEVEL } from '../constants.js';

// 白天的空中氛围：花丛上翩翩的蝴蝶、水面穿梭的巨蜻蜓、偶尔高空掠过的一小群鸟。
// 纯装饰：不进 entities / 不入存档 / 不可点击；几何材质模块级共享，节点挂在自己的 group 上。
// 仅白天活动；天黑则渐渐收起（夜里有萤火虫接班）。

const BOUND = WORLD_SIZE * 0.44;
const TAU = Math.PI * 2;

// ---- 共享几何 / 材质 ----
const bflyBodyGeo = new THREE.BoxGeometry(0.05, 0.05, 0.22); bflyBodyGeo.userData.shared = true;
const bflyBodyMat = new THREE.MeshStandardMaterial({ color: '#3a2f44', flatShading: true });
const wingGeo = new THREE.CircleGeometry(0.16, 5); wingGeo.userData.shared = true;
const WING_MATS = ['#ff8fb1', '#ffd166', '#7ad7ff', '#b58cff', '#ff9f5e', '#ffffff']
  .map((c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, side: THREE.DoubleSide, roughness: 0.6 }));

const dflyBodyGeo = new THREE.CylinderGeometry(0.022, 0.012, 0.5, 5); dflyBodyGeo.userData.shared = true;
const dflyBodyMat = new THREE.MeshStandardMaterial({ color: '#2fae9e', flatShading: true, roughness: 0.4 });
const dflyWingGeo = new THREE.CircleGeometry(0.13, 4); dflyWingGeo.userData.shared = true;
const dflyWingMat = new THREE.MeshStandardMaterial({ color: '#cdeeff', transparent: true, opacity: 0.55, side: THREE.DoubleSide });

const birdGeo = (() => { // 简单海鸥剪影：两段折翼组成的「M」
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.quadraticCurveTo(-0.25, 0.18, 0, 0.02);
  s.quadraticCurveTo(0.25, 0.18, 0.5, 0); s.quadraticCurveTo(0.25, 0.06, 0, -0.04);
  s.quadraticCurveTo(-0.25, 0.06, -0.5, 0);
  const g = new THREE.ShapeGeometry(s); g.userData.shared = true; return g;
})();
const birdMat = new THREE.MeshStandardMaterial({ color: '#5a5060', side: THREE.DoubleSide, flatShading: true });

function rnd(a, b) { return a + Math.random() * (b - a); }

export class AmbientLife {
  constructor({ scene, terrain, quality }) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.butterflies = [];
    this.dragonflies = [];
    this.flock = null;
    this.flockTimer = rnd(20, 50);
    this.scanTimer = 0;
    this.flowers = []; // 缓存的花位置，蝴蝶绕着花丛飞（update 里每 ~1.2s 刷新）
    const low = quality?.tierName === 'low';
    this.maxBfly = low ? 4 : 8;
    this.maxDfly = low ? 2 : 5;
  }

  setPreset() { this._clearAll(); } // 切世界：清空，随新地形重新滋生

  _clearAll() {
    for (const a of [...this.butterflies, ...this.dragonflies]) this.group.remove(a.g);
    this.butterflies.length = 0; this.dragonflies.length = 0;
    if (this.flock) { this.group.remove(this.flock.g); this.flock = null; }
  }

  _landSpot() {
    for (let i = 0; i < 8; i++) {
      const x = rnd(-BOUND, BOUND), z = rnd(-BOUND, BOUND);
      if (this.terrain.getHeightAt(x, z) > SEA_LEVEL + 0.2) return { x, z };
    }
    return null;
  }
  _waterSpot() {
    for (let i = 0; i < 8; i++) {
      const x = rnd(-BOUND, BOUND), z = rnd(-BOUND, BOUND);
      if (this.terrain.getHeightAt(x, z) < SEA_LEVEL - 0.3) return { x, z };
    }
    return null;
  }
  // 蝴蝶目标：优先随机挑一朵花、在它周围小范围打转；没有花就退回随机陆地
  _flowerTarget() {
    if (this.flowers.length) {
      const f = this.flowers[(Math.random() * this.flowers.length) | 0];
      const x = Math.max(-BOUND, Math.min(BOUND, f.x + rnd(-0.9, 0.9)));
      const z = Math.max(-BOUND, Math.min(BOUND, f.z + rnd(-0.9, 0.9)));
      return { x, z };
    }
    return this._landSpot();
  }

  _spawnButterfly() {
    const spot = this._flowerTarget(); if (!spot) return;
    const g = new THREE.Group();
    const wm = WING_MATS[(Math.random() * WING_MATS.length) | 0];
    const body = new THREE.Mesh(bflyBodyGeo, bflyBodyMat); g.add(body);
    const wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      const wing = new THREE.Mesh(wingGeo, wm);
      wing.position.x = side * 0.14; wing.rotation.x = -Math.PI / 2; // 摊平成水平翅
      pivot.add(wing); g.add(pivot); wings.push({ pivot, side });
    }
    const gy = this.terrain.getHeightAt(spot.x, spot.z);
    g.position.set(spot.x, gy + rnd(0.4, 1.0), spot.z);
    const s = rnd(0.7, 1.1); g.scale.setScalar(s);
    this.group.add(g);
    this.butterflies.push({ g, wings, phase: Math.random() * TAU, t: rnd(20, 40), tx: spot.x, tz: spot.z, retarget: 0 });
  }

  _spawnDragonfly() {
    const spot = this._waterSpot(); if (!spot) return;
    const g = new THREE.Group();
    const body = new THREE.Mesh(dflyBodyGeo, dflyBodyMat); body.rotation.x = Math.PI / 2; g.add(body); // 沿 z 的细长身
    for (const side of [-1, 1]) for (const z of [0.08, -0.06]) {
      const wing = new THREE.Mesh(dflyWingGeo, dflyWingMat);
      wing.position.set(side * 0.13, 0.02, z); wing.rotation.y = side * 0.3;
      g.add(wing);
    }
    g.position.set(spot.x, SEA_LEVEL + rnd(0.4, 1.0), spot.z);
    g.scale.setScalar(rnd(0.8, 1.1));
    this.group.add(g);
    this.dragonflies.push({ g, t: rnd(16, 30), vx: 0, vz: 0, hop: 0, phase: Math.random() * TAU });
  }

  _launchFlock() {
    const g = new THREE.Group();
    const n = 5 + ((Math.random() * 3) | 0);
    const birds = [];
    for (let i = 0; i < n; i++) {
      const bird = new THREE.Mesh(birdGeo, birdMat);
      const row = i === 0 ? 0 : Math.ceil(i / 2); // V 字队形
      const sx = i === 0 ? 0 : (i % 2 ? 1 : -1) * row;
      bird.position.set(sx * 1.2, -row * 0.5, -row * 1.1);
      bird.rotation.x = -Math.PI / 2; // 翅面朝下，俯视可见
      g.add(bird); birds.push(bird);
    }
    const dir = Math.random() < 0.5 ? 1 : -1;
    g.position.set(-dir * BOUND * 1.3, rnd(16, 24), rnd(-BOUND * 0.5, BOUND * 0.5));
    g.rotation.y = dir > 0 ? 0 : Math.PI;
    this.group.add(g);
    this.flock = { g, birds, dir, phase: 0 };
  }

  update(dt, ctx) {
    const day = ctx.skyPhase === 'day';

    // 每 ~1.2s 刷新一次花的位置缓存，并按需滋生蝴蝶/蜻蜓
    this.scanTimer -= dt;
    if (this.scanTimer <= 0) {
      this.scanTimer = 1.2;
      this.flowers = ctx.entities.filter((e) => e.kind === 'flower' && e.alive && !e.consumed)
        .map((e) => ({ x: e.object3d.position.x, z: e.object3d.position.z }));
      if (day && this.butterflies.length < this.maxBfly) this._spawnButterfly();
      if (day && this.dragonflies.length < this.maxDfly) this._spawnDragonfly();
    }
    for (let i = this.butterflies.length - 1; i >= 0; i--) {
      const b = this.butterflies[i];
      b.t -= dt; b.phase += dt * 10;
      const flap = 0.3 + Math.abs(Math.sin(b.phase)) * 1.0; // 上下扇翅
      b.wings[0].pivot.rotation.z = -flap; b.wings[1].pivot.rotation.z = flap;
      b.retarget -= dt;
      if (b.retarget <= 0) { b.retarget = rnd(1.0, 2.4); const s = this._flowerTarget(); if (s) { b.tx = s.x; b.tz = s.z; } }
      const p = b.g.position;
      const dx = b.tx - p.x, dz = b.tz - p.z, d = Math.hypot(dx, dz) || 1;
      p.x += (dx / d) * 1.3 * dt; p.z += (dz / d) * 1.3 * dt;
      const gy = this.terrain.getHeightAt(p.x, p.z);
      p.y += ((gy + 0.55 + Math.sin(b.phase * 0.3) * 0.3) - p.y) * Math.min(1, dt * 2); // 贴着花丛高度打转
      b.g.rotation.y = Math.atan2(dx, dz);
      if (b.t <= 0 || !day) { this.group.remove(b.g); this.butterflies.splice(i, 1); }
    }

    // 蜻蜓：白天在水面上空快速点蹦式穿梭
    for (let i = this.dragonflies.length - 1; i >= 0; i--) {
      const d = this.dragonflies[i];
      d.t -= dt; d.hop -= dt;
      if (d.hop <= 0) { d.hop = rnd(0.5, 1.4); const a = Math.random() * TAU, sp = rnd(1.5, 3.5); d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp; }
      const p = d.g.position;
      p.x = Math.max(-BOUND, Math.min(BOUND, p.x + d.vx * dt));
      p.z = Math.max(-BOUND, Math.min(BOUND, p.z + d.vz * dt));
      p.y = SEA_LEVEL + 0.5 + Math.sin((d.phase += dt * 4)) * 0.15;
      if (Math.hypot(d.vx, d.vz) > 0.01) d.g.rotation.y = Math.atan2(d.vx, d.vz);
      if (d.t <= 0 || !day) { this.group.remove(d.g); this.dragonflies.splice(i, 1); }
    }

    // 鸟群：白天偶尔一小群 V 字高空掠过
    if (day) {
      this.flockTimer -= dt;
      if (this.flockTimer <= 0 && !this.flock) { this.flockTimer = rnd(45, 90); this._launchFlock(); }
    }
    if (this.flock) {
      const f = this.flock; f.phase += dt * 6;
      f.g.position.x += f.dir * 7 * dt;
      const flap = Math.sin(f.phase) * 0.5;
      for (const bird of f.birds) bird.rotation.x = -Math.PI / 2 + flap;
      if (Math.abs(f.g.position.x) > BOUND * 1.35) { this.group.remove(f.g); this.flock = null; }
    }
  }
}
