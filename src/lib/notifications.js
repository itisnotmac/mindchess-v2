/**
 * notifications.js
 *
 * Handles local notification scheduling for mindChess.
 * Uses @capacitor/local-notifications (NOT push-notifications — that plugin
 * is for FCM remote push and has no real local-schedule support).
 *
 * Strategy: on sign-in, schedule a notification to fire 4 hours from NOW.
 * Local notifications don't require exact alarms — they use the OS's inexact
 * alarm bucket, which satisfies Google Play's policy (no USE_EXACT_ALARM or
 * SCHEDULE_EXACT_ALARM permission needed).
 *
 * Re-scheduling with the same ID cancels the old one first, so calling
 * scheduleDailyReminder() on every sign-in is safe and idempotent.
 *
 * Local notifications fire even when the app is closed. No FCM token or
 * backend needed.
 */

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const DAILY_REMINDER_ID = 1001;
const HOURS_AFTER_LOGIN = 4;

/** Messages rotated by day-of-week so it doesn't feel stale. */
const DAILY_MESSAGES = [
  { title: '🧠 Daily Puzzle Ready', body: "2 minutes to get sharper. Come solve today's tactics." },
  { title: '♟️ Train Your Mind', body: "Your daily puzzle is waiting. Don't let yesterday's progress fade." },
  { title: '🧠 Chess Training Time', body: 'A quick tactics session keeps your edge sharp. Tap to start.' },
  { title: '♟️ Daily Puzzle Unlocked', body: "Solve it, earn XP, level up. Today's challenge is ready." },
  { title: '🧠 Stay Sharp', body: 'The best players train every day. Your puzzle is waiting.' },
  { title: '♟️ mindChess Daily', body: "It's training time! Your tactics puzzle is ready to solve." },
  { title: '🧠 Level Up Today', body: 'One puzzle a day builds real skill. Come play your daily.' },
];

/**
 * Returns true only when running as a native Capacitor app (Android/iOS).
 * In a browser/web context notification APIs are unavailable.
 */
function isNative() {
  return Capacitor.isNativePlatform();
}

/**
 * Request notification permission from the OS.
 * On Android 13+ (API 33+) the user sees a system prompt.
 * On older Android the permission is granted automatically.
 *
 * @returns {Promise<boolean>} true if permission was granted.
 */
export async function requestNotificationPermission() {
  if (!isNative()) return false;

  try {
    // Check current status first to avoid repeatedly prompting.
    const { display } = await LocalNotifications.checkPermissions();
    if (display === 'granted') return true;
    if (display === 'denied') return false; // user already said no

    // 'prompt' or 'prompt-with-rationale' — ask the OS.
    const { display: result } = await LocalNotifications.requestPermissions();
    return result === 'granted';
  } catch (err) {
    console.warn('[notifications] Permission check failed:', err);
    return false;
  }
}

/**
 * Schedule (or reschedule) the daily reminder notification.
 *
 * The first fire is HOURS_AFTER_LOGIN hours from now. Uses inexact scheduling
 * so no special Android permissions are required (no USE_EXACT_ALARM or
 * SCHEDULE_EXACT_ALARM needed).
 *
 * Cancels any existing notification with the same ID before scheduling so
 * repeated sign-ins don't stack up duplicates.
 *
 * @returns {Promise<void>}
 */
export async function scheduleDailyReminder() {
  if (!isNative()) return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  // Cancel any existing reminder first to avoid duplicates.
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_ID }],
    });
  } catch (_) {
    // Ignore — nothing to cancel is fine.
  }

  // Pick message by day-of-week so rotation feels natural.
  const msg = DAILY_MESSAGES[new Date().getDay()];

  // Fire 4 hours from now (inexact — OS may batch within a few minutes).
  const fireAt = new Date(Date.now() + HOURS_AFTER_LOGIN * 60 * 60 * 1000);

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: msg.title,
          body: msg.body,
          schedule: { at: fireAt },
          sound: undefined,          // uses system default
          smallIcon: 'ic_launcher_foreground',
          iconColor: '#00BCD4',
          extra: { type: 'daily_reminder' },
        },
      ],
    });
    console.log('[notifications] Daily reminder scheduled for', fireAt.toISOString());
  } catch (err) {
    console.warn('[notifications] Failed to schedule daily reminder:', err);
  }
}

/**
 * Cancel the daily reminder. Call this if the user opts out in Settings.
 */
export async function cancelDailyReminder() {
  if (!isNative()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_ID }],
    });
  } catch (err) {
    console.warn('[notifications] Failed to cancel daily reminder:', err);
  }
}
