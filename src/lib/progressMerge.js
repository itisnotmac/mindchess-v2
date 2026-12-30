/**
 * progressMerge.js — pure merge rules for on-device and cloud progress.
 * A snapshot is { profile, games, resetAt }. No imports, so it can be tested alone.
 */
const MAX_GAMES = 50;

// Lifetime counters only ever go up, so the higher value is the right one.
const COUNTERS = [
  'xp', 'total_games', 'games_won', 'puzzlesSolved', 'puzzles_solved',
  'total_puzzles', 'longest_streak',
];

function score({ profile, games }) {
  const p = profile || {};
  return COUNTERS.reduce((sum, k) => sum + (Number(p[k]) || 0), 0)
    + (p.lessonsCompleted?.length || 0) + (games?.length || 0);
}

function mergeProfile(local, cloud) {
  if (!local.profile || !cloud.profile) return local.profile || cloud.profile || null;
  // Current values (elo, puzzle_rating, puzzle_streak) come from whichever side
  // has more progress; on a tie the phone wins.
  const merged = score(local) >= score(cloud)
    ? { ...cloud.profile, ...local.profile }
    : { ...local.profile, ...cloud.profile };
  for (const k of COUNTERS) {
    if (local.profile[k] == null && cloud.profile[k] == null) continue;
    merged[k] = Math.max(Number(local.profile[k]) || 0, Number(cloud.profile[k]) || 0);
  }
  merged.lessonsCompleted = [...new Set([
    ...(cloud.profile.lessonsCompleted || []),
    ...(local.profile.lessonsCompleted || []),
  ])];
  return merged;
}

export function mergeProgress(local, cloud) {
  const resetAt = Math.max(local?.resetAt || 0, cloud?.resetAt || 0);
  // "Delete My Data" bumps resetAt; a copy from before that reset is discarded.
  const usable = (s) => ((s?.resetAt || 0) === resetAt && s
    ? { profile: s.profile || null, games: s.games || [] }
    : { profile: null, games: [] });
  const a = usable(local);
  const b = usable(cloud);
  const byId = new Map([...b.games, ...a.games].map((g) => [g.id, g]));
  const games = [...byId.values()]
    .sort((x, y) => String(y.playedAt).localeCompare(String(x.playedAt)))
    .slice(0, MAX_GAMES);
  return { profile: mergeProfile(a, b), games, resetAt };
}
