package com.blublub.app.widgets;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.Calendar;
import java.util.Locale;
import java.util.Scanner;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

/**
 * Lays out every widget exactly as a launcher would (RemoteViews applied, measured, drawn) at
 * several sizes and in every app style, and saves pictures in build/widget-previews/.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, qualifiers = "w393dp-h873dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WidgetPreviewTest {

    static String day(int offset, TimeZone zone) {
        Calendar c = Calendar.getInstance(zone);
        c.add(Calendar.DAY_OF_MONTH, offset);
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static String resource(String name) {
        InputStream in = WidgetPreviewTest.class.getClassLoader().getResourceAsStream(name);
        try (Scanner s = new Scanner(in, "UTF-8").useDelimiter("\\A")) {
            return s.next().trim();
        }
    }

    static JSONObject theme(String skin) throws Exception {
        JSONObject t = new JSONObject().put("skin", skin)
            .put("background", "#FFFFF7FB").put("card", "#FFFFFFFF").put("ink", "#FF3F2A3A").put("muted", "#FF8A6B7A")
            .put("primary", "#FFFFAFCC").put("onPrimary", "#FF3F2A3A").put("soft", "#FFFFC8DD").put("accent", "#FFCDB4DB")
            .put("sky", "#FFA2D2FF").put("border", "#FFF5D6E4").put("radius", 20).put("shadows", true).put("shadowStrength", 0.32);
        if (skin.equals("peach")) t.put("skin", "classic").put("primary", "#FFFFB59A").put("soft", "#FFFFD9C7");
        if (skin.equals("scrapbook")) t.put("background", "#FFD6B994").put("paper", "#FFFCF9F3").put("muted", "#FF5A4436");
        if (skin.equals("cyberpunk")) t.put("background", "#FF070B1D").put("card", "#FF0D1330").put("ink", "#FFEAF6FF")
            .put("muted", "#FFA9B8E6").put("primary", "#FF6EE8FF").put("onPrimary", "#FF06102A").put("soft", "#FF241D55")
            .put("accent", "#FFC59CFF").put("sky", "#FF6EE8FF").put("border", "#4D6EE8FF");
        if (skin.equals("manga")) t.put("background", "#FFFFFFFF").put("ink", "#FF1D1A4A").put("muted", "#FF55517C")
            .put("border", "#FF6A6788");
        if (skin.equals("modern")) t.put("background", "#FFFBF7F2").put("ink", "#FF2A2126").put("muted", "#FF6F5F66")
            .put("primary", "#FFBC2F62").put("onPrimary", "#FFFFFFFF").put("soft", "#FFF3ECE5").put("border", "#FFE8DDD4")
            .put("radius", 18);
        return t;
    }

    static WidgetModel model(String skin, boolean signedIn, boolean withFeeling) throws Exception {
        TimeZone utc = TimeZone.getTimeZone("UTC");
        JSONObject o = new JSONObject().put("v", 1).put("signedIn", signedIn).put("paired", true)
            .put("me", "Den").put("partner", "Angel").put("together", "2020-03-05")
            .put("updated", 0).put("theme", theme(skin));
        o.put("questions", new JSONArray().put(new JSONObject().put("day", day(0, utc)).put("text", "What do you appreciate about my kindness to strangers?")));
        o.put("answered", new JSONObject().put("day", day(0, utc)).put("me", false).put("partner", true));
        o.put("specials", new JSONArray().put(new JSONObject().put("date", day(12, TimeZone.getDefault())).put("time", JSONObject.NULL).put("title", "Angel's birthday").put("kind", "birthday")));
        if (withFeeling) {
            o.put("feeling", new JSONObject().put("label", "Worried").put("note", "Needs: a long hug tonight")
                .put("at", System.currentTimeMillis() - 38L * 86_400_000L).put("art", resource("feeling.b64")));
        }
        return WidgetModel.parse(o.toString());
    }

    static void render(Context c, RemoteViews views, int wDp, int hDp, File file) throws Exception {
        float d = c.getResources().getDisplayMetrics().density;
        View v = views.apply(c, new FrameLayout(c));
        int w = Math.round(wDp * d);
        int h = Math.round(hDp * d);
        v.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
        v.layout(0, 0, w, h);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        v.draw(new Canvas(b));
        file.getParentFile().mkdirs();
        try (FileOutputStream out = new FileOutputStream(file)) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
    }

    @Test
    public void drawEveryWidget() throws Exception {
        Context c = RuntimeEnvironment.getApplication();
        File dir = new File(System.getProperty("user.dir"), "build/widget-previews");
        String[] skins = {"classic", "peach", "pixel", "jelly", "glass", "scrapbook", "cyberpunk", "steampunk", "nature", "manga", "modern"};
        // Sizes: a Xiaomi-like grid (as in the owner's screenshot) and a smaller, stock-like one.
        int[][] small = {{172, 190}, {140, 140}};
        int[][] wide = {{352, 190}, {300, 130}};
        for (String skin : skins) {
            WidgetModel m = model(skin, true, true);
            for (int i = 0; i < 2; i++) {
                int[] s = small[i];
                int[] w = wide[i];
                render(c, WidgetViews.build(c, WidgetKind.TOGETHER, m, s[0], s[1]), s[0], s[1], new File(dir, skin + "-together-" + i + ".png"));
                render(c, WidgetViews.build(c, WidgetKind.COUNTDOWN, m, s[0], s[1]), s[0], s[1], new File(dir, skin + "-countdown-" + i + ".png"));
                render(c, WidgetViews.build(c, WidgetKind.FEELING, m, s[0], s[1]), s[0], s[1], new File(dir, skin + "-feeling-" + i + ".png"));
                render(c, WidgetViews.build(c, WidgetKind.QUESTION, m, w[0], w[1]), w[0], w[1], new File(dir, skin + "-question-" + i + ".png"));
                render(c, WidgetViews.build(c, WidgetKind.FEELING, m, w[0], w[1]), w[0], w[1], new File(dir, skin + "-feelingwide-" + i + ".png"));
                render(c, WidgetViews.build(c, WidgetKind.TAP, m, w[0], w[1]), w[0], w[1], new File(dir, skin + "-tap-" + i + ".png"));
            }
        }
        WidgetModel out = model("classic", false, false);
        render(c, WidgetViews.build(c, WidgetKind.QUESTION, out, 352, 190), 352, 190, new File(dir, "signedout-question.png"));
        render(c, WidgetViews.build(c, WidgetKind.TOGETHER, out, 172, 190), 172, 190, new File(dir, "signedout-together.png"));
        WidgetModel none = model("classic", true, false);
        render(c, WidgetViews.build(c, WidgetKind.FEELING, none, 172, 190), 172, 190, new File(dir, "nofeeling.png"));
        // Widget-picker pictures (the default look).
        WidgetModel p = model("classic", true, true);
        render(c, WidgetViews.build(c, WidgetKind.TOGETHER, p, 172, 172), 172, 172, new File(dir, "preview-together.png"));
        render(c, WidgetViews.build(c, WidgetKind.COUNTDOWN, p, 172, 172), 172, 172, new File(dir, "preview-countdown.png"));
        render(c, WidgetViews.build(c, WidgetKind.QUESTION, p, 352, 172), 352, 172, new File(dir, "preview-question.png"));
        render(c, WidgetViews.build(c, WidgetKind.FEELING, p, 172, 172), 172, 172, new File(dir, "preview-feeling.png"));
        render(c, WidgetViews.build(c, WidgetKind.TAP, p, 352, 172), 352, 172, new File(dir, "preview-tap.png"));
    }
}
