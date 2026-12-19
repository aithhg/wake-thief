// WAKE THIEF particles: contrails, gust sparks, ring bursts, storm spray and
// landing dust. One pooled system, screen-space, cheap enough for 60 fps.

import { GOLD, TEAL, FOAM, EMBER, CLOUD } from './palette.js';

export class Particles {
  constructor(cap = 900) {
    this.cap = cap;
    this.list = [];
  }

  spawn(x, y, vx, vy, life, size, color, drag = 0.92, gravity = 0) {
    if (this.list.length >= this.cap) this.list.shift();
    this.list.push({ x, y, vx, vy, life, maxLife: life, size, color, drag, gravity });
  }

  burst(x, y, count, color, speed = 260, size = 4, life = 0.8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.95);
      this.spawn(x, y, Math.cos(a) * v, Math.sin(a) * v - 40,
        life * (0.5 + Math.random() * 0.8), size * (0.5 + Math.random()), color, 0.90, 130);
    }
  }

  ringBurst(x, y, radius) {
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      this.spawn(x + Math.cos(a) * radius, y + Math.sin(a) * radius,
        Math.cos(a) * 190, Math.sin(a) * 190, 0.75, 4.5, i % 3 ? GOLD : TEAL, 0.88, 0);
    }
  }

  contrail(x, y, bank) {
    this.spawn(x, y, -bank * 30 + (Math.random() - 0.5) * 14, 66 + Math.random() * 30,
      1.15, 5 + Math.random() * 5, FOAM, 0.985, -12);
  }

  gustStream(x, y) {
    this.spawn(x + (Math.random() - 0.5) * 190, y + (Math.random() - 0.5) * 90,
      (Math.random() - 0.5) * 60, 420 + Math.random() * 260, 0.5, 3, GOLD, 1, 0);
  }

  stormSpray(w, h, strength) {
    const side = Math.random() < 0.5 ? 0 : w;
    this.spawn(side, Math.random() * h, (side === 0 ? 1 : -1) * (60 + strength * 160),
      40 + Math.random() * 90, 1.3, 7 + Math.random() * 10, CLOUD, 0.97, 20);
  }

  sparks(x, y) { this.burst(x, y, 26, EMBER, 340, 3.5, 0.55); }
  relicGlow(x, y) { this.burst(x, y, 36, GOLD, 210, 4, 1.05); }
  landingDust(x, y) {
    for (let i = 0; i < 40; i++) {
      this.spawn(x + (Math.random() - 0.5) * 220, y + Math.random() * 16,
        (Math.random() - 0.5) * 300, -20 - Math.random() * 70, 1.2, 7 + Math.random() * 8, FOAM, 0.94, 30);
    }
  }

  step(dt) {
    const keep = [];
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      keep.push(p);
    }
    this.list = keep;
  }

  draw(ctx) {
    for (const p of this.list) {
      const t = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(0.9, t * 1.4);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
