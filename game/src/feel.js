// WAKE THIEF feel: full-screen feedback banners, screen shake, hit-stop and
// the little easings that make a threaded ring feel stolen, not collected.

import { clamp } from './palette.js';

export class Banner {
  constructor() {
    this.main = '';
    this.sub = '';
    this.color = '#ffd166';
    this.t = 0;
    this.maxT = 1;
    this.scale = 1;
  }

  show(main, sub = '', color = '#ffd166', seconds = 1.35) {
    this.main = main;
    this.sub = sub;
    this.color = color;
    this.t = seconds;
    this.maxT = seconds;
    this.scale = 1.35; // punches in, settles to 1
  }

  step(dt) {
    this.t = Math.max(0, this.t - dt);
    this.scale += (1 - this.scale) * Math.min(1, dt * 11);
  }

  get alive() { return this.t > 0; }
  get alpha() {
    if (!this.alive) return 0;
    const age = this.maxT - this.t;
    return clamp(Math.min(age * 9, this.t * 2.6), 0, 1);
  }
}

export class Shake {
  constructor() { this.amount = 0; this.phase = 0; }
  kick(amount) { this.amount = Math.max(this.amount, amount); }
  step(dt) {
    this.phase += dt * 47;
    this.amount = Math.max(0, this.amount - dt * 1.9);
  }
  offset() {
    const a = this.amount * this.amount * 15;
    return {
      x: Math.sin(this.phase * 1.31) * a,
      y: Math.cos(this.phase * 1.73) * a * 0.8,
    };
  }
}

// Brief time dilation on a dead-centre thread: the world holds its breath.
export class HitStop {
  constructor() { this.t = 0; }
  freeze(seconds = 0.055) { this.t = Math.max(this.t, seconds); }
  timeScale(dt) {
    if (this.t <= 0) return 1;
    this.t -= dt;
    return 0.18;
  }
}

export function easeOutBack(t) {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

export function pulse(timeS, rate = 2.4) {
  return 0.5 + 0.5 * Math.sin(timeS * rate * Math.PI * 2);
}

// Chain titles: the banner grows a name as the chain grows teeth.
export function chainTitle(chain) {
  if (chain >= 40) return 'STORM-TAMER';
  if (chain >= 28) return 'WAKE ROYALTY';
  if (chain >= 20) return 'GUST BARON';
  if (chain >= 14) return 'TAILWIND THIEF';
  if (chain >= 9) return 'RING RUNNER';
  if (chain >= 5) return 'CHAINING';
  return '';
}
