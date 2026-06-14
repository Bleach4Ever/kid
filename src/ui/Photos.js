// 拍照相册：📸 打开相册模态，里面有个大「📷 拍一张」按钮，咔嚓一下把当前 3D 画面存成拍立得攒进相册。
// 截图只取 WebGL 画布（自动不含 UI），缩到 360px 宽存为小 JPEG；单独 localStorage 键（不污染存档），上限 8 张。
import { t } from '../i18n.js';

const KEY = 'dino-world:photos';
const MAX = 8;

function el(tag, className, parent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (parent) parent.appendChild(node);
  return node;
}

export class Photos {
  constructor({ audio, snapshot }) {
    this.audio = audio;
    this.snapshot = snapshot; // () => dataURL（main.js 提供：render 后缩图截图）
    this.root = document.getElementById('photos-modal');
    this.flash = document.getElementById('photo-flash');
    this.shots = this._load();
    this.root.addEventListener('click', (e) => { if (e.target === this.root) this.close(); });
  }

  _load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  _save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.shots)); } catch { /* 配额满：本次不持久化，相册仍在会话内可用 */ }
  }

  toggle() { this.root.classList.contains('hidden') ? this.open() : this.close(); }
  open() { this._build(); this.root.classList.remove('hidden'); }
  close() { this.root.classList.add('hidden'); }

  // 拍一张：截图（不含 UI）→ 入册 → 白闪 + 快门声 → 刷新相册
  take() {
    let url = '';
    try { url = this.snapshot?.() || ''; } catch { url = ''; }
    if (url) {
      this.shots.unshift(url);
      if (this.shots.length > MAX) this.shots.length = MAX;
      this._save();
    }
    if (this.flash) { this.flash.classList.remove('go'); void this.flash.offsetWidth; this.flash.classList.add('go'); }
    this.audio?.playShutter?.();
    if (!this.root.classList.contains('hidden')) this._build(); // 相册开着就立刻刷新出新照片
    return !!url;
  }

  _build() {
    this.root.innerHTML = '';
    const panel = el('div', 'pedia-panel', this.root);
    const head = el('div', 'pedia-head', panel);
    el('span', 'pedia-title', head).textContent = `📸 ${t('photos.title')}`;
    const close = el('button', 'pedia-close', head);
    close.textContent = '✖';
    close.title = t('pedia.close');
    close.addEventListener('click', () => { this.audio.click(); this.close(); });

    const shoot = el('button', 'photo-shoot', panel);
    shoot.textContent = '📷';
    shoot.addEventListener('click', () => { this.audio.click(); this.take(); });

    const grid = el('div', 'photo-grid', panel);
    if (!this.shots.length) {
      el('div', 'photo-empty', grid).textContent = '📷';
    } else {
      for (const url of this.shots) {
        const card = el('div', 'photo-card', grid);
        const img = el('img', '', card);
        img.src = url;
        img.alt = '';
      }
    }
  }
}
