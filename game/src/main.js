// WAKE THIEF main: screens, input, the fixed-step flight loop, ring/rock/
// relic/runway judgement, and deterministic screenshot presets (?shot=...).
// Every ring you thread steals a gust from the storm chasing you — spend
// gusts to dash, hoard them and the storm eats your tail.
// 48 courses · 12 sky-islands · 96 rings a run · 36 relics · 6 storm bosses.

import { buildRun, ALL_COURSES, RELICS, RINGS_PER_RUN } from './world.js';
import {
  newPilot, stepFlight, onRingThreaded, onRingMissed, onRockHit,
  onRelicTaken, gradeLanding, medalFor, GUST_CAP,
} from './flight.js';
import { Particles } from './particles.js';
import { Banner, Shake, HitStop, chainTitle } from './feel.js';
import { SoundBank } from './audio.js';
import { loadSave, recordFlight, recordRelic, collectionSummary } from './codex.js';
import { renderFrame, planePos, ringScreenPos, MENU_BUTTONS, VIEW_W, VIEW_H } from './render.js';
import { GOLD, TEAL, EMBER, PAPER, clamp, lerp } from './palette.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);

const save = loadSave();
const sound = new SoundBank();
const particles = new Particles();
const banner = new Banner();
const shake = new Shake();
const hitStop = new HitStop();

const view = {
  screen: 'menu',
  time: 0,
  pilot: newPilot(),
  run: buildRun(0, seed),
  nextRing: 0,
  selected: 0,
  courses: ALL_COURSES,
  save,
  summary: collectionSummary(save),
  banner,
  particles,
  shake,
  bossLeg: false,
  end: null,
  flash: 0,
  shot,
};

const keys = new Set();
let mouse = { x: VIEW_W / 2, y: VIEW_H / 2, active: false, seenAt: -9 };
let dashQueued = false;
let stallBeepT = 0;
let thunderT = 6;
let recorded = false;

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  canvas.style.position = 'fixed';
  canvas.style.left = `${Math.floor((innerWidth - VIEW_W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((innerHeight - VIEW_H * scale) / 2)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function say(message) { statusEl.textContent = message; }

function startCourse(courseIndex) {
  view.run = buildRun(courseIndex, seed);
  view.pilot = newPilot();
  view.nextRing = 0;
  view.bossLeg = false;
  view.end = null;
  view.flash = 0;
  recorded = false;
  particles.list = [];
  view.screen = 'play';
  const info = view.run.info;
  banner.show(info.title.toUpperCase(),
    info.boss ? `STORM BOSS AT RING 65: ${info.boss.name}` : 'THREAD RINGS · STEAL GUSTS · OUTRUN THE STORM',
    GOLD, 2.2);
  say(`Flying ${info.title}. Thread rings to steal gusts; spend two gusts to dash.`);
}

function ringOffsetX(ring) {
  const boss = view.run.info.boss;
  if (ring.bossLeg && boss) return Math.sin(view.time * 1.15 + ring.swayPhase) * boss.swayAmp * 0.32;
  return Math.sin(view.time * 0.7 + ring.swayPhase) * view.run.info.sway * 0.35;
}

function finishRun(grade, note, landed) {
  const medal = landed ? medalFor(view.pilot, view.run.info) : '—';
  view.end = { grade, note, landed, medal };
  view.screen = 'end';
  if (!recorded && !shot) {
    recordFlight(save, view.run.info.index, view.pilot, medal, landed);
    view.summary = collectionSummary(save);
    recorded = true;
  }
  sound.landed(landed);
  sound.quiet();
  say(`${grade}. ${note}`);
}

function judgeCrossings(prevDist, newDist) {
  const pilot = view.pilot;
  const run = view.run;

  while (view.nextRing < run.rings.length && run.rings[view.nextRing].z <= newDist) {
    const ring = run.rings[view.nextRing];
    if (ring.z > prevDist - 2) {
      const dx = pilot.x - (ring.x + ringOffsetX(ring));
      const dy = pilot.y - ring.y;
      const off = Math.hypot(dx, dy);
      const pos = planePos(view);
      if (off <= ring.radius) {
        ring.state = 'threaded';
        const centred = off <= ring.radius * 0.38;
        const result = onRingThreaded(pilot, centred);
        particles.ringBurst(pos.x, pos.y - 30, centred ? 120 : 92);
        sound.ring(pilot.chain, centred);
        if (centred) hitStop.freeze(0.05);
        const title = chainTitle(pilot.chain);
        banner.show(
          centred ? 'DEAD CENTRE — GUST STOLEN' : 'GUST STOLEN +1',
          `CHAIN x${pilot.chain}${title ? ` · ${title}` : ''} · STORM +${centred ? 14 : 9}m${result.gained ? '' : ' · GUSTS FULL!'}`,
          centred ? TEAL : GOLD, 1.15);
        if (pilot.gusts > 4 && pilot.chain % 6 === 0) {
          banner.show('HOARDING FEEDS THE STORM', 'SPEND GUSTS — SPACE TO DASH', EMBER, 1.2);
        }
      } else {
        ring.state = 'missed';
        const result = onRingMissed(pilot);
        shake.kick(0.55);
        sound.miss();
        banner.show('RING MISSED — STORM −38m',
          result.lostChain >= 4 ? `CHAIN x${result.lostChain} DIES` : 'THE STORM TAKES A BITE',
          EMBER, 1.25);
      }
    }
    view.nextRing += 1;
    if (view.nextRing === RINGS_PER_RUN - 32 && run.info.boss) {
      view.bossLeg = true;
      banner.show(run.info.boss.name, run.info.boss.roar.toUpperCase(), EMBER, 2.4);
      sound.thunder();
      view.flash = 0.4;
      shake.kick(0.8);
    }
    if (view.nextRing === RINGS_PER_RUN) {
      banner.show('ALL 96 RINGS DONE', 'RUNWAY AHEAD — LOW, CENTRED, UNDER 104 KT', TEAL, 2.2);
    }
  }

  for (const rock of run.rocks) {
    if (rock.hit || rock.z <= prevDist || rock.z > newDist) continue;
    if (Math.hypot(pilot.x - rock.x, pilot.y - rock.y) < rock.r + 6) {
      rock.hit = true;
      onRockHit(pilot);
      shake.kick(1);
      const pos = planePos(view);
      particles.sparks(pos.x, pos.y);
      sound.rockHit();
      banner.show('ROCK STRIKE — HULL −16', 'CHAIN DIES · STORM −18m', EMBER, 1.3);
    }
  }

  for (const relic of run.relics) {
    if (relic.taken || relic.z <= prevDist || relic.z > newDist) continue;
    if (Math.hypot(pilot.x - relic.x, pilot.y - relic.y) < 18) {
      relic.taken = true;
      onRelicTaken(pilot);
      const pos = planePos(view);
      particles.relicGlow(pos.x, pos.y - 40);
      sound.relic();
      const isNew = !shot && recordRelic(save, relic.relicId);
      view.summary = collectionSummary(save);
      banner.show('RELIC STOLEN BACK', `${RELICS[relic.relicId].name.toUpperCase()}${isNew ? ' · NEW IN CODEX' : ''} · +750`,
        GOLD, 1.8);
    }
  }

  if (prevDist < run.runwayZ && newDist >= run.runwayZ && view.screen === 'play') {
    const verdict = gradeLanding(pilot, pilot.x);
    if (verdict.landed) {
      pilot.score += 1000 + Math.round(pilot.hull) * 5 + Math.round(Math.max(0, pilot.stormM));
      const pos = planePos(view);
      particles.landingDust(pos.x, pos.y + 90);
    } else {
      shake.kick(1);
    }
    finishRun(verdict.grade, verdict.note, verdict.landed);
  }
}

function readInput() {
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  let bank = (right ? 1 : 0) - (left ? 1 : 0);
  let pitch = (up ? 1 : 0) - (down ? 1 : 0);
  if (mouse.active && view.time - mouse.seenAt < 4 && bank === 0 && pitch === 0) {
    bank = clamp((mouse.x - VIEW_W / 2) / 330, -1, 1);
    pitch = clamp((VIEW_H * 0.46 - mouse.y) / 240, -1, 1);
    if (Math.abs(bank) < 0.08) bank = 0;
    if (Math.abs(pitch) < 0.08) pitch = 0;
  }
  const throttleDelta = (keys.has('shift') ? 1 : 0) - (keys.has('control') ? 1 : 0);
  const dash = dashQueued;
  dashQueued = false;
  return { bank, pitch, throttleDelta, dash };
}

// Menu / map / codex backdrop: the Gustling flies herself through the rings.
function autopilot(dt) {
  const pilot = view.pilot;
  const ring = view.run.rings[Math.min(view.nextRing, view.run.rings.length - 1)];
  const prev = pilot.distanceM;
  pilot.distanceM += 96 * dt;
  pilot.bank = lerp(pilot.bank, clamp((ring.x - pilot.x) / 42, -0.8, 0.8), dt * 2.2);
  pilot.pitch = lerp(pilot.pitch, clamp((ring.y - pilot.y) / 30, -0.7, 0.7), dt * 2.2);
  pilot.x = lerp(pilot.x, ring.x, dt * 1.15);
  pilot.y = lerp(pilot.y, ring.y, dt * 1.15);
  pilot.speedKt = lerp(pilot.speedKt, 126, dt);
  pilot.altitudeFt = 1240 + pilot.y * 22;
  pilot.heading = 87 + pilot.bank * 16;
  pilot.throttle = 0.66;
  pilot.stormM = 386 + Math.sin(view.time * 0.4) * 26;
  pilot.gusts = 3;
  while (view.nextRing < view.run.rings.length && view.run.rings[view.nextRing].z <= pilot.distanceM) {
    view.run.rings[view.nextRing].state = 'threaded';
    view.nextRing += 1;
  }
  if (pilot.distanceM > view.run.rings[22].z || prev > pilot.distanceM) {
    view.run = buildRun(view.selected, seed);
    view.nextRing = 0;
    view.pilot = newPilot();
    view.pilot.distanceM = 120;
  }
  const pos = planePos(view);
  if (Math.random() < 0.75) particles.contrail(pos.x - 74, pos.y + 58, pilot.bank);
  if (Math.random() < 0.75) particles.contrail(pos.x + 74, pos.y + 58, pilot.bank);
}

function updatePlay(dt) {
  const pilot = view.pilot;
  const prevDist = pilot.distanceM;
  const weather = {
    wind: view.run.info.wind,
    phase: view.run.info.index * 1.37,
    bossLeg: view.bossLeg,
    bossPull: view.run.info.boss ? view.run.info.boss.pull : 0,
  };
  const events = stepFlight(pilot, readInput(), dt, weather);
  for (const event of events) {
    if (event === 'dash') {
      sound.dash();
      banner.show('DASH — GUSTS SPENT', `STORM +42m · ${pilot.gusts} GUSTS LEFT`, TEAL, 1.0);
      shake.kick(0.4);
    } else if (event === 'dash-denied') {
      sound.dashDenied();
      banner.show('NO GUSTS TO SPEND', 'THREAD A RING TO STEAL ONE', EMBER, 0.9);
    } else if (event === 'stall' && view.time > stallBeepT) {
      stallBeepT = view.time + 0.85;
      sound.stallWarning();
    }
  }
  judgeCrossings(prevDist, pilot.distanceM);

  const pos = planePos(view);
  particles.contrail(pos.x - 74, pos.y + 58, pilot.bank);
  particles.contrail(pos.x + 74, pos.y + 58, pilot.bank);
  if (pilot.dashT > 0) for (let i = 0; i < 5; i++) particles.gustStream(pos.x, pos.y);
  const closeness = clamp(1 - pilot.stormM / 430, 0, 1);
  if (closeness > 0.35 && Math.random() < closeness) particles.stormSpray(VIEW_W, VIEW_H, closeness);
  if (view.bossLeg) {
    thunderT -= dt;
    if (thunderT <= 0) {
      thunderT = 4 + Math.random() * 5;
      sound.thunder();
      view.flash = Math.max(view.flash, 0.32);
    }
  }

  if (view.screen === 'play' && pilot.stormM <= 0) {
    finishRun('THE STORM ATE YOUR TAIL', 'Hoarded gusts, missed rings — the wake closes over you.', false);
  } else if (view.screen === 'play' && pilot.hull <= 0) {
    finishRun('AIRFRAME GONE', 'Too many rocks. The lagoon keeps the wreck.', false);
  } else if (view.screen === 'play' && pilot.fuel <= 0 && pilot.speedKt < 64) {
    finishRun('DEAD-STICK DITCHING', 'Dry tanks and no height to trade. Splash.', false);
  }
  sound.flight(pilot.throttle, pilot.speedKt, pilot.stormM, pilot.dashT > 0);
  sound.music(dt, closeness);
}

function update(dt) {
  view.time += dt;
  view.flash = Math.max(0, view.flash - dt * 1.8);
  banner.step(dt);
  shake.step(dt);
  particles.step(dt);
  if (view.screen === 'play') updatePlay(dt);
  else if (view.screen !== 'pause' && view.screen !== 'end') {
    autopilot(dt);
    sound.music(dt, 0.25);
  }
}

// ------------------------------------------------------------ screenshot mode
// Deterministic frozen frames for screenshots/: real renders of this code,
// aircraft + lit instruments + ALT/SPD/HDG HUD in every frame.
function setupShot(name) {
  const pilot = view.pilot;
  if (name === 'start') {
    view.screen = 'menu';
    view.time = 4.2;
    pilot.distanceM = 140;
    pilot.x = -17;
    pilot.speedKt = 128;
    pilot.altitudeFt = 1240;
    pilot.heading = 87;
    pilot.gusts = 3;
    pilot.stormM = 402;
    pilot.score = 0;
    view.nextRing = 0;
  } else if (name === 'play') {
    view.run = buildRun(5, seed);
    view.screen = 'play';
    view.time = 31.6;
    const ring = view.run.rings[23];
    pilot.distanceM = ring.z - 158;
    pilot.x = ring.x - 7;
    pilot.y = ring.y + 3;
    pilot.bank = -0.38;
    pilot.pitch = 0.22;
    pilot.speedKt = 142;
    pilot.throttle = 0.78;
    pilot.altitudeFt = 1318;
    pilot.heading = 94;
    pilot.gusts = 6;
    pilot.chain = 12;
    pilot.bestChain = 12;
    pilot.ringsThreaded = 23;
    pilot.score = 8420;
    pilot.stormM = 214;
    pilot.fuel = 81;
    pilot.hull = 92;
    view.run.rings.forEach((r, i) => { if (i < 23) r.state = i === 17 ? 'missed' : 'threaded'; });
    view.nextRing = 23;
    banner.show('GUST STOLEN +1', 'CHAIN x12 · TAILWIND THIEF · STORM +9m', GOLD, 1.4);
    banner.t = 1.1; banner.scale = 1;
    const pos = planePos(view);
    particles.ringBurst(pos.x, pos.y - 34, 118);
    for (let i = 0; i < 26; i++) particles.contrail(pos.x - 74 + i * 2, pos.y + 62 + i * 3, pilot.bank);
    for (let i = 0; i < 26; i++) particles.contrail(pos.x + 74 - i * 2, pos.y + 62 + i * 3, pilot.bank);
  } else if (name === 'boss') {
    view.run = buildRun(7, seed);
    view.screen = 'play';
    view.time = 88.4;
    view.bossLeg = true;
    const ring = view.run.rings[70];
    pilot.distanceM = ring.z - 176;
    pilot.x = ring.x + 9;
    pilot.y = ring.y - 4;
    pilot.bank = 0.44;
    pilot.pitch = -0.12;
    pilot.speedKt = 151;
    pilot.throttle = 0.88;
    pilot.altitudeFt = 1386;
    pilot.heading = 112;
    pilot.gusts = 5;
    pilot.chain = 18;
    pilot.bestChain = 21;
    pilot.ringsThreaded = 68;
    pilot.score = 21460;
    pilot.stormM = 96;
    pilot.fuel = 57;
    pilot.hull = 76;
    view.run.rings.forEach((r, i) => { if (i < 70) r.state = i % 13 === 6 ? 'missed' : 'threaded'; });
    view.nextRing = 70;
    view.flash = 0.10;
    banner.show('VEXA THE WAKE-EATER', 'STORM BOSS — SPEND GUSTS OR BE EATEN', EMBER, 1.6);
    banner.t = 1.25; banner.scale = 1;
    const pos = planePos(view);
    for (let i = 0; i < 30; i++) particles.stormSpray(VIEW_W, VIEW_H, 0.9);
    for (let i = 0; i < 20; i++) particles.contrail(pos.x - 74, pos.y + 62 + i * 4, pilot.bank);
    for (let i = 0; i < 20; i++) particles.contrail(pos.x + 74, pos.y + 62 + i * 4, pilot.bank);
  } else if (name === 'end') {
    view.run = buildRun(0, seed);
    view.screen = 'play';
    view.time = 142.8;
    pilot.distanceM = view.run.runwayZ - 185;
    pilot.x = 10;
    pilot.y = -27;
    pilot.bank = 0.08;
    pilot.pitch = -0.18;
    pilot.speedKt = 88;
    pilot.throttle = 0.34;
    pilot.altitudeFt = 436;
    pilot.heading = 90;
    pilot.gusts = 2;
    pilot.chain = 9;
    pilot.bestChain = 24;
    pilot.ringsThreaded = 89;
    pilot.score = 28740;
    pilot.stormM = 318;
    pilot.fuel = 34;
    pilot.hull = 88;
    view.run.rings.forEach((r) => { r.state = 'threaded'; });
    view.nextRing = RINGS_PER_RUN;
    banner.show('RUNWAY IN SIGHT', '89/96 RINGS · LOW, CENTRED, 88 KT — LAND HER SOFT', TEAL, 1.6);
    banner.t = 1.3; banner.scale = 1;
    const pos = planePos(view);
    for (let i = 0; i < 18; i++) particles.contrail(pos.x - 74, pos.y + 62 + i * 4, pilot.bank);
    for (let i = 0; i < 18; i++) particles.contrail(pos.x + 74, pos.y + 62 + i * 4, pilot.bank);
  }
  // Let seeded particles settle into the frozen frame.
  for (let i = 0; i < 14; i++) particles.step(1 / 60);
  say(`WAKE THIEF screenshot preset ${name}`);
}

// ------------------------------------------------------------------- input
function toViewCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW_W,
    y: (event.clientY - rect.top) / rect.height * VIEW_H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toViewCoords(event);
  mouse = { x: p.x, y: p.y, active: true, seenAt: view.time };
});

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  const p = toViewCoords(event);
  if (view.screen === 'menu') {
    for (const btn of MENU_BUTTONS) {
      if (p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h) {
        sound.uiClick();
        startCourse(view.selected);
        return;
      }
    }
    startCourse(view.selected);
  } else if (view.screen === 'play') {
    dashQueued = true;
  } else if (view.screen === 'map') {
    for (let island = 0; island < 12; island++) {
      const col = island % 4, row = Math.floor(island / 4);
      const x = 100 + col * 278, y = 152 + row * 128;
      for (let slot = 0; slot < 4; slot++) {
        const cy = y + 46 + slot * 18;
        if (p.x >= x && p.x <= x + 262 && p.y >= cy - 9 && p.y <= cy + 9) {
          view.selected = island * 4 + slot;
          sound.uiClick();
          startCourse(view.selected);
          return;
        }
      }
    }
  } else if (view.screen === 'end') {
    startCourse(view.run.info.index);
  }
});

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  sound.unlock();
  keys.add(key);
  if (key === ' ') {
    if (view.screen === 'play') dashQueued = true;
    else if (view.screen === 'menu') startCourse(view.selected);
    return;
  }
  if (key === 'm') { sound.setMuted(!sound.muted); banner.show(sound.muted ? 'MUTED' : 'SOUND ON', '', PAPER, 0.8); return; }

  if (view.screen === 'menu') {
    if (key === 'enter') startCourse(view.selected);
    else if (key === 'c') { view.screen = 'map'; sound.uiClick(); }
    else if (key === 'x') { view.screen = 'codex'; view.summary = collectionSummary(save); sound.uiClick(); }
    else if (key === 'h') view.screen = 'help';
  } else if (view.screen === 'map') {
    if (key === 'arrowright' || key === 'd') view.selected = Math.min(47, view.selected + 1);
    else if (key === 'arrowleft' || key === 'a') view.selected = Math.max(0, view.selected - 1);
    else if (key === 'arrowdown' || key === 's') view.selected = Math.min(47, view.selected + 4);
    else if (key === 'arrowup' || key === 'w') view.selected = Math.max(0, view.selected - 4);
    else if (key === 'enter') startCourse(view.selected);
    else if (key === 'escape') view.screen = 'menu';
    if (key.startsWith('arrow')) {
      view.run = buildRun(view.selected, seed);
      view.nextRing = 0;
      view.pilot = newPilot();
      view.pilot.distanceM = 120;
    }
  } else if (view.screen === 'codex' || view.screen === 'help') {
    if (key === 'escape' || key === 'x' || key === 'h' || key === 'enter') view.screen = 'menu';
  } else if (view.screen === 'play') {
    if (key === 'p' || key === 'escape') { view.screen = 'pause'; sound.quiet(); }
    else if (key === 'r') startCourse(view.run.info.index);
  } else if (view.screen === 'pause') {
    if (key === 'p' || key === 'enter') view.screen = 'play';
    else if (key === 'r') startCourse(view.run.info.index);
    else if (key === 'escape') { view.screen = 'menu'; view.run = buildRun(view.selected, seed); view.pilot = newPilot(); view.pilot.distanceM = 120; view.nextRing = 0; }
  } else if (view.screen === 'end') {
    if (key === 'enter' || key === 'r') startCourse(view.run.info.index);
    else if (key === 'c') view.screen = 'map';
    else if (key === 'escape') { view.screen = 'menu'; view.run = buildRun(view.selected, seed); view.pilot = newPilot(); view.pilot.distanceM = 120; view.nextRing = 0; }
  }
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

// -------------------------------------------------------------------- loop
if (shot) setupShot(shot);
else view.pilot.distanceM = 120;

let last = performance.now();
function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(rawDt * hitStop.timeScale(rawDt));
  renderFrame(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

void GUST_CAP; void ringScreenPos;
