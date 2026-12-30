/**
 * cloudSync.js — keeps progress in Firestore at progress/{uid}.
 *
 * The app still reads and writes localStorage, so it works offline. Each sync is
 * one transaction: read the cloud copy, merge it with the phone's, write the
 * result to both. Nothing is uploaded without first reading what is there.
 *
 * Needs this Firestore rule:
 *   match /progress/{userId} {
 *     allow read, write: if request.auth != null && request.auth.uid == userId;
 *   }
 */
import { doc, runTransaction, deleteDoc } from 'firebase/firestore';
import { db } from './firebase';
import { mergeProgress } from './progressMerge';

const PROFILE_KEY = 'mc_profile';
const GAMES_KEY = 'mc_games';
const RESET_KEY = 'mc_reset_at';
const OWNER_KEY = 'mc_owner';
const SAVE_DELAY_MS = 5000;
const START_TIMEOUT_MS = 6000;

let activeUid = null;
let timer = null;
let queue = Promise.resolve();

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

const localSnapshot = () => ({
  profile: read(PROFILE_KEY, null),
  games: read(GAMES_KEY, []),
  resetAt: read(RESET_KEY, 0),
});

function writeLocal({ profile, games, resetAt }) {
  try {
    if (profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    else localStorage.removeItem(PROFILE_KEY);
    localStorage.setItem(GAMES_KEY, JSON.stringify(games));
    localStorage.setItem(RESET_KEY, JSON.stringify(resetAt));
  } catch { /* storage full or unavailable */ }
}

/** If a different account signs in on this phone, keep the two apart. */
function claimLocalData(uid) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner && owner !== uid) {
    localStorage.setItem(`mc_backup_${owner}`, JSON.stringify(localSnapshot()));
    writeLocal(read(`mc_backup_${uid}`, { profile: null, games: [], resetAt: 0 }));
  }
  localStorage.setItem(OWNER_KEY, uid);
}

async function syncOnce(uid) {
  const ref = doc(db, 'progress', uid);
  const merged = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (uid !== activeUid) return null; // signed out or switched while waiting
    const result = mergeProgress(localSnapshot(), snap.exists() ? snap.data() : null);
    // JSON round-trip drops undefined values, which Firestore rejects.
    tx.set(ref, JSON.parse(JSON.stringify({ v: 1, updatedAt: Date.now(), ...result })));
    return result;
  });
  // Merge again in case something was saved while the transaction was running.
  if (merged && uid === activeUid) writeLocal(mergeProgress(localSnapshot(), merged));
}

/** Sync now. Failures (offline, etc.) are retried on the next save or reconnect. */
export function syncNow() {
  clearTimeout(timer);
  const uid = activeUid;
  if (!uid) return Promise.resolve();
  queue = queue.then(() => syncOnce(uid)).catch((err) => console.warn('[sync]', err?.message ?? err));
  return queue;
}

const withTimeout = (p) => Promise.race([p, new Promise((r) => setTimeout(r, START_TIMEOUT_MS))]);

/** Call at sign-in. Resolves once progress is restored, or after a short wait if offline. */
export function startSync(uid) {
  activeUid = uid;
  claimLocalData(uid);
  return withTimeout(syncNow());
}

/** Upload anything pending before signing out. */
export async function stopSync() {
  await withTimeout(syncNow());
  activeUid = null;
}

export function scheduleSync() {
  if (!activeUid) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, SAVE_DELAY_MS);
}

/** "Delete My Data": survives being offline because resetAt is stored on the phone. */
export function markReset() {
  try { localStorage.setItem(RESET_KEY, JSON.stringify(Date.now())); } catch { /* ignore */ }
  syncNow();
}

/** "Delete Account": remove the cloud record while the user is still signed in. */
export async function deleteCloudProgress(uid) {
  clearTimeout(timer);
  activeUid = null;
  try {
    await queue;
    await deleteDoc(doc(db, 'progress', uid));
  } catch (err) {
    activeUid = uid;
    throw err;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => syncNow());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') syncNow();
  });
}
