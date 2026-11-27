package com.blublub.app.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** What the three widgets share: draw when added, resized or due an update. */
abstract class BaseWidget extends AppWidgetProvider {

    abstract WidgetKind kind();

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        redraw(context, ids);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        redraw(context, new int[] {id});
    }

    @Override
    public void onDisabled(Context context) {
        // The last one of this kind was removed: the day-change alarm goes if no widgets are left.
        WidgetClock.schedule(context, BlublubWidgets.anyWidgets(context));
    }

    /** Drawing takes a moment, so it happens off the main thread. */
    private void redraw(Context context, int[] ids) {
        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        final WidgetKind kind = kind();
        new Thread(
            () -> {
                try {
                    BlublubWidgets.refresh(app, ids, kind);
                } finally {
                    pending.finish();
                }
            },
            "blublub-widgets"
        ).start();
    }
}
