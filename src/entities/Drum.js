import * as THREE from 'three';

// 小鼓玩具：放下一面小鼓，点一下 → 欢快鼓点 + 附近恐龙随拍跳舞几秒（与喂养无关，纯玩耍）。
// 是「可点目标」（像恐龙/神秘蛋一样），点击走 pet 路径触发。几何/材质模块级共享。
const bodyGeo = new THREE.CylinderGeometry(0.4, 0.34, 0.5, 12); bodyGeo.userData.shared = true;
const topGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12); topGeo.userData.shared = true;
const bandGeo = new THREE.TorusGeometry(0.4, 0.04, 6, 14); bandGeo.userData.shared = true;
const bodyMat = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.6, flatShading: true });
const topMat = new THREE.MeshStandardMaterial({ color: '#fff3d6', roughness: 0.5, flatShading: true });
const bandMat = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.5, flatShading: true });

export function createDrum() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat); body.position.y = 0.25; g.add(body);
  const top = new THREE.Mesh(topGeo, topMat); top.position.y = 0.5; g.add(top);
  const band = new THREE.Mesh(bandGeo, bandMat); band.position.y = 0.32; band.rotation.x = Math.PI / 2; g.add(band);
  let life = 0, hitPulse = 0;
  const wrapper = {
    object3d: g, kind: 'drum', isDrum: true, alive: true, consumed: false,
    // 被点（pet 目标）：鼓点 + 彩粒 + 让附近恐龙跳舞 4s
    pet(ctx) {
      if (!wrapper.alive || wrapper.consumed) return;
      hitPulse = 1;
      ctx.audio?.playDrum?.();
      const p = g.position;
      ctx.particles?.burst({ x: p.x, y: p.y + 0.7, z: p.z }, {
        count: 10, colors: ['#ffd166', '#06d6a0', '#4cc9f0', '#ff5e8a'], speed: 1.6, gravity: -0.4, life: 0.9, size: 0.16,
      });
      ctx.danceTo = { x: p.x, z: p.z };
      ctx.danceUntil = Math.max(ctx.danceUntil || 0, ctx.time + 4); // 每敲一下续 4s 跳舞窗口
      ctx.bus?.emit('drum', {});
    },
    update(dt, ctx) {
      if (wrapper.consumed) return;
      life += dt;
      if (hitPulse > 0) { hitPulse = Math.max(0, hitPulse - dt * 4); g.scale.y = 1 + hitPulse * 0.16; top.position.y = 0.5 - hitPulse * 0.05; }
      if (life >= 40) wrapper._pop(ctx);
    },
    _pop(ctx) {
      if (!wrapper.alive || wrapper.consumed) return;
      wrapper.consumed = true;
      ctx.removeEntity(wrapper);
    },
    consume(removeEntity) {
      if (!wrapper.alive || wrapper.consumed) return false;
      wrapper.consumed = true; removeEntity(wrapper); return true;
    },
  };
  return wrapper;
}
