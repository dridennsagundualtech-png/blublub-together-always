package com.blublub.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.util.ArrayMap;
import android.util.Log;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;
import com.blublub.app.MainActivity;
import com.blublub.app.R;
import java.util.ArrayList;
import java.util.Map;

/**
 * Keeps the home-screen widgets up to date: builds each one (WidgetViews) for the sizes the
 * launcher gives it, and sets what a tap opens.
 */
public final class BlublubWidgets {

    /** On the intent a widget tap sends: the app screen to open, e.g. "/questions". */
    public static final String EXTRA_ROUTE = "com.blublub.app.ROUTE";
    public static final String ACTION_OPEN = "com.blublub.app.OPEN";
    private static final String TAG = "BlublubWidgets";

    private BlublubWidgets() {}

    /** Saves what the widgets show (handed over by the app) and redraws them. */
    public static void save(Context context, String json) {
        context
            .getSharedPreferences(WidgetModel.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(WidgetModel.KEY_DATA, json)
            .apply();
        refreshAll(context);
    }

    /** Redraws every widget on the home screen. */
    public static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        WidgetModel model = WidgetModel.load(context);
        int count = 0;
        for (WidgetKind kind : WidgetKind.values()) {
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, kind.provider));
            count += ids.length;
            for (int id : ids) draw(context, manager, id, kind, model);
        }
        WidgetClock.schedule(context, count > 0);
    }

    /** Whether any BLUBLUB widget is on the home screen. */
    static boolean anyWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (WidgetKind kind : WidgetKind.values()) {
            if (manager.getAppWidgetIds(new ComponentName(context, kind.provider)).length > 0) return true;
        }
        return false;
    }

    static void refresh(Context context, int[] ids, WidgetKind kind) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        WidgetModel model = WidgetModel.load(context);
        for (int id : ids) draw(context, manager, id, kind, model);
        WidgetClock.schedule(context, true);
    }

    /** The screen a widget tap asks for, or null (and only once: it's taken off the intent). */
    public static String routeFrom(Intent intent) {
        if (intent == null || !ACTION_OPEN.equals(intent.getAction())) return null;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String route = intent.getStringExtra(EXTRA_ROUTE);
        intent.removeExtra(EXTRA_ROUTE);
        return route != null && route.startsWith("/") && !route.startsWith("//") ? route : null;
    }

    private static void draw(Context context, AppWidgetManager manager, int id, WidgetKind kind, WidgetModel model) {
        try {
            Bundle options = manager.getAppWidgetOptions(id);
            RemoteViews views = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) views = forEachSize(context, options, kind, model);
            if (views == null) {
                // Older Android: draw for the portrait size (the usual one).
                float w = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
                float h = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
                if (w <= 0 || h <= 0) {
                    w = kind.defaultWidthDp;
                    h = kind.defaultHeightDp;
                }
                views = build(context, kind, model, w, h);
            }
            manager.updateAppWidget(id, views);
        } catch (RuntimeException e) {
            Log.w(TAG, "Could not draw widget " + id, e);
        }
    }

    /** Android 12+: one picture per size the launcher may show (e.g. portrait and landscape). */
    @SuppressWarnings("deprecation")
    private static RemoteViews forEachSize(Context context, Bundle options, WidgetKind kind, WidgetModel model) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null;
        ArrayList<SizeF> sizes = options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
        if (sizes == null || sizes.isEmpty()) return null;
        Map<SizeF, RemoteViews> bySize = new ArrayMap<>();
        for (SizeF size : sizes) {
            if (bySize.size() >= 3) break;
            if (size.getWidth() <= 0 || size.getHeight() <= 0 || bySize.containsKey(size)) continue;
            bySize.put(size, build(context, kind, model, size.getWidth(), size.getHeight()));
        }
        return bySize.isEmpty() ? null : new RemoteViews(bySize);
    }

    static RemoteViews build(Context context, WidgetKind kind, WidgetModel model, float widthDp, float heightDp) {
        return WidgetViews.build(context, kind, model, widthDp, heightDp);
    }

    static PendingIntent open(Context context, String route) {
        Intent intent = new Intent(context, MainActivity.class)
            .setAction(ACTION_OPEN)
            .putExtra(EXTRA_ROUTE, route)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(
            context,
            route.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
