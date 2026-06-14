import * as THREE from 'three';

// 给恐龙打扮的小配饰：程序化、低多边形、糖果色。索引 0 = 不戴，其余循环切换。
// 几何/材质模块级共享（disposeObj 跳过共享几何）；作为恐龙 group 的子节点，随体型一起缩放。
export const ACCESSORY_COUNT = 5; // none / 派对帽 / 花环 / 蝴蝶结 / 小皇冠

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.55, ...extra });
const M = {
  red: mat('#ff5e8a'), yellow: mat('#ffd166'), blue: mat('#4cc9f0'),
  green: mat('#06d6a0'), pink: mat('#ff8fb1'), gold: mat('#ffcf4a', { metalness: 0.15, roughness: 0.35 }),
};
const coneG = new THREE.ConeGeometry(0.32, 0.58, 10); coneG.userData.shared = true;
const ballG = new THREE.IcosahedronGeometry(0.1, 0); ballG.userData.shared = true;
const petalG = new THREE.IcosahedronGeometry(0.1, 0); petalG.userData.shared = true;
const torusG = new THREE.TorusGeometry(0.3, 0.05, 6, 14); torusG.userData.shared = true;
const bandG = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 12, 1, true); bandG.userData.shared = true;
const spikeG = new THREE.ConeGeometry(0.07, 0.2, 6); spikeG.userData.shared = true;
const knotG = new THREE.IcosahedronGeometry(0.1, 0); knotG.userData.shared = true;

function mesh(geo, material, group, pos, scale = 1) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos[0], pos[1], pos[2]);
  if (scale !== 1) m.scale.setScalar(scale);
  group.add(m);
  return m;
}

// 🎉 派对尖帽：彩色圆锥 + 顶上小球
function partyHat() {
  const g = new THREE.Group();
  mesh(coneG, M.red, g, [0, 0.3, 0]);
  mesh(ballG, M.yellow, g, [0, 0.62, 0], 1.5);
  return g;
}
// 🌸 花环：一圈彩色小花瓣
function flowerCrown() {
  const g = new THREE.Group();
  mesh(torusG, M.green, g, [0, 0, 0]);
  const cols = [M.pink, M.yellow, M.blue, M.red, M.green];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mesh(petalG, cols[i % cols.length], g, [Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3], 1.2);
  }
  g.rotation.x = Math.PI / 2; // 平铺成头环
  return g;
}
// 🎀 蝴蝶结：左右两个锥 + 中间结
function bow() {
  const g = new THREE.Group();
  const l = mesh(coneG, M.pink, g, [-0.22, 0, 0], 0.6); l.rotation.z = Math.PI / 2;
  const r = mesh(coneG, M.pink, g, [0.22, 0, 0], 0.6); r.rotation.z = -Math.PI / 2;
  mesh(knotG, M.red, g, [0, 0, 0], 1.4);
  return g;
}
// 👑 小皇冠：金色环带 + 一圈尖
function tiara() {
  const g = new THREE.Group();
  mesh(bandG, M.gold, g, [0, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    mesh(spikeG, M.gold, g, [Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3]);
  }
  return g;
}

const BUILDERS = [null, partyHat, flowerCrown, bow, tiara];

// 返回某索引的配饰 group（0/越界 → null，表示不戴）
export function buildAccessory(idx) {
  const f = BUILDERS[idx];
  return f ? f() : null;
}
