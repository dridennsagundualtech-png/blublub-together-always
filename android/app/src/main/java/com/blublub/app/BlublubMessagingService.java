package com.blublub.app;

import android.app.ActivityManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.blublub.app.widgets.BlublubWidgets;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.List;
import java.util.Map;

/**
 * Message alerts while BLUBLUB is closed or in the background (Firebase Cloud Messaging, sent by
 * the "push" Supabase Edge Function when your partner sends a message, a tap or a letter).
 * The alerts carry data only, so this decides: while BLUBLUB is open on screen nothing is shown
 * here (the app shows its own little preview); otherwise a notification opens the right screen.
 */
public class BlublubMessagingService extends FirebaseMessagingService {

    static final String CHANNEL = "partner";

    @Override
    public void onNewToken(String token) {
        // The app registers the new address itself the next time it opens (BlublubNative.pushToken).
        getSharedPreferences("blublub_push", MODE_PRIVATE).edit().putString("token", token).apply();
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        String title = data.get("title");
        String body = data.get("body");
        if (title == null || body == null || appOnScreen()) return;
        String route = data.get("route") == null ? "/" : data.get("route");
        ensureChannel(this);
        Intent open = new Intent(this, MainActivity.class)
            .setAction(BlublubWidgets.ACTION_OPEN)
            .putExtra(BlublubWidgets.EXTRA_ROUTE, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(
            this, ("push" + route).hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_blublub)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setContentIntent(tap);
        try {
            int id = "letter".equals(data.get("kind")) ? 7002 : 7001;
            NotificationManagerCompat.from(this).notify(id, n.build());
        } catch (SecurityException notAllowed) {
            // Notifications are turned off for BLUBLUB: nothing to show
        }
    }

    /** BLUBLUB is open and in front: its own preview shows the message. */
    private boolean appOnScreen() {
        ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) return false;
        List<ActivityManager.RunningAppProcessInfo> running = am.getRunningAppProcesses();
        if (running == null) return false;
        for (ActivityManager.RunningAppProcessInfo p : running) {
            if (p.processName.equals(getPackageName())) {
                return p.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
            }
        }
        return false;
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "From your partner", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Messages, taps and letters from your partner while BLUBLUB is closed");
        nm.createNotificationChannel(ch);
    }
}
