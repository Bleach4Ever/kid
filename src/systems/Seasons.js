// 四季：春花 → 夏绿 → 秋叶 → 冬雪，缓慢自动轮转（每季 90s，一整轮 ~6 分钟）。
// 只做三件便宜事：① 地形叠季节染色（Terrain.setSeasonTint，仅切季时重着色）；
// ② 共享植被材质轻移 .color（整片树/花随季换装，零几何重建）；③ 复用粒子池洒季节落物（花瓣/落叶/雪）。
// 季节是临时氛围，不入存档；重载从夏天（中性）开始。
import { WORLD_SIZE, SEA_LEVEL } from '../constants.js';
import { treeMat, flowerMat } from '../entities/Tree.js';

// tint=地形叠色 / foliage=植被乘色 / drop=落物配色（null=该季无落物）
const SEASONS = [
  { id: 'spring', tint: '#ffdcef', amt: 0.14, foliage: '#eaffe0', drop: ['#ffd1e8', '#ffe0f0', '#ffffff'] },
  { id: 'summer', tint: null, amt: 0, foliage: '#ffffff', drop: null },
  { id: 'autumn', tint: '#f6cf94', amt: 0.2, foliage: '#ffc890', drop: ['#ff9f5e', '#ffd166', '#e8743b'] },
  { id: 'winter', tint: '#e6f0fb', amt: 0.42, foliage: '#cfe0f0', drop: ['#ffffff', '#eaf4ff', '#d6ecff'] },
];

export class Seasons {
  constructor({ terrain, particles, bus }) {
    this.terrain = terrain;
    this.particles = particles;
    this.bus = bus;
    this.idx = 1;      // 从夏天（中性）开始，世界初见就是常态绿
    this.timer = 0;
    this.period = 90;  // 每季持续秒数
    this.dropTimer = 0;
    this.apply();
  }

  get current() { return SEASONS[this.idx]; }

  apply() {
    const s = SEASONS[this.idx];
    this.terrain.setSeasonTint(s.tint, s.amt);
    treeMat.color.set(s.foliage);
    flowerMat.color.set(s.foliage);
    this.bus?.emit('season', { id: s.id });
  }

  // 直接跳到某季（调试/测试）
  set(idx) {
    this.idx = ((idx % 4) + 4) % 4;
    this.timer = 0;
    this.apply();
  }

  reset() { this.set(1); }

  update(dt) {
    this.timer += dt;
    if (this.timer >= this.period) {
      this.timer -= this.period;
      this.idx = (this.idx + 1) % 4;
      this.apply();
    }
    const drop = SEASONS[this.idx].drop;
    if (!drop) return;
    // 季节落物：复用共享粒子池，在陆地上空缓缓飘落（与萤火虫同套手法）
    this.dropTimer -= dt;
    if (this.dropTimer <= 0) {
      this.dropTimer = 0.3;
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * WORLD_SIZE * 0.42;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const gy = this.terrain.getHeightAt(x, z);
        if (gy < SEA_LEVEL + 0.1) continue; // 只在陆地上空飘
        this.particles.burst({ x, y: gy + 6 + Math.random() * 6, z }, {
          count: 1, colors: drop, speed: 0.3, gravity: 0.5, life: 4.5, size: 0.16,
        });
      }
    }
  }
}
