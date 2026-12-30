/**
 * storage.js — localStorage utility replacing all Base44 entity reads/writes.
 * Progress is kept on-device and mirrored to the player's account (cloudSync.js).
 */

import { clearCloudSave } from '@/lib/playGames';
import { scheduleSync, markReset } from '@/lib/cloudSync';

const KEYS = {
  profile: 'mc_profile',
  unlocked: 'mc_unlocked',
  games: 'mc_games',
};

// All localStorage keys the app touches — used by deleteAllData()
export const ALL_APP_KEYS = [
  'mc_profile',
  'mc_unlocked',
  'mc_games',
  'mc_tts',
  'mc_voice',
  'mc_sound',
  'mc_theme',
  'mc_colorblind',
  'vault_unlocked',
];

/** Max saved games — oldest are pruned beyond this. */
const MAX_SAVED_GAMES = 50;

export const DEFAULT_PROFILE = {
  xp: 0,
  puzzlesSolved: 0,
  lessonsCompleted: [],
};

export const storage = {
  get(key) {
    try {
      const val = localStorage.getItem(KEYS[key]);
      return val ? JSON.parse(val) : null;
    } catch {
      return null;
    }
  },

  set(key, val) {
    try {
      localStorage.setItem(KEYS[key], JSON.stringify(val));
    } catch {
      // Storage full or unavailable — silent fail
    }
  },

  getProfile() {
    const profile = this.get('profile') ?? { ...DEFAULT_PROFILE };
    // One-time migration: copy camelCase puzzlesSolved → snake_case puzzles_solved
    if (profile.puzzlesSolved && !profile.puzzles_solved) {
      profile.puzzles_solved = profile.puzzlesSolved;
      this.set('profile', profile);
    }
    return profile;
  },

  saveProfile(profile) {
    this.set('profile', profile);
    scheduleSync();
  },

  /**
   * Save a completed game to history.
   * @param {{ pgn: string, side: 'white'|'black', result: 'win'|'loss'|'draw', aiLevel: string }} game
   */
  saveGame(game) {
    const games = this.getGames();
    games.unshift({ ...game, id: Date.now().toString(), playedAt: new Date().toISOString() });
    // Keep only the most recent MAX_SAVED_GAMES games
    if (games.length > MAX_SAVED_GAMES) games.splice(MAX_SAVED_GAMES);
    try { localStorage.setItem(KEYS.games, JSON.stringify(games)); } catch { /* storage full */ }
    scheduleSync();
  },

  /** Returns all saved games, newest first. */
  getGames() {
    try {
      const val = localStorage.getItem(KEYS.games);
      return val ? JSON.parse(val) : [];
    } catch { return []; }
  },

  isUnlocked() {
    return this.get('unlocked') === true;
  },

  setUnlocked(val = true) {
    this.set('unlocked', val);
  },

  clear() {
    Object.values(KEYS).forEach((k) => {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    });
  },

  /**
   * Wipes every piece of app data from this device.
   * Called from the account deletion / data deletion flow.
   * When Firebase is added, this is also where the server-side
   * delete call will go (delete Firestore doc + Auth account).
   */
  deleteAllData() {
    clearCloudSave();
    ALL_APP_KEYS.forEach((k) => {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    });
    markReset();
  },
};
