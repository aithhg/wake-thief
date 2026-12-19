// WAKE THIEF renderer: chase view over a dawn archipelago. Sky, sea and
// sky-islands in one indigo/gold/teal style; a built-looking twin-engine
// aircraft in frame; lit round instruments; ALT / SPD / HDG always on the HUD;
// target rings ahead; the storm eating the edges of the screen as it closes.

import {
  INK, INDIGO, VIOLET, GOLD, GOLD_DEEP, EMBER, TEAL, TEAL_DEEP, SEA_LIGHT,
  FOAM, PAPER, CLOUD, CLOUD_SHADE, ROCK, ROCK_LIT, LEAF, LEAF_DARK,
  FONT_DISPLAY, FONT_MONO, tintForIsland, vGradient, withAlpha, clamp, lerp,
} from './palette.js';
import { SCALE_LINE, MECHANISM_LINE, RELICS, BOSSES, ISLANDS } from './world.js';
import { GUST_CAP, DASH_COST } from './flight.js';
import { pulse } from './feel.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const HORIZON = 322;
const SEA_Y = -118; // sea surface, metres below the ring line

export function horizonY(view) {
  return HORIZON + view.pilot.y * 0.55 - view.pilot.pitch * 26;
}

// Pseudo-3D projection: z metres ahead, x lateral, y vertical (up positive).
export function project(view, x, y, z) {
  const s = 880 / (Math.max(4, z) + 70);
  return {
    x: VIEW_W / 2 + (x - view.pilot.x * 0.82) * s,
    y: horizonY(view) - (y - view.pilot.y * 0.86) * s,
    s,
  };
}

export function planePos(view) {
  const p = view.pilot;
  return {
    x: VIEW_W / 2 + p.bank * 46 + Math.sin(view.time * 1.7) * 3,
    y: 468 - p.pitch * 34 + Math.sin(view.time * 2.3) * 4 - (view.screen === 'menu' ? 66 : 0),
  };
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800, font = FONT_DISPLAY) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function outlinedText(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT_DISPLAY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(6,8,32,0.88)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

// ---------------------------------------------------------------- sky & sea
function drawSky(ctx, view) {
  const tint = tintForIsland(view.run.info.island);
  ctx.fillStyle = vGradient(ctx, 0, HORIZON + 90, [
    [0, tint.skyTop], [0.52, tint.skyMid], [0.86, tint.horizon], [1, GOLD_DEEP],
  ]);
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars fading into the dawn.
  ctx.fillStyle = PAPER;
  for (let i = 0; i < 90; i++) {
    const sx = (i * 173.3) % VIEW_W;
    const sy = (i * 97.7) % 230;
    ctx.globalAlpha = clamp(0.75 - sy / 300, 0, 0.75) * (0.5 + 0.5 * Math.sin(view.time * 2 + i));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Low sun with a halo, drifting against heading.
  const sunX = VIEW_W * 0.72 - (view.pilot.heading - 87) * 2.2;
  const sunY = horizonY(view) - 66;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,209,102,0.85)');
  halo.addColorStop(0.25, 'rgba(244,162,89,0.38)');
  halo.addColorStop(1, 'rgba(244,162,89,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, Math.PI * 2); ctx.fill();
}

function drawFarMountains(ctx, view) {
  const hy = horizonY(view);
  const drift = view.pilot.heading * 3.1 + view.pilot.distanceM * 0.012;
  for (const [layer, color, amp, base] of [
    [0, withAlpha(VIOLET, 0.55), 74, 6],
    [1, withAlpha(INDIGO, 0.8), 48, 16],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, hy + base);
    for (let sx = 0; sx <= VIEW_W; sx += 32) {
      const n = Math.sin((sx + drift * (layer + 1)) * 0.006 + layer * 9) * 0.6
        + Math.sin((sx + drift) * 0.017 + layer * 4) * 0.4;
      ctx.lineTo(sx, hy + base - amp * (0.45 + Math.abs(n) * 0.75));
    }
    ctx.lineTo(VIEW_W, hy + base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSea(ctx, view) {
  const tint = tintForIsland(view.run.info.island);
  const hy = horizonY(view);
  ctx.fillStyle = vGradient(ctx, hy, VIEW_H, [
    [0, tint.horizon], [0.08, SEA_LIGHT], [0.4, tint.sea], [1, '#081a38'],
  ]);
  ctx.fillRect(0, hy, VIEW_W, VIEW_H - hy);

  // Sun glitter path on the water.
  const sunX = VIEW_W * 0.72 - (view.pilot.heading - 87) * 2.2;
  ctx.fillStyle = 'rgba(255,209,102,0.20)';
  ctx.beginPath();
  ctx.moveTo(sunX - 26, hy);
  ctx.lineTo(sunX + 26, hy);
  ctx.lineTo(sunX + 150, VIEW_H);
  ctx.lineTo(sunX - 150, VIEW_H);
  ctx.closePath();
  ctx.fill();

  // Perspective wave lanes rushing under the wing.
  ctx.strokeStyle = 'rgba(207,232,228,0.13)';
  ctx.lineWidth = 2;
  const dist = view.pilot.distanceM;
  for (let lane = -6; lane <= 6; lane++) {
    ctx.beginPath();
    for (let z = 40; z <= 980; z += 60) {
      const p = project(view, lane * 46, SEA_Y, z);
      if (z === 40) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(207,232,228,0.10)';
  for (let i = 0; i < 9; i++) {
    const z = 60 + ((i * 130 - (dist % 130)) % 1170);
    const a = project(view, -330, SEA_Y, z);
    const b = project(view, 330, SEA_Y, z);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Foam flecks.
  ctx.fillStyle = 'rgba(246,234,210,0.5)';
  for (let i = 0; i < 46; i++) {
    const z = 50 + ((i * 211 - (dist * 1.0 % 211)) % 900);
    const x = ((i * 337) % 560) - 280;
    const p = project(view, x, SEA_Y, Math.max(50, z));
    ctx.globalAlpha = clamp(p.s * 0.35, 0.05, 0.55);
    ctx.fillRect(p.x, p.y, Math.max(2, p.s * 7), 2);
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------- sky-islands
function drawIsland(ctx, view, island) {
  const z = island.z - view.pilot.distanceM;
  if (z < 130 || z > 1500) return;
  ctx.save();
  ctx.globalAlpha = clamp((z - 130) / 260, 0, 1);
  const base = project(view, island.x, SEA_Y, z);
  const peak = project(view, island.x, SEA_Y + island.h, z);
  const w = island.w * base.s * 0.62;
  const tint = tintForIsland(view.run.info.island);
  // Cone of rock with a lit dawn face and a shadow face.
  ctx.fillStyle = ROCK;
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.lineTo(peak.x - w * 0.16, peak.y);
  ctx.lineTo(peak.x + w * 0.2, peak.y + (base.y - peak.y) * 0.08);
  ctx.lineTo(base.x + w, base.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = ROCK_LIT;
  ctx.beginPath();
  ctx.moveTo(peak.x - w * 0.16, peak.y);
  ctx.lineTo(peak.x + w * 0.2, peak.y + (base.y - peak.y) * 0.08);
  ctx.lineTo(base.x + w * 0.35, base.y);
  ctx.lineTo(base.x - w * 0.1, base.y);
  ctx.closePath(); ctx.fill();
  // Green cap, trees, and a foam ring where rock meets sea.
  ctx.fillStyle = LEAF;
  ctx.beginPath();
  ctx.ellipse(peak.x, peak.y + 3, w * 0.34, Math.max(3, w * 0.075), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = LEAF_DARK;
  const trees = Math.min(9, Math.floor(w / 16));
  for (let i = 0; i < trees; i++) {
    const tx = peak.x + Math.sin(island.seed + i * 2.4) * w * 0.26;
    const ty = peak.y - Math.abs(Math.cos(island.seed + i)) * w * 0.05;
    const th = Math.max(3, w * 0.09);
    ctx.beginPath();
    ctx.moveTo(tx - th * 0.36, ty);
    ctx.lineTo(tx, ty - th);
    ctx.lineTo(tx + th * 0.36, ty);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = withAlpha(FOAM, 0.65);
  ctx.lineWidth = Math.max(1.5, base.s * 1.6);
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 2, w * 1.04, Math.max(2, w * 0.09), 0, 0, Math.PI * 2);
  ctx.stroke();
  if (island.lighthouse && w > 26) {
    const lx = peak.x + w * 0.18, ly = peak.y;
    const lh = w * 0.34;
    ctx.fillStyle = PAPER;
    ctx.fillRect(lx - w * 0.035, ly - lh, w * 0.07, lh);
    ctx.fillStyle = EMBER;
    ctx.fillRect(lx - w * 0.035, ly - lh * 0.72, w * 0.07, lh * 0.2);
    ctx.fillRect(lx - w * 0.035, ly - lh * 0.36, w * 0.07, lh * 0.2);
    const blink = pulse(view.time, 0.5) > 0.72;
    if (blink) {
      ctx.fillStyle = withAlpha(GOLD, 0.28);
      ctx.beginPath();
      ctx.moveTo(lx, ly - lh);
      ctx.lineTo(lx + w * 0.95, ly - lh - w * 0.10);
      ctx.lineTo(lx + w * 0.95, ly - lh + w * 0.06);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(lx, ly - lh, Math.max(2, w * 0.045), 0, Math.PI * 2); ctx.fill();
  }
  void tint;
  ctx.restore();
}

function drawClouds(ctx, view, front) {
  const dist = view.pilot.distanceM;
  for (let i = 0; i < 30; i++) {
    const raw = (i * 197 - dist * (front ? 1 : 0.55)) % 1250;
    const z = raw < 0 ? raw + 1250 : raw;
    if (front ? z > 330 : z <= 330) continue;
    const x = (((i * 389) % 760) - 380) + Math.sin(view.time * 0.2 + i) * 8;
    const y = 26 + ((i * 61) % 128);
    const p = project(view, x, y, Math.max(60, z));
    const w = (40 + (i % 5) * 14) * p.s * 0.5;
    if (w < 8) continue;
    ctx.globalAlpha = front ? 0.20 : 0.48;
    ctx.fillStyle = CLOUD_SHADE;
    for (const [ox, oy, r] of [[-0.5, 0.1, 0.42], [0, -0.12, 0.55], [0.52, 0.08, 0.4], [0.1, 0.22, 0.48]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4 + 5, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = CLOUD;
    for (const [ox, oy, r] of [[-0.5, 0.02, 0.42], [0, -0.2, 0.55], [0.52, 0, 0.4], [0.1, 0.14, 0.48]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,209,102,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + w * 0.24, p.y + w * 0.1, w * 0.4, w * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------- rings and hazards
export function ringScreenPos(view, ring) {
  const sway = ring.bossLeg && view.run.info.boss
    ? Math.sin(view.time * 1.15 + ring.swayPhase) * view.run.info.boss.swayAmp * 0.32
    : Math.sin(view.time * 0.7 + ring.swayPhase) * view.run.info.sway * 0.35;
  const z = ring.z - view.pilot.distanceM;
  return { ...project(view, ring.x + sway, ring.y, z), z, sway };
}

function drawRing(ctx, view, ring, isNext) {
  const p = ringScreenPos(view, ring);
  if (p.z < 26 || p.z > 1150) return;
  const r = ring.radius * p.s;
  if (r < 3) return;
  const threaded = ring.state === 'threaded';
  const missed = ring.state === 'missed';
  ctx.save();
  ctx.translate(p.x, p.y);
  // Outer glow and segmented gold hoop with teal gate lights.
  ctx.strokeStyle = threaded ? withAlpha(TEAL, 0.35) : missed ? 'rgba(239,111,108,0.3)' : withAlpha(GOLD, isNext ? 0.5 : 0.28);
  ctx.lineWidth = Math.max(3, r * 0.3);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = threaded ? TEAL : missed ? EMBER : GOLD;
  ctx.lineWidth = Math.max(2.5, r * 0.13);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = Math.max(1.2, r * 0.045);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.stroke();
  const lights = 8;
  for (let i = 0; i < lights; i++) {
    const a = (i / lights) * Math.PI * 2 + view.time * (isNext ? 1.6 : 0.5);
    ctx.fillStyle = i % 2 ? TEAL : PAPER;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(1.6, r * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  // Centre pip on the next ring: aim here for a dead-centre thread.
  if (isNext && ring.state === 'pending') {
    ctx.fillStyle = withAlpha(GOLD, 0.85);
    ctx.beginPath(); ctx.arc(0, 0, Math.max(2.5, r * 0.09), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = withAlpha(PAPER, 0.75);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, 0); ctx.lineTo(-r * 0.14, 0);
    ctx.moveTo(r * 0.14, 0); ctx.lineTo(r * 0.34, 0);
    ctx.moveTo(0, -r * 0.34); ctx.lineTo(0, -r * 0.14);
    ctx.moveTo(0, r * 0.14); ctx.lineTo(0, r * 0.34);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRock(ctx, view, rock) {
  const z = rock.z - view.pilot.distanceM;
  if (z < 18 || z > 1050) return;
  const p = project(view, rock.x, rock.y, z);
  const r = rock.r * p.s;
  if (r < 3) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rock.spin + view.time * 0.12);
  ctx.fillStyle = ROCK;
  ctx.beginPath();
  const points = 8;
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (0.72 + 0.34 * Math.abs(Math.sin(rock.spin * 3 + i * 1.7)));
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.88;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = ROCK_LIT;
  ctx.beginPath();
  ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(0, -r * 0.85); ctx.lineTo(r * 0.55, -r * 0.1);
  ctx.lineTo(r * 0.1, r * 0.25); ctx.lineTo(-r * 0.45, r * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = withAlpha(EMBER, 0.8);
  ctx.lineWidth = Math.max(1.5, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, -r * 0.5); ctx.lineTo(r * 0.05, 0); ctx.lineTo(-r * 0.15, r * 0.45);
  ctx.stroke();
  ctx.restore();
}

function drawRelic(ctx, view, relic) {
  if (relic.taken) return;
  const z = relic.z - view.pilot.distanceM;
  if (z < 18 || z > 1050) return;
  const p = project(view, relic.x, relic.y + Math.sin(view.time * 2 + relic.relicId) * 2.5, z);
  const r = Math.max(5, 6.5 * p.s);
  const halo = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 3.2);
  halo.addColorStop(0, 'rgba(255,209,102,0.75)');
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(p.x - r * 3.2, p.y - r * 3.2, r * 6.4, r * 6.4);
  // Golden halo relic: a ring with a gem heart, spinning slowly.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(view.time * 1.4 + relic.relicId);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(2.5, r * 0.3);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62); ctx.lineTo(r * 0.45, 0); ctx.lineTo(0, r * 0.62); ctx.lineTo(-r * 0.45, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (z < 420) text(ctx, 'RELIC', p.x, p.y - r * 2.1, Math.max(13, r * 0.85), GOLD, 'center', 900);
}

function drawRunway(ctx, view) {
  const zNear = view.run.runwayZ - view.pilot.distanceM;
  if (zNear > 1500) return;
  const stripY = SEA_Y + 46;
  const near = Math.max(26, zNear);
  const far = near + 430;
  const corners = [
    project(view, -19, stripY, near), project(view, 19, stripY, near),
    project(view, 19, stripY, far), project(view, -19, stripY, far),
  ];
  // Island plateau under the strip.
  const plateau = [
    project(view, -58, SEA_Y, near - 30), project(view, 58, SEA_Y, near - 30),
    project(view, 84, SEA_Y, far + 160), project(view, -84, SEA_Y, far + 160),
  ];
  ctx.fillStyle = '#12403a';
  ctx.beginPath();
  plateau.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#232a4a';
  ctx.beginPath();
  corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Threshold bars, centreline dashes and edge lights.
  ctx.fillStyle = PAPER;
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = project(view, i * 4.6, stripY, near + 14);
    const b = project(view, i * 4.6, stripY, near + 52);
    ctx.lineWidth = Math.max(2, a.s * 2.4);
    ctx.strokeStyle = PAPER;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let d = 90; d < 420; d += 56) {
    const a = project(view, 0, stripY, near + d);
    const b = project(view, 0, stripY, near + d + 30);
    ctx.lineWidth = Math.max(2, a.s * 2);
    ctx.strokeStyle = GOLD;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let d = 0; d <= 430; d += 54) {
    for (const side of [-1, 1]) {
      const p = project(view, side * 20.5, stripY, near + d);
      ctx.fillStyle = pulse(view.time + d * 0.01, 1.4) > 0.4 ? GOLD : TEAL;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.s * 1.7), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Approach glidepath lights: green when your height is honest.
  const glide = view.pilot.y < -14 ? TEAL : EMBER;
  for (let i = 0; i < 4; i++) {
    const p = project(view, -26, stripY + 2, near + 30 + i * 26);
    ctx.fillStyle = i < 2 ? glide : PAPER;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.5, p.s * 2), 0, Math.PI * 2); ctx.fill();
  }
  if (zNear < 900 && zNear > -60) {
    const p = project(view, 0, stripY + 30, Math.max(60, zNear + 120));
    outlinedText(ctx, 'RUNWAY 09 — LAND HER SOFT', p.x, p.y, clamp(p.s * 13, 20, 44), PAPER);
  }
}

// The boss: a storm eye hanging over the final leg, lightning in its beard.
function drawBossEye(ctx, view) {
  const boss = view.run.info.boss;
  if (!boss || !view.bossLeg) return;
  const cx = VIEW_W * 0.5 + Math.sin(view.time * 0.4) * 60;
  const cy = 148 + Math.sin(view.time * 0.7) * 12;
  for (let ring = 5; ring >= 1; ring--) {
    ctx.strokeStyle = withAlpha(ring % 2 ? VIOLET : CLOUD_SHADE, 0.30 + ring * 0.07);
    ctx.lineWidth = 26 - ring * 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, ring * 46, view.time * (ring % 2 ? 0.35 : -0.28), view.time * (ring % 2 ? 0.35 : -0.28) + Math.PI * 1.55);
    ctx.stroke();
  }
  const eye = ctx.createRadialGradient(cx, cy, 2, cx, cy, 58);
  eye.addColorStop(0, '#ffe9b0');
  eye.addColorStop(0.45, GOLD);
  eye.addColorStop(0.8, EMBER);
  eye.addColorStop(1, 'rgba(239,111,108,0)');
  ctx.fillStyle = eye;
  ctx.beginPath(); ctx.arc(cx, cy, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 13, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lightning forks, strobing on a hash of time so screenshots catch them.
  const flash = Math.sin(view.time * 13.7) > 0.55 || view.shot === 'boss';
  if (flash) {
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 4;
    for (const [ox, len] of [[-190, 210], [150, 260], [40, 180]]) {
      ctx.beginPath();
      let lx = cx + ox, ly = cy + 60;
      ctx.moveTo(lx, ly);
      for (let seg = 0; seg < 5; seg++) {
        lx += Math.sin(view.time * 31 + seg * 2.2 + ox) * 26;
        ly += len / 5;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }
}

// Storm wall behind you, drawn as darkness eating the frame edges. The closer
// the storm, the more of the world it has already swallowed.
function drawStormEdges(ctx, view) {
  const closeness = clamp(1 - view.pilot.stormM / 430, 0, 1);
  if (closeness < 0.04) return;
  const depth = 40 + closeness * closeness * 330;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : VIEW_W;
    const x1 = side === 0 ? depth : VIEW_W - depth;
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, `rgba(16,12,44,${0.55 + closeness * 0.4})`);
    g.addColorStop(1, 'rgba(16,12,44,0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x1), 0, depth, VIEW_H);
  }
  const top = ctx.createLinearGradient(0, 0, 0, depth * 0.7);
  top.addColorStop(0, `rgba(16,12,44,${closeness * 0.65})`);
  top.addColorStop(1, 'rgba(16,12,44,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, VIEW_W, depth * 0.7);
  // Torn cloud teeth along the wall.
  ctx.fillStyle = withAlpha(VIOLET, 0.5 + closeness * 0.4);
  for (let i = 0; i < 14; i++) {
    const y = (i / 14) * VIEW_H + Math.sin(view.time * 2.6 + i * 1.9) * 16;
    const reach = depth * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.7 + view.time * 1.4)));
    ctx.beginPath();
    ctx.ellipse(reach * 0.4, y, reach * 0.62, 44, 0, 0, Math.PI * 2);
    ctx.ellipse(VIEW_W - reach * 0.4, y + 26, reach * 0.62, 44, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (view.pilot.stormM < 130) {
    const a = 0.55 + 0.45 * Math.sin(view.time * 6);
    ctx.globalAlpha = a;
    outlinedText(ctx, `STORM ${Math.max(0, Math.round(view.pilot.stormM))}m BEHIND YOU`, VIEW_W / 2, 88, 34, EMBER);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- aircraft
// The WT-9 "Gustling": twin engines, gold wing stripes, teal canopy, lit nav
// lights. Drawn from behind-above so bank and pitch read at a glance.
export function drawAircraft(ctx, view) {
  const p = view.pilot;
  const pos = planePos(view);
  const dash = p.dashT > 0;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(p.bank * 0.52);
  const squash = 1 - Math.abs(p.pitch) * 0.10;
  ctx.scale(1, squash);

  // Engine glow first, behind everything.
  for (const side of [-1, 1]) {
    const glow = ctx.createRadialGradient(side * 74, 44, 2, side * 74, 44, dash ? 74 : 44);
    glow.addColorStop(0, dash ? 'rgba(255,233,176,0.95)' : 'rgba(255,209,102,0.55)');
    glow.addColorStop(0.5, 'rgba(244,162,89,0.30)');
    glow.addColorStop(1, 'rgba(244,162,89,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(side * 74, 44, dash ? 74 : 44, 0, Math.PI * 2); ctx.fill();
  }

  // Main wing: swept, gold leading edge, teal tips, ailerons deflecting.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2c3570';
    ctx.beginPath();
    ctx.moveTo(side * 18, -6);
    ctx.lineTo(side * 196, 30 - p.bank * side * 10);
    ctx.lineTo(side * 204, 48 - p.bank * side * 10);
    ctx.lineTo(side * 30, 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(side * 18, -6);
    ctx.lineTo(side * 196, 30 - p.bank * side * 10);
    ctx.lineTo(side * 198, 38 - p.bank * side * 10);
    ctx.lineTo(side * 24, 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = TEAL;
    ctx.beginPath();
    ctx.moveTo(side * 172, 24 - p.bank * side * 10);
    ctx.lineTo(side * 204, 48 - p.bank * side * 10);
    ctx.lineTo(side * 168, 42 - p.bank * side * 10);
    ctx.closePath(); ctx.fill();
    // Roundel on each wing.
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.arc(side * 118, 22, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = TEAL_DEEP;
    ctx.beginPath(); ctx.arc(side * 118, 22, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(side * 118, 22, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Tailplane and twin fins.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#232a5e';
    ctx.beginPath();
    ctx.moveTo(side * 8, 52);
    ctx.lineTo(side * 82, 74);
    ctx.lineTo(side * 86, 86);
    ctx.lineTo(side * 12, 72);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD_DEEP;
    ctx.beginPath();
    ctx.moveTo(side * 52, 62);
    ctx.lineTo(side * 66, 18);
    ctx.lineTo(side * 80, 20);
    ctx.lineTo(side * 74, 70);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(side * 60, 44);
    ctx.lineTo(side * 68, 24);
    ctx.lineTo(side * 76, 26);
    ctx.lineTo(side * 71, 52);
    ctx.closePath(); ctx.fill();
  }

  // Fuselage: tapered body, spine stripe, canopy glass, nose ahead.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#1b2350');
  body.addColorStop(0.42, '#4a5596');
  body.addColorStop(0.58, '#5b67ad');
  body.addColorStop(1, '#1b2350');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(17, -96, 24, -52, 25, -6);
  ctx.bezierCurveTo(26, 34, 18, 66, 9, 84);
  ctx.lineTo(-9, 84);
  ctx.bezierCurveTo(-18, 66, -26, 34, -25, -6);
  ctx.bezierCurveTo(-24, -52, -17, -96, 0, -118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(6, -84, 7, -30, 5, 30);
  ctx.lineTo(-5, 30);
  ctx.bezierCurveTo(-7, -30, -6, -84, 0, -118);
  ctx.closePath(); ctx.fill();
  // Canopy.
  const glass = ctx.createLinearGradient(-14, -78, 14, -30);
  glass.addColorStop(0, '#bff3ec');
  glass.addColorStop(0.5, TEAL);
  glass.addColorStop(1, '#0d4a52');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -56, 14.5, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, -56, 14.5, 30, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-5, -68, 4.5, 13, -0.25, 0, Math.PI * 2); ctx.fill();
  // Pilot helmet dot inside the glass.
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.arc(0, -46, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = EMBER;
  ctx.beginPath(); ctx.arc(0, -48, 6, Math.PI, Math.PI * 2); ctx.fill();

  // Engine nacelles with intake rings and exhaust flame.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#232a5e';
    ctx.beginPath();
    ctx.ellipse(side * 74, 16, 17, 40, side * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.ellipse(side * 74, -12, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(side * 74, -12, 8.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const flame = dash ? 58 + Math.sin(view.time * 41 + side) * 12 : 24 + p.throttle * 16;
    const fg = ctx.createLinearGradient(0, 48, 0, 48 + flame);
    fg.addColorStop(0, '#fff3c4');
    fg.addColorStop(0.4, GOLD);
    fg.addColorStop(1, 'rgba(239,111,108,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(side * 74 - 8, 48);
    ctx.lineTo(side * 74 + 8, 48);
    ctx.lineTo(side * 74, 48 + flame);
    ctx.closePath(); ctx.fill();
  }

  // Nav lights: port red, starboard teal, white strobe on the tail.
  const strobe = pulse(view.time, 0.9) > 0.9;
  ctx.fillStyle = EMBER;
  ctx.beginPath(); ctx.arc(-203, 42, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.beginPath(); ctx.arc(203, 42, 5, 0, Math.PI * 2); ctx.fill();
  if (strobe) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 86, 6, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'WT-9', 0, 58, 13, PAPER, 'center', 900, FONT_MONO);
  ctx.restore();

  // Speed lines when dashing.
  if (dash) {
    ctx.strokeStyle = 'rgba(246,234,210,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const lx = ((i * 211) % VIEW_W);
      const ly = ((i * 137 + view.time * 900) % VIEW_H);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 54); ctx.stroke();
    }
  }
}

// ------------------------------------------------------- HUD and instruments
function drawCompass(ctx, view) {
  const w = 460, x = VIEW_W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 44, 12, 'rgba(10,14,42,0.72)', withAlpha(GOLD, 0.55));
  const hdg = view.pilot.heading;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 4, w - 12, 36, 9); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const heading = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = VIEW_W / 2 + (d - (hdg % 5)) * 3.6;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? GOLD : withAlpha(PAPER, 0.55);
    ctx.lineWidth = major ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(px, y + (major ? 12 : 20));
    ctx.lineTo(px, y + 34);
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] || String(heading / 10).padStart(2, '0');
      text(ctx, label, px, y + 13, 15, heading % 90 === 0 ? GOLD : PAPER, 'center', 900, FONT_MONO);
    }
  }
  ctx.restore();
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 8, y + 44);
  ctx.lineTo(VIEW_W / 2 + 8, y + 44);
  ctx.lineTo(VIEW_W / 2, y + 56);
  ctx.closePath(); ctx.fill();
}

function hudBox(ctx, x, y, label, value, unit, color) {
  panel(ctx, x, y, 196, 74, 14, 'rgba(10,14,42,0.74)', withAlpha(color, 0.65));
  text(ctx, label, x + 98, y + 19, 17, color, 'center', 900, FONT_MONO);
  text(ctx, value, x + 88, y + 50, 38, PAPER, 'center', 900, FONT_MONO);
  text(ctx, unit, x + 158, y + 54, 16, withAlpha(PAPER, 0.75), 'center', 800, FONT_MONO);
}

function drawHud(ctx, view) {
  const p = view.pilot;
  if (view.screen !== 'menu') drawCompass(ctx, view);
  hudBox(ctx, 22, 16, 'ALTITUDE', String(Math.round(p.altitudeFt)), 'FT', TEAL);
  hudBox(ctx, 22, 100, 'AIRSPEED', String(Math.round(p.speedKt)), 'KT', GOLD);
  hudBox(ctx, VIEW_W - 218, 16, 'HEADING', String(Math.round(p.heading) % 360).padStart(3, '0'), '°', TEAL);
  hudBox(ctx, VIEW_W - 218, 100, 'STORM', String(Math.max(0, Math.round(p.stormM))), 'M', p.stormM < 150 ? EMBER : GOLD);

  // Gust pips: stolen wind, spendable two at a time.
  if (view.screen === 'menu') return;
  const gx = 30, gy = 306;
  text(ctx, 'STOLEN GUSTS', gx, gy - 16, 16, GOLD, 'left', 900, FONT_MONO);
  for (let i = 0; i < GUST_CAP; i++) {
    const cx = gx + 18 + i * 34;
    const filled = i < p.gusts;
    ctx.fillStyle = filled ? GOLD : 'rgba(246,234,210,0.16)';
    ctx.strokeStyle = filled ? PAPER : withAlpha(PAPER, 0.4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, gy - 13);
    ctx.quadraticCurveTo(cx + 13, gy, cx, gy + 13);
    ctx.quadraticCurveTo(cx - 13, gy, cx, gy - 13);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, p.gusts >= DASH_COST ? 'SPACE = DASH (2 GUSTS)' : 'THREAD RINGS TO STEAL GUSTS',
    gx, gy + 34, 16, p.gusts >= DASH_COST ? TEAL : withAlpha(PAPER, 0.8), 'left', 900, FONT_MONO);
  if (p.gusts > 4) {
    text(ctx, 'HOARDING FEEDS THE STORM!', gx, gy + 58, 17, EMBER, 'left', 900, FONT_MONO);
  }

  // Score block, right side.
  const rx = VIEW_W - 30;
  text(ctx, `SCORE ${p.score.toLocaleString('en-US')}`, rx, 292, 26, PAPER, 'right', 900, FONT_MONO);
  text(ctx, `RINGS ${p.ringsThreaded}/${view.run.rings.length}`, rx, 324, 21, GOLD, 'right', 900, FONT_MONO);
  if (p.chain >= 2) {
    text(ctx, `CHAIN x${p.chain}`, rx, 358, 30, TEAL, 'right', 900);
  }
  text(ctx, view.run.info.title.toUpperCase(), rx, 390, 16, withAlpha(PAPER, 0.85), 'right', 800, FONT_MONO);
  if (p.stalled) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(view.time * 9);
    outlinedText(ctx, 'STALL — NOSE DOWN, THROTTLE UP', VIEW_W / 2, 150, 34, EMBER);
    ctx.globalAlpha = 1;
  }
}

function gauge(ctx, cx, cy, r, label, valueText, frac, color, ticks = 9) {
  ctx.fillStyle = '#0d1233';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = withAlpha(GOLD, 0.75);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(246,234,210,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < ticks; i++) {
    const a = Math.PI * 0.75 + (i / (ticks - 1)) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const needleA = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleA) * r * 0.18, cy - Math.sin(needleA) * r * 0.18);
  ctx.lineTo(cx + Math.cos(needleA) * r * 0.8, cy + Math.sin(needleA) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, cx, cy + r * 0.52, 13, withAlpha(PAPER, 0.85), 'center', 900, FONT_MONO);
  text(ctx, valueText, cx, cy + r * 0.52 + 17, 17, PAPER, 'center', 900, FONT_MONO);
}

function attitudeBall(ctx, cx, cy, r, pilot) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-pilot.bank * 0.55);
  const pitchPx = pilot.pitch * r * 0.45;
  ctx.fillStyle = '#2c6e9e';
  ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = PAPER;
  ctx.fillRect(-r * 1.4, pitchPx - 1.5, r * 2.8, 3);
  ctx.restore();
  ctx.strokeStyle = withAlpha(GOLD, 0.75);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + 7);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + 7);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

}

// Lit instrument panel across the bottom: attitude, ALT, SPD, HDG, fuel, hull,
// throttle lever and the storm bar. This is the "instruments lit" promise.
function drawDashboard(ctx, view) {
  const p = view.pilot;
  const y = 596;
  const g = vGradient(ctx, y, VIEW_H, [[0, 'rgba(16,20,54,0.94)'], [1, 'rgba(6,8,32,0.98)']]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  ctx.lineTo(0, y + 26);
  ctx.quadraticCurveTo(VIEW_W / 2, y - 18, VIEW_W, y + 26);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = withAlpha(GOLD, 0.6);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, y + 26);
  ctx.quadraticCurveTo(VIEW_W / 2, y - 18, VIEW_W, y + 26);
  ctx.stroke();
  // Rivets and warning lamps.
  ctx.fillStyle = withAlpha(PAPER, 0.5);
  for (let i = 0; i < 16; i++) {
    ctx.beginPath(); ctx.arc(40 + i * 80, VIEW_H - 12, 3, 0, Math.PI * 2); ctx.fill();
  }
  const lamps = [
    ['GUST', p.gusts >= DASH_COST, GOLD],
    ['STALL', p.stalled, EMBER],
    ['STORM', p.stormM < 150, EMBER],
    ['FUEL', p.fuel < 25, EMBER],
    ['HULL', p.hull < 40, EMBER],
  ];
  lamps.forEach(([label, lit, color], i) => {
    const lx = 452 + i * 88;
    ctx.fillStyle = lit ? color : 'rgba(246,234,210,0.14)';
    ctx.beginPath(); ctx.arc(lx, y + 16, 8, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      ctx.fillStyle = withAlpha(color, 0.35);
      ctx.beginPath(); ctx.arc(lx, y + 16, 14, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, label, lx + 30, y + 17, 12, lit ? color : withAlpha(PAPER, 0.55), 'left', 900, FONT_MONO);
  });

  attitudeBall(ctx, 640, 656, 38, p);
  gauge(ctx, 470, 656, 38, 'ALT FT', String(Math.round(p.altitudeFt)), p.altitudeFt / 3000, TEAL);
  gauge(ctx, 810, 656, 38, 'SPD KT', String(Math.round(p.speedKt)), p.speedKt / 200, GOLD);
  gauge(ctx, 300, 656, 38, 'HDG', `${String(Math.round(p.heading) % 360).padStart(3, '0')}°`, (p.heading % 360) / 360, PAPER, 13);
  gauge(ctx, 980, 656, 38, 'FUEL', `${Math.round(p.fuel)}%`, p.fuel / 100, p.fuel < 25 ? EMBER : TEAL);
  gauge(ctx, 1120, 656, 38, 'HULL', `${Math.round(p.hull)}%`, p.hull / 100, p.hull < 40 ? EMBER : GOLD);
  gauge(ctx, 160, 656, 38, 'THR', `${Math.round(p.throttle * 100)}%`, p.throttle, GOLD_DEEP);

  // Storm bar: gold while safe, ember when it is eating your tail.
  const bx = 525, bw = 230, by = 702;
  panel(ctx, bx, by, bw, 16, 8, 'rgba(6,8,32,0.85)', withAlpha(PAPER, 0.35));
  const frac = clamp(p.stormM / 560, 0, 1);
  ctx.fillStyle = p.stormM < 150 ? EMBER : p.stormM < 280 ? GOLD_DEEP : TEAL;
  ctx.beginPath();
  ctx.roundRect(bx + 3, by + 3, Math.max(8, (bw - 6) * frac), 10, 5);
  ctx.fill();
  text(ctx, `STORM ${Math.max(0, Math.round(p.stormM))}m`, VIEW_W / 2, by + 9, 13, INK, 'center', 900, FONT_MONO);
}

// ------------------------------------------------------------- overlays
function drawBanner(ctx, view) {
  const b = view.banner;
  if (!b.alive) return;
  ctx.save();
  ctx.globalAlpha = b.alpha;
  ctx.translate(VIEW_W / 2, 204);
  ctx.scale(b.scale, b.scale);
  ctx.font = `900 72px ${FONT_DISPLAY}`;
  const mainSize = Math.min(72, 72 * 1060 / Math.max(1, ctx.measureText(b.main).width));
  outlinedText(ctx, b.main, 0, 0, mainSize, b.color);
  if (b.sub) {
    ctx.font = `900 34px ${FONT_DISPLAY}`;
    const subSize = Math.min(34, 34 * 1100 / Math.max(1, ctx.measureText(b.sub).width));
    outlinedText(ctx, b.sub, 0, 56, subSize, PAPER);
  }
  ctx.restore();
}

export const MENU_BUTTONS = [
  { id: 'fly', label: 'FLY — ENTER', x: 490, y: 548, w: 300, h: 44 },
];

function drawCover(ctx, view) {
  // Title block over the live chase view: aircraft, rings, terrain and lit
  // instruments stay visible under the words.
  outlinedText(ctx, 'WAKE THIEF', VIEW_W / 2, 66, 96, GOLD);
  panel(ctx, 248, 108, 784, 102, 18, 'rgba(8,10,38,0.84)', withAlpha(GOLD, 0.7));
  text(ctx, 'Every ring you thread steals a gust', VIEW_W / 2, 134, 33, PAPER, 'center', 900);
  text(ctx, 'from the storm chasing you.', VIEW_W / 2, 166, 33, PAPER, 'center', 900);
  text(ctx, 'Spend gusts to dash. Hoard them, and the storm eats your tail.', VIEW_W / 2, 196, 24, TEAL, 'center', 900);

  // Scale strip: big enough to read at thumbnail size, clear of the aircraft.
  panel(ctx, 140, 458, 1000, 84, 18, 'rgba(8,10,38,0.88)', withAlpha(TEAL, 0.75));
  outlinedText(ctx, '48 COURSES · 12 SKY-ISLANDS', VIEW_W / 2, 484, 42, PAPER);
  outlinedText(ctx, '96 RINGS A RUN · 36 RELICS · 6 STORM BOSSES', VIEW_W / 2, 522, 38, GOLD);

  for (const btn of MENU_BUTTONS) {
    panel(ctx, btn.x, btn.y, btn.w, btn.h, 14, GOLD, PAPER);
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 28, INK, 'center', 900);
  }
  text(ctx, 'C COURSE MAP', 466, 571, 18, PAPER, 'right', 800, FONT_MONO);
  text(ctx, 'X CODEX · H HELP', 814, 571, 18, PAPER, 'left', 800, FONT_MONO);
  void SCALE_LINE; void MECHANISM_LINE; void view;
}

function drawMap(ctx, view) {
  panel(ctx, 70, 54, 1140, 500, 22, 'rgba(8,10,38,0.93)', withAlpha(GOLD, 0.7));
  outlinedText(ctx, 'COURSE MAP — 48 COURSES · 12 SKY-ISLANDS', VIEW_W / 2, 92, 40, GOLD);
  text(ctx, 'Arrows choose · ENTER fly · ESC back · every eighth course hides a storm boss',
    VIEW_W / 2, 126, 19, PAPER, 'center', 800, FONT_MONO);
  for (let island = 0; island < 12; island++) {
    const col = island % 4, row = Math.floor(island / 4);
    const x = 100 + col * 278, y = 152 + row * 128;
    const tint = tintForIsland(island);
    panel(ctx, x, y, 262, 116, 14, 'rgba(27,35,80,0.9)', withAlpha(tint.accent, 0.65));
    text(ctx, `${island + 1}. ${ISLANDS[island].name.toUpperCase()}`, x + 14, y + 20, 19, tint.accent, 'left', 900);
    for (let slot = 0; slot < 4; slot++) {
      const idx = island * 4 + slot;
      const info = view.courses[idx];
      const cy = y + 46 + slot * 18;
      const selected = idx === view.selected;
      if (selected) panel(ctx, x + 8, cy - 9, 246, 18, 6, GOLD, PAPER);
      const medal = view.save.medals[idx] || '';
      const label = `${info.kind}${info.boss ? '  [BOSS]' : ''}${medal && medal !== '—' ? `  ${medal}` : ''}`;
      text(ctx, label, x + 16, cy, 15.5, selected ? INK : info.boss ? EMBER : PAPER, 'left', selected ? 900 : 700, FONT_MONO);
    }
  }
  const info = view.courses[view.selected];
  text(ctx, `${info.title} — ${info.blurb} · wind ${info.wind.toFixed(1)} · ${info.boss ? `boss: ${info.boss.name}` : 'no boss'}`,
    VIEW_W / 2, 536, 20, TEAL, 'center', 900, FONT_MONO);
}

function drawCodex(ctx, view) {
  panel(ctx, 70, 54, 1140, 500, 22, 'rgba(8,10,38,0.93)', withAlpha(TEAL, 0.7));
  const s = view.summary;
  outlinedText(ctx, `CODEX — RELICS ${s.relicsFound}/${s.relicsTotal} · COURSES FLOWN ${s.coursesFlown}/48`, VIEW_W / 2, 92, 38, GOLD);
  text(ctx, `flights ${s.flights} · landings ${s.landings} · best chain x${s.bestChain} · gold medals ${s.golds} · ESC back`,
    VIEW_W / 2, 126, 19, PAPER, 'center', 800, FONT_MONO);
  RELICS.forEach((relic, i) => {
    const col = Math.floor(i / 12), row = i % 12;
    const x = 110 + col * 372, y = 162 + row * 31;
    const found = view.save.relics.includes(relic.id);
    ctx.fillStyle = found ? GOLD : 'rgba(246,234,210,0.18)';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, found ? relic.name : '· · · undiscovered · · ·', x + 20, y, 18,
      found ? PAPER : withAlpha(PAPER, 0.45), 'left', found ? 800 : 600);
    text(ctx, ISLANDS[relic.island].name, x + 330, y, 13, withAlpha(TEAL, 0.8), 'right', 700, FONT_MONO);
  });
  text(ctx, `Storm bosses: ${BOSSES.map((b) => b.name.split(' ')[0]).join(' · ')} — courses 8, 16, 24, 32, 40, 48`,
    VIEW_W / 2, 536, 19, EMBER, 'center', 900, FONT_MONO);
}

function drawHelp(ctx, view) {
  panel(ctx, 240, 96, 800, 420, 22, 'rgba(8,10,38,0.94)', withAlpha(GOLD, 0.7));
  outlinedText(ctx, 'HOW TO STEAL WEATHER', VIEW_W / 2, 140, 42, GOLD);
  const lines = [
    ['BANK', 'A / D, arrow keys, or move the mouse'],
    ['CLIMB / DIVE', 'W / S or up / down arrows'],
    ['THROTTLE', 'SHIFT faster · CTRL slower · mind the fuel'],
    ['DASH', 'SPACE or click — spends 2 stolen gusts'],
    ['RINGS', 'thread them: +1 gust, chain grows, storm falls back'],
    ['HOARDING', 'more than 4 gusts feeds the storm — spend them'],
    ['RELICS', 'gold halos off the line: +750, +2 gusts, hull patched'],
    ['LANDING', 'after ring 96: low, centred, under 104 kt'],
    ['PAUSE / MUTE', 'P pauses · M mutes · R restarts the course'],
  ];
  lines.forEach(([key, val], i) => {
    const y = 192 + i * 36;
    text(ctx, key, 300, y, 21, TEAL, 'left', 900, FONT_MONO);
    text(ctx, val, 520, y, 21, PAPER, 'left', 700);
  });
  text(ctx, 'H or ESC to close', VIEW_W / 2, 496, 18, withAlpha(PAPER, 0.8), 'center', 800, FONT_MONO);
  void view;
}

function drawEnd(ctx, view) {
  const e = view.end;
  panel(ctx, 300, 120, 680, 380, 24, 'rgba(8,10,38,0.92)', e.landed ? withAlpha(GOLD, 0.85) : withAlpha(EMBER, 0.85));
  outlinedText(ctx, e.grade, VIEW_W / 2, 176, 54, e.landed ? GOLD : EMBER);
  text(ctx, e.note, VIEW_W / 2, 222, 23, PAPER, 'center', 700);
  const p = view.pilot;
  const rows = [
    ['SCORE', p.score.toLocaleString('en-US')],
    ['RINGS THREADED', `${p.ringsThreaded} / 96`],
    ['BEST CHAIN', `x${p.bestChain}`],
    ['RELICS THIS RUN', String(p.relicsTaken)],
    ['HULL / FUEL LEFT', `${Math.round(p.hull)}% / ${Math.round(p.fuel)}%`],
    ['MEDAL', e.medal],
  ];
  rows.forEach(([key, val], i) => {
    const y = 268 + i * 34;
    text(ctx, key, 380, y, 20, TEAL, 'left', 900, FONT_MONO);
    text(ctx, val, 900, y, 24, PAPER, 'right', 900, FONT_MONO);
  });
  text(ctx, 'ENTER fly again · C course map · ESC cover', VIEW_W / 2, 472, 20, GOLD, 'center', 900, FONT_MONO);
}

function drawPause(ctx) {
  panel(ctx, 440, 220, 400, 150, 20, 'rgba(8,10,38,0.92)', withAlpha(GOLD, 0.7));
  outlinedText(ctx, 'PAUSED', VIEW_W / 2, 272, 52, GOLD);
  text(ctx, 'P resume · R restart · ESC cover', VIEW_W / 2, 326, 19, PAPER, 'center', 800, FONT_MONO);
}

// ------------------------------------------------------------------- frame
export function renderFrame(ctx, view) {
  ctx.save();
  const shake = view.shake.offset();
  ctx.translate(shake.x, shake.y);

  drawSky(ctx, view);
  drawBossEye(ctx, view);
  drawFarMountains(ctx, view);
  drawSea(ctx, view);

  const dist = view.pilot.distanceM;
  const islands = [...view.run.scenery].sort((a, b) => b.z - a.z);
  for (const island of islands) drawIsland(ctx, view, island);
  drawClouds(ctx, view, false);
  drawRunway(ctx, view);

  // Rings, rocks and relics far-to-near so the next ring sits on top.
  const drawables = [];
  view.run.rings.forEach((ring, i) => drawables.push({ z: ring.z, kind: 'ring', obj: ring, isNext: i === view.nextRing }));
  view.run.rocks.forEach((rock) => drawables.push({ z: rock.z, kind: 'rock', obj: rock }));
  view.run.relics.forEach((relic) => drawables.push({ z: relic.z, kind: 'relic', obj: relic }));
  drawables.sort((a, b) => b.z - a.z);
  for (const d of drawables) {
    if (d.z - dist < -40 || d.z - dist > 1180) continue;
    if (d.kind === 'ring') drawRing(ctx, view, d.obj, d.isNext);
    else if (d.kind === 'rock') drawRock(ctx, view, d.obj);
    else drawRelic(ctx, view, d.obj);
  }

  drawClouds(ctx, view, true);
  view.particles.draw(ctx);
  drawAircraft(ctx, view);
  drawStormEdges(ctx, view);
  ctx.restore();

  drawHud(ctx, view);
  drawDashboard(ctx, view);
  drawBanner(ctx, view);

  if (view.screen === 'menu') drawCover(ctx, view);
  else if (view.screen === 'map') drawMap(ctx, view);
  else if (view.screen === 'codex') drawCodex(ctx, view);
  else if (view.screen === 'help') drawHelp(ctx, view);
  else if (view.screen === 'pause') drawPause(ctx);
  else if (view.screen === 'end') drawEnd(ctx, view);

  if (view.flash > 0) {
    ctx.fillStyle = `rgba(255,243,196,${clamp(view.flash, 0, 0.55)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  void lerp;
}
