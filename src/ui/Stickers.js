// 贴纸册（成就）：全屏模态 + 顶部红点/吐司，仿恐龙图鉴。完全无文字——每个贴纸就是一个大 emoji，
// 没拿到 = 灰度剪影，拿到 = 满色 + 微光。挂在既有 Bus 事件上颁发，进度存 profile.stickers（跨世界持久）。
import { profile } from '../systems/Profile.js';
import { showToast } from './Toast.js';
import { t } from '../i18n.js';

// 每个贴纸：监听某个 bus 事件，满足 need 次（可带 when 过滤）即点亮。
// 计数存 profile.stickers.meta[id]，与 Unlocks/Quests 的计数互不干扰。
const STICKERS = [
  { id: 'hatch', emoji: '🐣', ev: 'hatch', need: 1 },
  { id: 'pet', emoji: '💗', ev: 'pet', need: 1 },
  { id: 'befriend', emoji: '💞', ev: 'befriend', need: 1 },
  { id: 'play', emoji: '🤍', ev: 'play', need: 1 },
  { id: 'raise', emoji: '⭐', ev: 'raised', need: 1 },
  { id: 'shiny', emoji: '✨', ev: 'hatch', need: 1, when: (p) => !!p.variant },
  { id: 'mystery', emoji: '🥚', ev: 'hatch', need: 1, when: (p) => !!p.mystery },
  { id: 'tree', emoji: '🌳', ev: 'place', need: 12, when: (p) => p.kind === 'tree' },
  { id: 'flower', emoji: '🌼', ev: 'place', need: 12, when: (p) => p.kind === 'flower' },
  { id: 'ball', emoji: '⚽', ev: 'place', need: 1, when: (p) => p.kind === 'playball' },
  { id: 'drum', emoji: '🥁', ev: 'drum', need: 3 },
  { id: 'dressup', emoji: '🎀', ev: 'dressup', need: 1 },
  { id: 'dance', emoji: '🎉', ev: 'action', need: 1, when: (p) => p.id === 'danceParty' },
  { id: 'parade', emoji: '🚂', ev: 'parade', need: 1 },
  { id: 'rainbow', emoji: '🌈', ev: 'action', need: 1, when: (p) => p.id === 'rainbow' },
  { id: 'whistle', emoji: '🎶', ev: 'whistle', need: 1 },
  { id: 'mountain', emoji: '⛰️', ev: 'sculpt', need: 5, when: (p) => p.dir > 0 },
  { id: 'feast', emoji: '🍖', ev: 'feed', need: 8 },
];

function el(tag, className, parent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (parent) parent.appendChild(node);
  return node;
}

export class Stickers {
  constructor({ bus, audio, toolbar }) {
    this.audio = audio;
    this.toolbar = toolbar;
    this.root = document.getElementById('stickers-modal');
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
    for (const ev of new Set(STICKERS.map((s) => s.ev))) {
      bus.on(ev, (payload) => this._onEvent(ev, payload || {}));
    }
  }

  _onEvent(ev, payload) {
    const st = profile.get('stickers', {});
    const earned = st.earned || (st.earned = {});
    const meta = st.meta || (st.meta = {});
    let changed = false;
    let awarded = null;
    for (const s of STICKERS) {
      if (s.ev !== ev || earned[s.id]) continue;
      if (s.when && !s.when(payload)) continue;
      meta[s.id] = (meta[s.id] || 0) + 1;
      changed = true;
      if (meta[s.id] >= s.need) { earned[s.id] = true; awarded = s; }
    }
    if (changed) profile.set('stickers', st);
    if (awarded) {
      this.toolbar.setBadge('stickers', true);
      showToast([
        { text: awarded.emoji, cls: 'stamp' },
        { text: '🏆', cls: 'stamp' },
        { text: '✨', cls: 'spark' },
      ]);
      this.audio.playUnlock();
    }
  }

  toggle() {
    this.root.classList.contains('hidden') ? this.open() : this.close();
  }

  open() {
    this.toolbar.setBadge('stickers', false);
    this._build();
    this.root.classList.remove('hidden');
  }

  close() {
    this.root.classList.add('hidden');
  }

  _build() {
    this.root.innerHTML = '';
    const panel = el('div', 'pedia-panel', this.root);
    const head = el('div', 'pedia-head', panel);
    el('span', 'pedia-title', head).textContent = `🏆 ${t('stickers.title')}`;
    const closeBtn = el('button', 'pedia-close', head);
    closeBtn.textContent = '✖';
    closeBtn.title = t('pedia.close');
    closeBtn.addEventListener('click', () => { this.audio.click(); this.close(); });

    const st = profile.get('stickers', {});
    const earned = st.earned || {};
    const got = STICKERS.filter((s) => earned[s.id]).length;
    const meter = el('div', 'pedia-meter', panel);
    const barWrap = el('div', 'pedia-progress', meter);
    el('i', '', barWrap).style.width = `${Math.round((got / STICKERS.length) * 100)}%`;
    el('b', 'sticker-count', meter).textContent = `${got}/${STICKERS.length}`;

    const grid = el('div', 'pedia-grid sticker-grid', panel);
    for (const s of STICKERS) {
      const has = !!earned[s.id];
      const card = el('div', 'pedia-card sticker-card' + (has ? '' : ' locked'), grid);
      el('span', 'sticker-emoji' + (has ? '' : ' off'), card).textContent = s.emoji;
    }
  }
}
