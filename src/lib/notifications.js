/**
 * notifications.js
 *
 * Handles local push notification scheduling for mindChess.
 * Uses @capacitor/push-notifications for Android local notifications.
 *
 * Strategy: on sign-in, schedule a notification to fire 4 hours from NOW,
 * then repeat every 24 hours from that anchor. This means the reminder
 * always arrives ~4 hours into the user's session window, not at an
 * arbitrary fixed clock time. Re-scheduling with the same ID replaces the
 * existing schedule, so calling scheduleDailyReminder() on every sign-in is
 * safe and idempotent — the 4-hour window just resets.
 *
 * Local notifications don't require a server — they're scheduled on-device
 * and fire even when the app is closed. No FCM token or backend needed.
 */

import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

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
 * In a browser/web context push-notification APIs are unavailable.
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
    const { receive } = await PushNotifications.checkPermissions();
    if (receive === 'granted') return true;
    if (receive === 'denied') return false; // user already said no

    // 'prompt' or 'prompt-with-rationale' — ask the OS.
    const { receive: result } = await PushNotifications.requestPermissions();
    return result === 'granted';
  } catch (err) {
    console.warn('[notifications] Permission check failed:', err);
    return false;
  }
}

/**
 * Schedule (or reschedule) the daily reminder notification.
 *
 * The first fire is HOURS_AFTER_LOGIN hours from now. After that it repeats
 * every 24 hours, so the reminder always lands at roughly the same time of
 * day relative to when the user typically opens the app.
 *
 * Uses a fixed ID so re-calling replaces rather than duplicates.
 *
 * @returns {Promise<void>}
 */
export async function scheduleDailyReminder() {
  if (!isNative()) return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  // Pick message by day-of-week so rotation feels natural.
  const msg = DAILY_MESSAGES[new Date().getDay()];

  // Fire 4 hours from now.
  const fireAt = new Date(Date.now() + HOURS_AFTER_LOGIN * 60 * 60 * 1000);

  try {
    await PushNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: msg.title,
          body: msg.body,
          schedule: {
            at: fireAt,
            repeats: true,          // fire every 24 h from this anchor
            allowWhileIdle: true,   // fire even in doze mode
          },
          sound: 'default',
          smallIcon: 'ic_launcher_foreground',
          iconColor: '#00BCD4',
          extra: { type: 'daily_reminder' },
        },
      ],
    });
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
    await PushNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_ID }],
    });
  } catch (err) {
    console.warn('[notifications] Failed to cancel daily reminder:', err);
  }
}
