/**
 * notifications.js
 *
 * Schedules daily reminders using a custom Capacitor plugin (LocalNotif)
 * backed by Android AlarmManager.setAndAllowWhileIdle().
 *
 * This approach requires ZERO special permissions — no SCHEDULE_EXACT_ALARM,
 * no USE_EXACT_ALARM. setAndAllowWhileIdle() fires even in Doze mode and is
 * unrestricted by Google Play policy.
 *
 * The plugin is defined in:
 *   android/app/src/main/java/io/mindchess/app/LocalNotifPlugin.java
 *   android/app/src/main/java/io/mindchess/app/NotificationReceiver.java
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

// Register our custom native plugin. On web this is a no-op stub.
const LocalNotif = registerPlugin('LocalNotif');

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
 */
function isNative() {
  return Capacitor.isNativePlatform();
}

/**
 * Request POST_NOTIFICATIONS permission (Android 13+ / API 33+).
 * Uses PushNotifications purely for the permission dialog — no scheduling.
 *
 * @returns {Promise<boolean>} true if permission was granted.
 */
export async function requestNotificationPermission() {
  if (!isNative()) return false;

  try {
    const { receive } = await PushNotifications.checkPermissions();
    if (receive === 'granted') return true;
    if (receive === 'denied') return false;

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
 * Fires 4 hours from now via AlarmManager.setAndAllowWhileIdle() — no
 * special Android permissions required.
 *
 * @returns {Promise<void>}
 */
export async function scheduleDailyReminder() {
  if (!isNative()) return;

  const granted = await requestNotificationPermission();
  if (!granted) return;

  const msg    = DAILY_MESSAGES[new Date().getDay()];
  const delayMs = HOURS_AFTER_LOGIN * 60 * 60 * 1000;

  try {
    await LocalNotif.schedule({
      title:   msg.title,
      body:    msg.body,
      delayMs: delayMs,
    });
    console.log('[notifications] Daily reminder scheduled in', HOURS_AFTER_LOGIN, 'hours');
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
    await LocalNotif.cancel();
  } catch (err) {
    console.warn('[notifications] Failed to cancel daily reminder:', err);
  }
}
