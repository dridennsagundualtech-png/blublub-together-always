package com.blublub.app;

import android.content.ContentResolver;
import android.content.Context;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.CancellationSignal;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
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

    /**
     * This phone's Firebase address for message alerts, or token: null while Firebase isn't set
     * up in this build (no google-services.json).
     */
    @PluginMethod
    public void pushToken(PluginCall call) {
        JSObject none = new JSObject();
        none.put("token", null);
        try {
            if (com.google.firebase.FirebaseApp.getApps(getContext()).isEmpty()) {
                call.resolve(none);
                return;
            }
            BlublubMessagingService.ensureChannel(getContext());
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken()
                .addOnSuccessListener(token -> {
                    JSObject ret = new JSObject();
                    ret.put("token", token);
                    call.resolve(ret);
                })
                .addOnFailureListener(e -> call.resolve(none));
        } catch (Exception e) {
            call.resolve(none);
        }
    }

    /** Can this phone check a fingerprint or face (set up and allowed)? Android 9+. */
    @PluginMethod
    public void biometricAvailable(PluginCall call) {
        boolean ok = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            BiometricManager bm = (BiometricManager) getContext().getSystemService(Context.BIOMETRIC_SERVICE);
            ok = bm != null && bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            BiometricManager bm = (BiometricManager) getContext().getSystemService(Context.BIOMETRIC_SERVICE);
            //noinspection deprecation
            ok = bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            ok = getContext().getPackageManager().hasSystemFeature("android.hardware.fingerprint");
        }
        JSObject ret = new JSObject();
        ret.put("available", ok);
        call.resolve(ret);
    }

    /** Asks for a fingerprint or face; resolves { ok: true } when it matches, { ok: false } otherwise. */
    @PluginMethod
    public void biometricAuth(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P || getActivity() == null) {
            JSObject no = new JSObject();
            no.put("ok", false);
            call.resolve(no);
            return;
        }
        String title = call.getString("title", "Unlock BLUBLUB");
        getActivity().runOnUiThread(() -> {
            try {
                java.util.concurrent.Executor main = getContext().getMainExecutor();
                BiometricPrompt.Builder builder = new BiometricPrompt.Builder(getActivity())
                    .setTitle(title)
                    .setNegativeButton("Use PIN", main, (dialog, which) -> {
                        JSObject no = new JSObject();
                        no.put("ok", false);
                        call.resolve(no);
                    });
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) builder.setConfirmationRequired(false);
                builder.build().authenticate(new CancellationSignal(), main, new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        JSObject yes = new JSObject();
                        yes.put("ok", true);
                        call.resolve(yes);
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence message) {
                        JSObject no = new JSObject();
                        no.put("ok", false);
                        call.resolve(no);
                    }
                });
            } catch (Exception e) {
                JSObject no = new JSObject();
                no.put("ok", false);
                call.resolve(no);
            }
        });
    }

    /** Files being saved piece by piece ("Download everything"), by id. */
    private final Map<String, OutputStream> saving = new HashMap<>();
    private final Map<String, Uri> savingUri = new HashMap<>();
    private final Map<String, String> savingWhere = new HashMap<>();

    /**
     * Starts saving a file to Downloads/BLUBLUB (Android 10+: the shared Downloads folder, no
     * permission needed; older phones: the app's own Downloads folder). The content arrives in
     * pieces (saveChunk) so a large export never has to fit in memory at once.
     */
    @PluginMethod
    public void saveStart(PluginCall call) {
        String name = call.getString("name");
        String mime = call.getString("mime", "application/octet-stream");
        if (name == null || name.isEmpty() || name.contains("/")) {
            call.reject("Bad file name");
            return;
        }
        String id = UUID.randomUUID().toString();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/BLUBLUB");
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IllegalStateException("Couldn't create the file");
                OutputStream out = resolver.openOutputStream(uri);
                if (out == null) throw new IllegalStateException("Couldn't open the file");
                saving.put(id, out);
                savingUri.put(id, uri);
                savingWhere.put(id, "Downloads/BLUBLUB/" + name);
            } else {
                File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "BLUBLUB");
                if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Couldn't make the folder");
                File file = new File(dir, name);
                saving.put(id, new FileOutputStream(file));
                savingWhere.put(id, file.getAbsolutePath());
            }
            JSObject ret = new JSObject();
            ret.put("id", id);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Couldn't start saving: " + e.getMessage());
        }
    }

    @PluginMethod
    public void saveChunk(PluginCall call) {
        String id = call.getString("id");
        String data = call.getString("base64");
        OutputStream out = id == null ? null : saving.get(id);
        if (out == null || data == null) {
            call.reject("Nothing is being saved");
            return;
        }
        try {
            out.write(Base64.decode(data, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("Couldn't save: " + e.getMessage());
        }
    }

    /** Finishes (or, with cancel: true, throws away) a file started with saveStart. */
    @PluginMethod
    public void saveFinish(PluginCall call) {
        String id = call.getString("id");
        boolean cancel = Boolean.TRUE.equals(call.getBoolean("cancel", false));
        OutputStream out = id == null ? null : saving.remove(id);
        Uri uri = id == null ? null : savingUri.remove(id);
        String where = id == null ? null : savingWhere.remove(id);
        if (out == null) {
            call.reject("Nothing is being saved");
            return;
        }
        try {
            out.close();
            if (uri != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                if (cancel) {
                    resolver.delete(uri, null, null);
                } else {
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(uri, done, null, null);
                }
            } else if (cancel && where != null) {
                //noinspection ResultOfMethodCallIgnored
                new File(where).delete();
            }
            JSObject ret = new JSObject();
            ret.put("where", where);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Couldn't finish saving: " + e.getMessage());
        }
    }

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
