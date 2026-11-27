package com.blublub.app.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.Calendar;
import java.util.TimeZone;

/**
 * Redraws the widgets when the day changes (the day count, the countdown and today's question
 * move on by themselves), and when the phone's clock, time zone or language changes.
 *
 * Uses a gentle alarm (it never wakes the phone: it waits until the phone is next in use).
 */
public class WidgetClock extends BroadcastReceiver {

    static final String ACTION_TICK = "com.blublub.app.WIDGET_TICK";

    @Override
    public void onReceive(Context context, Intent intent) {
        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        new Thread(
            () -> {
                try {
                    BlublubWidgets.refreshAll(app);
                } finally {
                    pending.finish();
                }
            },
            "blublub-widget-clock"
        ).start();
    }

    /** Sets (or, with no widgets left, clears) the alarm for the next change of day. */
    static void schedule(Context context, boolean anyWidgets) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        Intent intent = new Intent(context, WidgetClock.class).setAction(ACTION_TICK);
        PendingIntent tick = PendingIntent.getBroadcast(
            context,
            1,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        if (!anyWidgets) {
            alarms.cancel(tick);
            return;
        }
        // A new day on this phone, or a new question day (the app counts those in UTC).
        long next = Math.min(nextMidnight(TimeZone.getDefault()), nextMidnight(TimeZone.getTimeZone("UTC")));
        alarms.set(AlarmManager.RTC, next + 30_000, tick);
    }

    private static long nextMidnight(TimeZone zone) {
        Calendar c = Calendar.getInstance(zone);
        c.add(Calendar.DAY_OF_MONTH, 1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }
}
