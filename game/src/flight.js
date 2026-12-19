// WAKE THIEF flight model: pure numbers, no drawing. Bank to turn, pitch to
// climb, throttle to run. The storm is a distance in metres behind your tail;
// threaded rings steal gusts, gusts buy dash, hoarded gusts feed the storm.

import { clamp, lerp } from './palette.js';

export const GUST_CAP = 9;
export const DASH_COST = 2;
export const STORM_START = 370;

export function newPilot() {
  return {
    x: 0,          // lateral offset from course centreline, metres
    y: 0,          // vertical offset from ring line, metres
    bank: 0,       // -1..1 roll
    pitch: 0,      // -1..1 climb input smoothed
    throttle: 0.62,
    speedKt: 118,  // knots on the gauge
    heading: 87,   // degrees
    altitudeFt: 1240,
    gusts: 3,
    chain: 0,
    bestChain: 0,
    score: 0,
    hull: 100,
    fuel: 100,
    stormM: STORM_START,
    dashT: 0,      // seconds of dash remaining
    shake: 0,
    stalled: false,
    distanceM: 0,
    ringsThreaded: 0,
    ringsMissed: 0,
    relicsTaken: 0,
    timeS: 0,
  };
}

// World speed in metres/second derived from the knot gauge.
export function worldSpeed(pilot) {
  return pilot.speedKt * 0.92 + (pilot.dashT > 0 ? 46 : 0);
}

// One fixed step of flight. input: {bank, pitch, throttleDelta, dash}.
// events collects strings the caller turns into banners, sound and particles.
export function stepFlight(pilot, input, dt, weather) {
  const events = [];
  pilot.timeS += dt;

  // Controls answer at every speed, but a slow wing answers softly.
  const authority = clamp(pilot.speedKt / 120, 0.45, 1.25);
  pilot.bank = lerp(pilot.bank, clamp(input.bank, -1, 1), 1 - Math.exp(-6 * dt));
  pilot.pitch = lerp(pilot.pitch, clamp(input.pitch, -1, 1), 1 - Math.exp(-5 * dt));
  pilot.throttle = clamp(pilot.throttle + input.throttleDelta * dt * 0.55, 0.12, 1);

  // Throttle sets the speed the wing settles at; climbing bleeds it, diving
  // buys it back. Dash is a stolen-gust shove on top.
  const settleKt = 58 + pilot.throttle * 112 - pilot.pitch * 16;
  pilot.speedKt = lerp(pilot.speedKt, settleKt, 1 - Math.exp(-0.55 * dt));
  pilot.stalled = pilot.speedKt < 66 && pilot.pitch > 0.25;
  if (pilot.stalled) events.push('stall');

  const windPush = weather.wind * Math.sin(pilot.timeS * 0.35 + weather.phase) * 3.2;
  pilot.x += (pilot.bank * 34 * authority + windPush) * dt;
  pilot.y += pilot.pitch * 24 * authority * dt - (pilot.stalled ? 15 * dt : 0);
  pilot.x = clamp(pilot.x, -88, 88);
  pilot.y = clamp(pilot.y, -52, 58);
  pilot.heading = (pilot.heading + pilot.bank * 14 * dt + 360) % 360;
  pilot.altitudeFt = clamp(1240 + pilot.y * 22 + Math.sin(pilot.timeS * 0.8) * 6, 240, 4200);

  // Fuel turns throttle into a decision: full power is fast and thirsty.
  pilot.fuel = clamp(pilot.fuel - dt * (0.26 + pilot.throttle * pilot.throttle * 1.0), 0, 100);
  if (pilot.fuel <= 0) pilot.throttle = Math.min(pilot.throttle, 0.3);

  if (input.dash && pilot.gusts >= DASH_COST && pilot.dashT <= 0) {
    pilot.gusts -= DASH_COST;
    pilot.dashT = 1.15;
    pilot.stormM += 42;
    pilot.shake = Math.max(pilot.shake, 0.35);
    events.push('dash');
  } else if (input.dash && pilot.gusts < DASH_COST) {
    events.push('dash-denied');
  }
  pilot.dashT = Math.max(0, pilot.dashT - dt);
  pilot.shake = Math.max(0, pilot.shake - dt * 1.6);
  pilot.distanceM += worldSpeed(pilot) * dt;

  // The storm: it closes on its own, faster the more gusts you hoard, faster
  // still on a boss leg; raw speed is the only honest way to hold it off.
  const hoard = Math.max(0, pilot.gusts - 4) * 2.3;
  const bossPull = weather.bossLeg ? weather.bossPull : 0;
  const closing = 4.6 + hoard + bossPull - (pilot.speedKt - 118) * 0.045 - (pilot.dashT > 0 ? 26 : 0);
  pilot.stormM = Math.min(540, pilot.stormM - closing * dt);
  return events;
}

// Threading a ring: steal a gust, grow the chain, push the storm back.
// Dead-centre threads pay double score and an extra metre of breathing room.
export function onRingThreaded(pilot, centred) {
  pilot.chain += 1;
  pilot.bestChain = Math.max(pilot.bestChain, pilot.chain);
  pilot.ringsThreaded += 1;
  const gained = pilot.gusts < GUST_CAP ? 1 : 0;
  pilot.gusts = Math.min(GUST_CAP, pilot.gusts + 1);
  pilot.stormM += centred ? 14 : 9;
  pilot.fuel = clamp(pilot.fuel + 0.5, 0, 100);
  const points = (centred ? 200 : 100) + pilot.chain * 10;
  pilot.score += points;
  return { gained, points, centred };
}

// Missing a ring: the chain dies and the storm takes a bite of your tail.
export function onRingMissed(pilot) {
  const lostChain = pilot.chain;
  pilot.chain = 0;
  pilot.ringsMissed += 1;
  pilot.stormM -= 38;
  pilot.shake = Math.max(pilot.shake, 0.5);
  return { lostChain };
}

export function onRockHit(pilot) {
  pilot.hull = clamp(pilot.hull - 16, 0, 100);
  pilot.speedKt = Math.max(62, pilot.speedKt - 26);
  pilot.chain = 0;
  pilot.shake = 1;
  pilot.stormM -= 18;
}

export function onRelicTaken(pilot) {
  pilot.relicsTaken += 1;
  pilot.score += 750;
  pilot.gusts = Math.min(GUST_CAP, pilot.gusts + 2);
  pilot.hull = clamp(pilot.hull + 8, 0, 100);
}

// Landing grade once the runway threshold crosses under the nose.
export function gradeLanding(pilot, lateralM) {
  const soft = pilot.speedKt < 104;
  const centred = Math.abs(lateralM) < 13;
  const low = pilot.y < -18;
  if (!low) return { landed: false, grade: 'FLEW OVER THE STRIP', note: 'Too high — the storm keeps the change.' };
  if (!centred) return { landed: false, grade: 'OFF THE STRIP', note: 'Wheels in the lagoon. The gulls applaud.' };
  if (!soft) return { landed: true, grade: 'HARD ARRIVAL', note: 'Down, loud, and mostly in one piece.' };
  if (Math.abs(lateralM) < 5 && pilot.speedKt < 92) {
    return { landed: true, grade: 'GOLDEN TOUCHDOWN', note: 'You landed like you owned the weather.' };
  }
  return { landed: true, grade: 'CLEAN LANDING', note: 'The storm breaks on the headland behind you.' };
}

export function medalFor(pilot, info) {
  if (pilot.ringsThreaded >= 90 && pilot.hull > 60) return 'GOLD';
  if (pilot.ringsThreaded >= 74) return 'SILVER';
  if (pilot.ringsThreaded >= 52) return 'BRONZE';
  return '—';
}
