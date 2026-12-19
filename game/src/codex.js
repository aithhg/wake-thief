// WAKE THIEF codex and save file: course medals, the 36-relic collection and
// best chains persist in localStorage. The codex screen itself is drawn in
// render.js from the data shaped here.

import { ALL_COURSES, RELICS, BOSSES, COURSE_COUNT } from './world.js';

const SAVE_KEY = 'wake-thief-save-v1';

export function loadSave() {
  const fresh = { medals: {}, bestScore: {}, relics: [], bestChain: 0, flights: 0, landings: 0 };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    return { ...fresh, ...parsed };
  } catch {
    return fresh;
  }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: fly anyway */ }
}

export function recordFlight(save, courseIndex, pilot, medal, landed) {
  save.flights += 1;
  if (landed) save.landings += 1;
  save.bestChain = Math.max(save.bestChain, pilot.bestChain);
  const prevScore = save.bestScore[courseIndex] || 0;
  if (pilot.score > prevScore) save.bestScore[courseIndex] = pilot.score;
  const rank = { '—': 0, BRONZE: 1, SILVER: 2, GOLD: 3 };
  const prevMedal = save.medals[courseIndex] || '—';
  if ((rank[medal] || 0) > (rank[prevMedal] || 0)) save.medals[courseIndex] = medal;
  storeSave(save);
}

export function recordRelic(save, relicId) {
  if (!save.relics.includes(relicId)) {
    save.relics.push(relicId);
    storeSave(save);
    return true;
  }
  return false;
}

export function collectionSummary(save) {
  const golds = Object.values(save.medals).filter((m) => m === 'GOLD').length;
  const flown = Object.keys(save.bestScore).length;
  return {
    relicsFound: save.relics.length,
    relicsTotal: RELICS.length,
    coursesFlown: flown,
    coursesTotal: COURSE_COUNT,
    golds,
    bosses: BOSSES.length,
    bestChain: save.bestChain,
    flights: save.flights,
    landings: save.landings,
  };
}

// Rows for the course map: one island block with its four courses and medals.
export function islandRows(save) {
  const rows = [];
  for (let island = 0; island < 12; island++) {
    rows.push({
      island,
      courses: ALL_COURSES.slice(island * 4, island * 4 + 4).map((info) => ({
        info,
        medal: save.medals[info.index] || '—',
        best: save.bestScore[info.index] || 0,
      })),
      relics: RELICS.filter((r) => r.island === island)
        .map((r) => ({ ...r, found: save.relics.includes(r.id) })),
    });
  }
  return rows;
}
