package io.mindchess.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Custom Capacitor plugin that schedules a one-shot local notification
 * using AlarmManager.setAndAllowWhileIdle() — no SCHEDULE_EXACT_ALARM
 * or USE_EXACT_ALARM permission required.
 *
 * JS usage:
 *   import { registerPlugin } from '@capacitor/core';
 *   const LocalNotif = registerPlugin('LocalNotif');
 *   await LocalNotif.schedule({ title, body, delayMs });
 *   await LocalNotif.cancel();
 */
@CapacitorPlugin(name = "LocalNotif")
public class LocalNotifPlugin extends Plugin {

    private static final int REQUEST_CODE = 1001;

    @PluginMethod
    public void schedule(PluginCall call) {
        String title   = call.getString("title",   "♟️ mindChess Daily");
        String body    = call.getString("body",    "Your daily puzzle is waiting!");
        long   delayMs = call.getLong("delayMs",   4L * 60 * 60 * 1000); // default 4 h

        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);

        Intent intent = new Intent(ctx, NotificationReceiver.class);
        intent.putExtra(NotificationReceiver.EXTRA_TITLE, title);
        intent.putExtra(NotificationReceiver.EXTRA_BODY,  body);

        PendingIntent pi = PendingIntent.getBroadcast(
            ctx, REQUEST_CODE, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        long triggerAt = System.currentTimeMillis() + delayMs;

        // setAndAllowWhileIdle fires even in Doze mode; no special permission needed.
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);

        call.resolve();
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);

        Intent intent = new Intent(ctx, NotificationReceiver.class);
        PendingIntent pi = PendingIntent.getBroadcast(
            ctx, REQUEST_CODE, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        am.cancel(pi);
        call.resolve();
    }
}
