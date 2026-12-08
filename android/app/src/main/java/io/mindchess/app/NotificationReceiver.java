package io.mindchess.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;

/**
 * BroadcastReceiver that fires when AlarmManager triggers.
 * Posts a local notification and does NOT require SCHEDULE_EXACT_ALARM
 * or USE_EXACT_ALARM — we use setAndAllowWhileIdle() (inexact).
 */
public class NotificationReceiver extends BroadcastReceiver {

    static final String CHANNEL_ID   = "mindchess_reminders";
    static final String EXTRA_TITLE  = "notif_title";
    static final String EXTRA_BODY   = "notif_body";
    static final int    NOTIF_ID     = 1001;

    @Override
    public void onReceive(Context context, Intent intent) {
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body  = intent.getStringExtra(EXTRA_BODY);
        if (title == null) title = "♟️ mindChess Daily";
        if (body  == null) body  = "Your daily puzzle is waiting!";

        NotificationManager nm =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        // Create channel (no-op if already exists).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Daily Reminders",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setDescription("Daily chess puzzle reminders");
            nm.createNotificationChannel(ch);
        }

        // Tap-to-open intent.
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        PendingIntent pi = PendingIntent.getActivity(
            context, 0, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);

        nm.notify(NOTIF_ID, builder.build());
    }
}
