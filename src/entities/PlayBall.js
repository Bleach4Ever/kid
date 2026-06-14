import * as THREE from 'three';
import { SEA_LEVEL } from '../constants.js';

// 皮球玩具：放下一颗彩色弹力球，恐龙跑来用头顶一下 → 球被顶飞、顺坡滚、落地回弹（纯玩耍、不进食）。
// 多只恐龙可同时追同一个球。几何/材质模块级共享（culling 不 dispose）。
const BASE_R = 0.5;
const ballGeo = new THREE.IcosahedronGeometry(BASE_R, 1);
ballGeo.userData.shared = true;
const ballMat = new THREE.MeshStandardMaterial({ color: '#ff5e8a', roughness: 0.4, metalness: 0, flatShading: true });
const patchGeo = new THREE.IcosahedronGeometry(BASE_R * 0.42, 0);
patchGeo.userData.shared = true;
// 几块亮色斑块（随滚动一起转，让旋转看得见）；材质模块级共享，避免逐实例泄漏
const PATCH = [
  ['#ffd166', [0.6, 0.4, 0.3]], ['#06d6a0', [-0.5, 0.6, -0.2]],
  ['#4cc9f0', [0.2, -0.5, 0.6]], ['#ffffff', [-0.5, -0.3, 0.4]],
];
const patchMats = PATCH.map(([c]) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, flatShading: true }));

export const PLAYBALL_R = BASE_R;

export function createPlayBall(kick) {
  const group = new THREE.Group();
  const ball = new THREE.Mesh(ballGeo, ballMat);
  group.add(ball);
  PATCH.forEach(([, [x, y, z]], i) => {
    const m = new THREE.Mesh(patchGeo, patchMats[i]);
    m.position.set(x * BASE_R, y * BASE_R, z * BASE_R);
    ball.add(m); // 挂在 ball 上 → 随滚动旋转
  });
  let vx = 0, vz = 0, vy = 0, life = 0, bounceCool = 0;
  const MAX_LIFE = 60; // 比零食球活得久得多，孩子能反复玩
  const rollAxis = new THREE.Vector3();

  const wrapper = {
    object3d: group, kind: 'playball', isPlayBall: true, alive: true, consumed: false,
    // 恐龙顶球：朝远离恐龙的方向给冲量 + 往上弹一下（限速避免一帧多只猛顶）
    bounce(dirx, dirz, power, ctx) {
      if (!wrapper.alive || wrapper.consumed || bounceCool > 0) return false;
      bounceCool = 0.18;
      vx += dirx * power; vz += dirz * power; vy = Math.max(vy, 2.4);
      const p = group.position;
      ctx?.particles?.burst({ x: p.x, y: p.y, z: p.z }, {
        count: 6, colors: ['#ffd166', '#ff5e8a', '#4cc9f0', '#ffffff'], speed: 1.8, gravity: 6, life: 0.4, size: 0.13,
      });
      ctx?.audio?.playBoing?.();
      return true;
    },
    update(dt, ctx) {
      if (wrapper.consumed) return;
      life += dt;
      if (bounceCool > 0) bounceCool -= dt;
      const p = group.position, terr = ctx.terrain;
      // 顺坡滚：采样地形梯度，往下坡方向加速
      const eps = 0.6;
      const hX = terr.getHeightAt(p.x + eps, p.z) - terr.getHeightAt(p.x - eps, p.z);
      const hZ = terr.getHeightAt(p.x, p.z + eps) - terr.getHeightAt(p.x, p.z - eps);
      vx += (-hX / (2 * eps)) * 9 * dt; vz += (-hZ / (2 * eps)) * 9 * dt;
      const fr = Math.max(0, 1 - 1.1 * dt); vx *= fr; vz *= fr; // 摩擦比零食球小 → 滚得久
      const sp = Math.hypot(vx, vz); if (sp > 7) { vx = vx / sp * 7; vz = vz / sp * 7; }
      let nx = p.x + vx * dt, nz = p.z + vz * dt;
      if (terr.getHeightAt(nx, nz) < SEA_LEVEL + 0.05) { vx = -vx * 0.5; vz = -vz * 0.5; nx = p.x; nz = p.z; } // 撞岸反弹，不滚进海
      const moved = Math.hypot(nx - p.x, nz - p.z);
      p.x = nx; p.z = nz;
      // 垂直弹跳
      const groundY = Math.max(SEA_LEVEL, terr.getHeightAt(p.x, p.z)) + BASE_R;
      vy -= 14 * dt; p.y += vy * dt;
      if (p.y <= groundY) { p.y = groundY; vy = vy < -0.5 ? -vy * 0.5 : 0; } // 落地回弹，衰减后停住
      if (moved > 1e-4) { rollAxis.set(vz, 0, -vx).normalize(); group.rotateOnWorldAxis(rollAxis, moved / BASE_R); }
      if (life >= MAX_LIFE) wrapper._pop(ctx);
    },
    // 超时：撒一圈彩屑就消失
    _pop(ctx) {
      if (!wrapper.alive || wrapper.consumed) return;
      wrapper.consumed = true;
      const p = group.position;
      ctx.particles?.burst({ x: p.x, y: p.y + 0.2, z: p.z }, {
        count: 14, colors: ['#ffd166', '#ff5e8a', '#4cc9f0', '#06d6a0', '#ffffff'], speed: 2, gravity: 5, life: 0.6, size: 0.15,
      });
      ctx.audio?.playSparkle?.();
      ctx.removeEntity(wrapper);
    },
    consume(removeEntity) {
      if (!wrapper.alive || wrapper.consumed) return false;
      wrapper.consumed = true; removeEntity(wrapper); return true;
    },
  };
  if (kick) { vx = kick.x; vz = kick.z; }
  return wrapper;
}
