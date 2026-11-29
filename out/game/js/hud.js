import { HOTBAR } from './blocks.js';

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export class HUD {
  constructor(atlasCanvas) {
    this.atlasCanvas = atlasCanvas;
    this.el = {
      hud: document.getElementById('hud'),
      sun: document.getElementById('sun-count'),
      timer: document.getElementById('crumble-time'),
      fill: document.getElementById('crumble-fill'),
      score: document.getElementById('score'),
      carried: document.getElementById('carried'),
      altitude: document.getElementById('altitude'),
      toast: document.getElementById('toast'),
      hotbar: document.getElementById('hotbar'),
      slotName: document.getElementById('slot-name'),
      start: document.getElementById('overlay-start'),
      pause: document.getElementById('overlay-pause'),
      win: document.getElementById('overlay-win'),
      seed: document.getElementById('seed-label'),
      winScore: document.getElementById('win-score'),
      winTime: document.getElementById('win-time'),
      winWaves: document.getElementById('win-waves'),
      winFalls: document.getElementById('win-falls'),
      restart: document.getElementById('restart-btn'),
    };
    this.slots = [];
    this.lastInventorySignature = '';
    this.toastTimer = 0;
    this.buildHotbar();
  }

  buildHotbar() {
    const tileSize = 48;
    const grid = 4;
    for (let i = 0; i < HOTBAR.length; i++) {
      const block = HOTBAR[i];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.dataset.id = String(block.id);

      const thumb = document.createElement('canvas');
      thumb.width = 80;
      thumb.height = 80;
      const ctx = thumb.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const col = i % grid;
      const row = Math.floor(i / grid);
      ctx.drawImage(this.atlasCanvas, col * tileSize, row * tileSize, tileSize, tileSize, 0, 0, 80, 80);
      slot.appendChild(thumb);

      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      slot.appendChild(num);

      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = '0';
      slot.appendChild(count);

      this.el.hotbar.appendChild(slot);
      this.slots.push({ slot, count });
    }
  }

  setSeed(seed) {
    this.el.seed.textContent = String(seed);
  }

  showHud(visible) {
    this.el.hud.classList.toggle('hidden', !visible);
  }

  showStart(visible) {
    this.el.start.classList.toggle('hidden', !visible);
  }

  showPause(visible) {
    this.el.pause.classList.toggle('hidden', !visible);
  }

  showWin(visible) {
    this.el.win.classList.toggle('hidden', !visible);
  }

  setInventory(counts, selectedId) {
    for (let i = 0; i < HOTBAR.length; i++) {
      const block = HOTBAR[i];
      const n = counts[block.id] || 0;
      const ref = this.slots[i];
      ref.count.textContent = String(n);
      ref.slot.classList.toggle('active', block.id === selectedId);
      ref.slot.classList.toggle('empty', n === 0);
    }
    const active = HOTBAR.find((b) => b.id === selectedId) || HOTBAR[0];
    this.el.slotName.textContent = active.name;
  }

  setSun(collected, total) {
    this.el.sun.innerHTML = `${collected} <em>/ ${total}</em>`;
  }

  setTimer(seconds, max) {
    this.el.timer.textContent = formatTime(seconds);
    const pct = Math.max(0, Math.min(1, seconds / max)) * 100;
    this.el.fill.style.width = `${pct.toFixed(2)}%`;
    this.el.fill.classList.toggle('danger', seconds <= 10);
  }

  setStats({ score, carried, altitude }) {
    this.el.score.textContent = String(Math.max(0, Math.round(score)));
    this.el.carried.textContent = String(carried);
    this.el.altitude.textContent = `${Math.round(altitude)} m`;
  }

  toast(message, duration = 2200) {
    this.el.toast.textContent = message;
    this.el.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), duration);
  }

  setWinStats({ score, time, waves, falls }) {
    this.el.winScore.textContent = String(Math.max(0, Math.round(score)));
    this.el.winTime.textContent = formatTime(time);
    this.el.winWaves.textContent = String(waves);
    this.el.winFalls.textContent = String(falls);
  }
}

export { formatTime };
