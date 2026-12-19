// WAKE THIEF world data: the scale on the cover is the scale in the code.
// 12 sky-islands x 4 courses = 48 courses; every run threads 96 rings;
// 36 named relics (3 per island) wait off the racing line; 6 storm bosses
// guard the last third of every eighth course. All of it is generated here
// from seeds, so a course flies the same way every time you return to it.

export const ISLAND_COUNT = 12;
export const COURSES_PER_ISLAND = 4;
export const COURSE_COUNT = ISLAND_COUNT * COURSES_PER_ISLAND; // 48 courses
export const RINGS_PER_RUN = 96;                               // 96 rings a run
export const RELIC_COUNT = 36;                                 // 36 relics
export const BOSS_COUNT = 6;                                   // 6 storm bosses
export const SCALE_LINE = '48 COURSES · 12 SKY-ISLANDS · 96 RINGS A RUN · 36 RELICS · 6 STORM BOSSES';
export const MECHANISM_LINE = 'Every ring you thread steals a gust from the storm chasing you — spend gusts to dash, hoard them and the storm eats your tail.';

export const ISLANDS = [
  { name: 'Gullspire', trait: 'training thermals, kind winds', wind: 0.0 },
  { name: 'Tideglass', trait: 'glass sea, mirror dawn', wind: 0.4 },
  { name: 'Emberfall', trait: 'ash updrafts off the caldera', wind: 0.8 },
  { name: 'Verdigris', trait: 'copper roofs, green lagoons', wind: 0.6 },
  { name: 'Moonquay', trait: 'tide bells and night markets', wind: 1.0 },
  { name: 'Saltspire', trait: 'white cliffs, hard crosswind', wind: 1.4 },
  { name: 'Cinderwick', trait: 'forge smoke, rising heat', wind: 1.2 },
  { name: 'Lagoon of Teeth', trait: 'reef rocks in the lane', wind: 1.6 },
  { name: 'Violet Shoals', trait: 'storm light, long shadows', wind: 1.8 },
  { name: 'The Long Dusk', trait: 'sun never quite sets', wind: 2.0 },
  { name: 'Wraithwater', trait: 'fog banks hide the rings', wind: 2.2 },
  { name: 'Stormheart', trait: 'the eye itself, gold and black', wind: 2.6 },
];

const COURSE_KINDS = [
  { kind: 'Dawn Run', blurb: 'wide rings, learn the line', ringRadius: 16, rockRate: 0.10, sway: 0 },
  { kind: 'Ring Chain', blurb: 'tight rings, chain or starve', ringRadius: 13.5, rockRate: 0.16, sway: 2 },
  { kind: 'Storm Gate', blurb: 'crosswind shoves you off line', ringRadius: 14.5, rockRate: 0.22, sway: 4 },
  { kind: 'Relic Dive', blurb: 'relics off line, rocks on it', ringRadius: 14, rockRate: 0.28, sway: 3 },
];

// Six named storm bosses. Each guards courses 8, 16, 24, 32, 40 and 48:
// during the final 32 rings the boss sways the ring line, throws lightning
// rocks into the lane and pulls the storm wall in faster.
export const BOSSES = [
  { name: 'VEXA THE WAKE-EATER', course: 7, pull: 1.5, swayAmp: 10, roar: 'She eats the wind behind you.' },
  { name: 'OLD MAN CUMULUS', course: 15, pull: 1.9, swayAmp: 13, roar: 'His beard is a weather front.' },
  { name: 'THE GILDED SQUALL', course: 23, pull: 2.3, swayAmp: 16, roar: 'It rains coins, then it rains teeth.' },
  { name: 'MOTHER OF HEADWINDS', course: 31, pull: 2.7, swayAmp: 19, roar: 'Every gust you hoard calls her name.' },
  { name: 'THE LANTERN EATER', course: 39, pull: 3.1, swayAmp: 22, roar: 'It swallows lighthouse beams whole.' },
  { name: 'STORMHEART ITSELF', course: 47, pull: 3.6, swayAmp: 26, roar: 'The eye has been watching you steal.' },
];

export function bossForCourse(courseIndex) {
  return BOSSES.find((b) => b.course === courseIndex) || null;
}

// 36 relics: three per island, named in the codex, placed off the ring line
// so collecting one is a deliberate detour while the storm closes in.
const RELIC_NAMES = [
  'Brass Gull', 'First Thermal', 'Widow’s Compass', 'Tideglass Lens', 'Mirror Oar', 'Drowned Bell',
  'Ember Heart', 'Ash Violin', 'Caldera Key', 'Verdigris Crown', 'Lagoon Pearl', 'Copper Kite',
  'Moonquay Lantern', 'Tide Ledger', 'Night Market Coin', 'Saltspire Tooth', 'Cliff Anvil', 'White Rope',
  'Cinderwick Hammer', 'Forge Feather', 'Smoke Bottle', 'Reef Crown', 'Sharkglass Knife', 'Tooth Chart',
  'Violet Hourglass', 'Shoal Lantern', 'Long Shadow Map', 'Dusk Sundial', 'Amber Horizon', 'Last Sun Coin',
  'Wraithwater Veil', 'Fog Bell', 'Ghost Manifest', 'Stormheart Seed', 'Eye of the Wake', 'Thief’s Halo',
];

export const RELICS = RELIC_NAMES.map((name, i) => ({
  id: i,
  name,
  island: Math.floor(i / 3),
  slot: i % 3,
  lore: `Stolen back from the storm over ${ISLANDS[Math.floor(i / 3)].name}.`,
}));

// Deterministic seeded RNG (mulberry32): same course, same sky, every visit.
export function seededRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function courseInfo(courseIndex) {
  const island = Math.floor(courseIndex / COURSES_PER_ISLAND);
  const slot = courseIndex % COURSES_PER_ISLAND;
  const kind = COURSE_KINDS[slot];
  const boss = bossForCourse(courseIndex);
  return {
    index: courseIndex,
    island,
    slot,
    islandName: ISLANDS[island].name,
    trait: ISLANDS[island].trait,
    wind: ISLANDS[island].wind + slot * 0.35,
    kind: kind.kind,
    blurb: kind.blurb,
    ringRadius: kind.ringRadius - island * 0.18,
    rockRate: kind.rockRate + island * 0.012,
    sway: kind.sway + island * 0.4,
    boss,
    title: `${ISLANDS[island].name} — ${kind.kind}`,
    parSeconds: 150 - island * 3 - slot * 4,
  };
}

export const ALL_COURSES = Array.from({ length: COURSE_COUNT }, (_, i) => courseInfo(i));

// Build one run: 96 rings on a seeded wandering line, floating rocks between
// them, the island's 3 relics parked off-line, and a runway after ring 96.
// Ring spacing tightens as the storm learns your name.
export function buildRun(courseIndex, seed = 1) {
  const info = courseInfo(courseIndex);
  const rng = seededRng(1000 + courseIndex * 7919 + seed * 131);
  const rings = [];
  let x = 0, y = 0, z = 420;
  for (let i = 0; i < RINGS_PER_RUN; i++) {
    const bossLeg = info.boss && i >= RINGS_PER_RUN - 32;
    const wander = 26 + info.island * 2.2 + (bossLeg ? 10 : 0);
    x = clampNum(x + (rng() * 2 - 1) * wander, -58, 58);
    y = clampNum(y + (rng() * 2 - 1) * 17, -34, 38);
    if (i < 3) { x *= i / 3; y *= i / 3; } // gentle opening line
    rings.push({
      i, x, y, z,
      radius: info.ringRadius * (bossLeg ? 0.92 : 1),
      bossLeg: !!bossLeg,
      state: 'pending', // pending | threaded | missed
      swayPhase: rng() * Math.PI * 2,
    });
    z += 178 - Math.min(28, i * 0.3) + rng() * 26;
  }
  const rocks = [];
  for (let i = 2; i < RINGS_PER_RUN - 1; i++) {
    if (rng() < info.rockRate) {
      const a = rings[i], b = rings[i + 1];
      rocks.push({
        x: (a.x + b.x) / 2 + (rng() * 2 - 1) * 30,
        y: (a.y + b.y) / 2 + (rng() * 2 - 1) * 20,
        z: (a.z + b.z) / 2,
        r: 7 + rng() * 8,
        spin: rng() * Math.PI * 2,
        hit: false,
      });
    }
  }
  const relics = [0, 1, 2].map((slot) => {
    const anchor = rings[18 + slot * 28];
    const side = slot % 2 === 0 ? 1 : -1;
    return {
      relicId: info.island * 3 + slot,
      x: clampNum(anchor.x + side * (34 + rng() * 14), -78, 78),
      y: anchor.y + (rng() * 2 - 1) * 16,
      z: anchor.z + 70,
      taken: false,
    };
  });
  // Scenery islands strung along the course, well clear of the lane.
  const scenery = [];
  for (let zz = 300; zz < z + 1600; zz += 330 + rng() * 260) {
    const side = rng() < 0.5 ? -1 : 1;
    scenery.push({
      x: side * (155 + rng() * 215),
      z: zz,
      w: 80 + rng() * 120,
      h: 38 + rng() * 78,
      seed: Math.floor(rng() * 1e9),
      lighthouse: rng() < 0.3,
    });
  }
  return {
    info, rings, rocks, relics, scenery,
    runwayZ: z + 520,
    totalZ: z + 520,
  };
}

function clampNum(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
