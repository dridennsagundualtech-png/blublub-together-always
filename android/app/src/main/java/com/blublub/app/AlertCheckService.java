package com.blublub.app;

import android.app.ActivityManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.blublub.app.widgets.BlublubWidgets;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Message alerts while BLUBLUB is closed, without Firebase (the owner's choice). About every
 * 15 minutes (Android decides exactly when, and waits longer while the phone sleeps), this asks
 * Supabase's pending_alerts(key, since) for the partner's unread messages, taps and letters that
 * arrived since the last check, and shows them: one notification per sender for messages, one
 * for letters. Nothing is shown while BLUBLUB is open on screen (the app shows its own preview).
 * The alert key is a random secret only this phone has; it works for nothing else.
 */
public class AlertCheckService extends JobService {

    private static final int JOB_ID = 4201;
    private static final String PREFS = "blublub_alerts";
    static final String CHANNEL = "partner";

    /** Saves what the check needs and schedules it (again). */
    static void start(Context c, String url, String anonKey, String key) {
        SharedPreferences p = c.getSharedPreferences(PREFS, MODE_PRIVATE);
        SharedPreferences.Editor e = p.edit().putString("url", url).putString("anon", anonKey);
        if (!key.equals(p.getString("key", null))) {
            // A new key (new phone or new person): start from now, not from the past
            e.putString("key", key).putString("since", iso(new Date()));
        }
        e.apply();
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        for (JobInfo j : js.getAllPendingJobs()) {
            if (j.getId() == JOB_ID) return; // already scheduled
        }
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(c, AlertCheckService.class))
            .setPeriodic(15 * 60 * 1000L)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .build();
        js.schedule(job);
    }

    static void stop(Context c) {
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js != null) js.cancel(JOB_ID);
        c.getSharedPreferences(PREFS, MODE_PRIVATE).edit().clear().apply();
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try {
                check();
            } catch (Exception ignored) {
                // No network or a hiccup: the next check picks it up
            }
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }

    private void check() throws Exception {
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        String url = p.getString("url", null);
        String anon = p.getString("anon", null);
        String key = p.getString("key", null);
        String since = p.getString("since", iso(new Date()));
        if (url == null || anon == null || key == null) return;
        if (appOnScreen()) {
            // Open right now: it shows things itself; don't alert later for what was seen
            p.edit().putString("since", iso(new Date())).apply();
            return;
        }

        HttpURLConnection con = (HttpURLConnection) new URL(url + "/rest/v1/rpc/pending_alerts").openConnection();
        con.setRequestMethod("POST");
        con.setConnectTimeout(15000);
        con.setReadTimeout(15000);
        con.setDoOutput(true);
        con.setRequestProperty("apikey", anon);
        con.setRequestProperty("Authorization", "Bearer " + anon);
        con.setRequestProperty("Content-Type", "application/json");
        JSONObject body = new JSONObject().put("_key", key).put("_since", since);
        try (OutputStream out = con.getOutputStream()) {
            out.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        if (con.getResponseCode() != 200) return;
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        try (InputStream in = con.getInputStream()) {
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) > 0; ) buf.write(b, 0, n);
        }
        JSONArray rows = new JSONArray(buf.toString("UTF-8"));
        if (rows.length() == 0) return;

        // Messages grouped by sender (the latest words, and how many); letters one by one
        Map<String, String[]> bySender = new LinkedHashMap<>();
        Map<String, Integer> counts = new LinkedHashMap<>();
        // Rows come oldest first: the last one's time is where the next check starts
        String latest = rows.getJSONObject(rows.length() - 1).optString("at", since);
        ensureChannel(this);
        for (int i = 0; i < rows.length(); i++) {
            JSONObject r = rows.getJSONObject(i);
            String sender = r.optString("sender", "Your partner");
            if ("letter".equals(r.optString("kind"))) {
                show(r.optString("ref").hashCode(), sender + " wrote you a letter", r.optString("body"), "/letters");
            } else {
                bySender.put(sender, new String[] {r.optString("body")});
                counts.put(sender, (counts.containsKey(sender) ? counts.get(sender) : 0) + 1);
            }
        }
        for (Map.Entry<String, String[]> e : bySender.entrySet()) {
            int n = counts.get(e.getKey());
            String text = n > 1 ? n + " new messages · " + e.getValue()[0] : e.getValue()[0];
            show(("chat:" + e.getKey()).hashCode(), e.getKey(), text, "/chat");
        }
        p.edit().putString("since", latest).apply();
    }

    private void show(int id, String title, String text, String route) {
        Intent open = new Intent(this, MainActivity.class)
            .setAction(BlublubWidgets.ACTION_OPEN)
            .putExtra(BlublubWidgets.EXTRA_ROUTE, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(
            this, ("alert" + route).hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_blublub)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setAutoCancel(true)
            .setContentIntent(tap);
        try {
            NotificationManagerCompat.from(this).notify(id, n.build());
        } catch (SecurityException notAllowed) {
            // Notifications are turned off for BLUBLUB: nothing to show
        }
    }

    /** BLUBLUB is open and in front. */
    private boolean appOnScreen() {
        ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null || am.getRunningAppProcesses() == null) return false;
        for (ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses()) {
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

    /** A time for pending_alerts (UTC, the way Supabase writes times). */
    private static String iso(Date d) {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSSSS'+00:00'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(d);
    }
}
