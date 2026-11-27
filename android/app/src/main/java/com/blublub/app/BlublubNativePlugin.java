package com.blublub.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.blublub.app.widgets.BlublubWidgets;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The app's own bridge between its screens (src/spa/native.ts) and Android:
 *  - updateWidgets: what the home-screen widgets show, in the style and colours in use;
 *  - openNotificationSettings: Android's notification settings for BLUBLUB;
 *  - "openRoute": a widget was tapped, open that screen (also when the tap started the app).
 */
@CapacitorPlugin(name = "BlublubNative")
public class BlublubNativePlugin extends Plugin {

    @PluginMethod
    public void updateWidgets(PluginCall call) {
        String data = call.getString("data");
        if (data == null) {
            call.reject("No widget data");
            return;
        }
        BlublubWidgets.save(getContext(), data);
        call.resolve();
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        String app = getContext().getPackageName();
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, app);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + app));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Could not open the settings", e);
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String route = BlublubWidgets.routeFrom(intent);
        if (route != null) {
            JSObject event = new JSObject();
            event.put("route", route);
            // Kept until the app is listening, so a tap that starts the app still opens the screen.
            notifyListeners("openRoute", event, true);
        }
    }
}
