package com.blublub.app.widgets;

import android.content.Context;
import android.graphics.Bitmap;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, qualifiers = "w411dp-h891dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WidgetPreviewTest {

    static String day(int offset, TimeZone zone) {
        Calendar c = Calendar.getInstance(zone);
        c.add(Calendar.DAY_OF_MONTH, offset);
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static JSONObject theme(String skin) throws Exception {
        JSONObject t = new JSONObject().put("skin", skin)
            .put("background", "#FFFFF7FB").put("card", "#FFFFFFFF").put("ink", "#FF3F2A3A").put("muted", "#FF8A6B7A")
            .put("primary", "#FFFFAFCC").put("onPrimary", "#FF3F2A3A").put("soft", "#FFFFC8DD").put("accent", "#FFCDB4DB")
            .put("sky", "#FFA2D2FF").put("border", "#FFF5D6E4").put("radius", 20).put("shadows", true).put("shadowStrength", 0.32);
        if (skin.equals("scrapbook")) t.put("background", "#FFD6B994").put("paper", "#FFFCF9F3").put("muted", "#FF5A4436");
        if (skin.equals("cyberpunk")) t.put("background", "#FF070B1D").put("card", "#FF0D1330").put("ink", "#FFEAF6FF")
            .put("muted", "#FFA9B8E6").put("primary", "#FF6EE8FF").put("onPrimary", "#FF06102A").put("soft", "#FF241D55")
            .put("accent", "#FFC59CFF").put("sky", "#FF6EE8FF").put("border", "#4D6EE8FF");
        return t;
    }

    static String data(String skin, int variant) throws Exception {
        TimeZone utc = TimeZone.getTimeZone("UTC");
        JSONObject o = new JSONObject().put("v", 1).put("signedIn", variant != 2).put("paired", true)
            .put("me", "Ken").put("partner", "Angel").put("together", "2021-" + day(1, TimeZone.getDefault()).substring(5))
            .put("updated", 0).put("theme", theme(skin));
        JSONArray q = new JSONArray();
        q.put(new JSONObject().put("day", day(0, utc)).put("text", "What's a little thing I do that always makes you smile, even on a hard day?"));
        o.put("questions", q);
        o.put("answered", new JSONObject().put("day", day(0, utc)).put("me", false).put("partner", true));
        JSONArray s = new JSONArray();
        if (variant == 0) s.put(new JSONObject().put("date", day(1, TimeZone.getDefault())).put("time", JSONObject.NULL).put("title", "Our 5th anniversary").put("kind", "anniversary"));
        s.put(new JSONObject().put("date", day(12, TimeZone.getDefault())).put("time", "19:30").put("title", "Dinner at our favourite place").put("kind", "plan"));
        o.put("specials", s);
        return o.toString();
    }

    static void save(Bitmap b, File f) throws Exception {
        f.getParentFile().mkdirs();
        try (FileOutputStream out = new FileOutputStream(f)) {
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
        }
    }

    @Test
    public void drawEveryStyle() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        File dir = new File(System.getProperty("user.dir"), "build/widget-previews");
        float d = 3f;
        for (String skin : WidgetTheme.SKINS) {
            for (int variant = 0; variant < 2; variant++) {
                WidgetModel m = WidgetModel.parse(data(skin, variant));
                WidgetPainter p = new WidgetPainter(context, m.theme, d);
                save(p.paint(WidgetKind.TOGETHER, m, (int) (170 * d), (int) (170 * d)).bitmap, new File(dir, skin + "-together-" + variant + ".png"));
                save(p.paint(WidgetKind.COUNTDOWN, m, (int) (170 * d), (int) (170 * d)).bitmap, new File(dir, skin + "-countdown-" + variant + ".png"));
                save(p.paint(WidgetKind.QUESTION, m, (int) (340 * d), (int) (170 * d)).bitmap, new File(dir, skin + "-question-" + variant + ".png"));
            }
            WidgetModel signedOut = WidgetModel.parse(data(skin, 2));
            WidgetPainter p = new WidgetPainter(context, signedOut.theme, d);
            save(p.paint(WidgetKind.QUESTION, signedOut, (int) (340 * d), (int) (170 * d)).bitmap, new File(dir, skin + "-question-out.png"));
            save(p.paint(WidgetKind.TOGETHER, signedOut, (int) (110 * d), (int) (110 * d)).bitmap, new File(dir, skin + "-together-small.png"));
        }
    }

    /** The pictures shown in the widget picker: the default style, no names. */
    @Test
    public void pickerPreviews() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        File dir = new File(System.getProperty("user.dir"), "build/widget-previews");
        float d = 3f;
        JSONObject o = new JSONObject(data("classic", 1));
        o.put("me", "").put("partner", JSONObject.NULL);
        WidgetModel m = WidgetModel.parse(o.toString());
        WidgetPainter p = new WidgetPainter(context, m.theme, d);
        save(p.paint(WidgetKind.TOGETHER, m, (int) (170 * d), (int) (170 * d)).bitmap, new File(dir, "preview-together.png"));
        save(p.paint(WidgetKind.COUNTDOWN, m, (int) (170 * d), (int) (170 * d)).bitmap, new File(dir, "preview-countdown.png"));
        save(p.paint(WidgetKind.QUESTION, m, (int) (340 * d), (int) (170 * d)).bitmap, new File(dir, "preview-question.png"));
    }
}
