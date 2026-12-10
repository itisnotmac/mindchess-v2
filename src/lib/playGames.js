/**
 * playGames.js — Google Play Games Services (Saved Games) cloud backup.
 *
 * Progress lives in localStorage; this mirrors it to a Play Games Saved Game
 * so it survives uninstall / new phone. Everything is a silent no-op on web,
 * when the player isn't signed in to Play Games, or when anything fails:
 * the app always works fully offline from local data.
 *
 * Reads localStorage keys directly (not via storage.js) to avoid a circular
 * import — storage.js calls scheduleCloudSave() after every write.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

const PlayGamesNative = registerPlugin('PlayGames');

const SAVE_NAME = 'mindchess_progress';
const PROFILE_KEY = 'mc_profile';
const GAMES_KEY = 'mc_games';
const SAVE_DELAY_MS = 5000;

const isNative = () => Capacitor.isNativePlatform();

let ready = false;      // initial restore/compare finished
let timer = null;
let uploading = false;

function readJson(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

/** One number that only goes up as the player makes progress. */
function progressScore(profile, games) {
  const p = profile || {};
  return (
    (Number(p.xp) || 0) +
    (Number(p.total_games) || 0) +
    (Number(p.puzzles_solved ?? p.puzzlesSolved) || 0) +
    (Array.isArray(p.lessonsCompleted) ? p.lessonsCompleted.length : 0) +
    (Array.isArray(games) ? games.length : 0)
  );
}

function localSnapshot() {
  const profile = readJson(PROFILE_KEY, null);
  const games = readJson(GAMES_KEY, []);
  return { profile, games, score: progressScore(profile, games) };
}

async function signedIn() {
  try {
    const { authenticated } = await PlayGamesNative.isAuthenticated();
    return !!authenticated;
  } catch {
    return false;
  }
}

async function upload(payload) {
  await PlayGamesNative.writeSave({
    name: SAVE_NAME,
    data: JSON.stringify(payload),
    description: `Progress score ${payload.score}`,
  });
}

/**
 * Called once at app start. Restores progress on a fresh install, or uploads
 * local progress if it is ahead of the cloud. Never overwrites higher progress.
 */
export async function initCloudSave() {
  if (!isNative()) return;
  try {
    if (!(await signedIn())) return;

    const res = await PlayGamesNative.loadSave({ name: SAVE_NAME });
    const local = localSnapshot();

    if (res && res.exists && res.data) {
      let cloud = null;
      try { cloud = JSON.parse(res.data); } catch { cloud = null; }
      const cloudScore = cloud ? Number(cloud.score) || 0 : 0;

      if (cloud && cloudScore > 0 && local.score === 0) {
        // Fresh install (or wiped data): restore from the cloud, then reload so
        // the UI picks up the restored profile.
        if (cloud.profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(cloud.profile));
        if (Array.isArray(cloud.games)) localStorage.setItem(GAMES_KEY, JSON.stringify(cloud.games));
        ready = true;
        window.location.reload();
        return;
      }

      if (local.score > cloudScore) {
        await upload({ v: 1, savedAt: Date.now(), ...local });
      }
    } else if (local.score > 0) {
      await upload({ v: 1, savedAt: Date.now(), ...local });
    }
    ready = true;
  } catch {
    // Cloud save is best-effort; ignore.
  }
}

/** Debounced upload. Safe to call after every local write. */
export function scheduleCloudSave() {
  if (!isNative() || !ready) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (uploading) return scheduleCloudSave();
    uploading = true;
    try {
      if (!(await signedIn())) return;
      const local = localSnapshot();
      if (local.score === 0) return; // never upload an empty state
      await upload({ v: 1, savedAt: Date.now(), ...local });
    } catch {
      // best-effort
    } finally {
      uploading = false;
    }
  }, SAVE_DELAY_MS);
}

/**
 * Called by "Delete My Data". Overwrites the cloud save with an empty (score 0)
 * record so a later launch does not restore what the player just deleted.
 */
export async function clearCloudSave() {
  if (!isNative()) return;
  try {
    clearTimeout(timer);
    ready = false;
    if (!(await signedIn())) return;
    await upload({ v: 1, savedAt: Date.now(), score: 0, profile: null, games: [] });
  } catch {
    // best-effort
  }
}
