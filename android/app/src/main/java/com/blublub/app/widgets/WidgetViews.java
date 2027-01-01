package com.blublub.app.widgets;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.view.View;
import android.widget.RemoteViews;
import com.blublub.app.R;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Builds the home-screen widgets from real Android layouts (res/layout/wg_*.xml): real text that
 * the launcher lays out itself, so nothing is ever stretched, whatever size the widget is given.
 *
 * The design, the same for every widget: a calm card in the theme's card colour with a soft
 * splash of the theme's colour in one corner; a small coloured label saying what it is; one big
 * thing (a number, the question, a feeling); one quiet supporting line. No mascots.
 * The app style adds its touch: Pixel gets square corners, a pixel outline and pixel numbers; Cyberpunk a neon rim; Steampunk a brass rim; Nature a leaf rim; Glass is
 * see-through; Steampunk, Nature, Scrapbook and Modern use the serif numbers; Manga a thick ink
 * rim and comic-lettering numbers.
 */
final class WidgetViews {

    private WidgetViews() {}

    /** Everything a widget needs from the theme, worked out once. */
    private static final class Look {
        final WidgetTheme t;
        final boolean pixel;
        final int surface;
        final int surfaceAlpha;
        final int ink;
        final int muted;
        final int label;
        final int fill;
        final int onFill;
        final int soft;
        final int onSoft;
        final int blob;
        final int blobAlpha;
        final int bigId;

        Look(WidgetTheme t) {
            this.t = t;
            pixel = t.is("pixel");
            surface = opaque(t.is("scrapbook") ? t.paper : t.card);
            surfaceAlpha = t.is("glass") ? 215 : 255;
            ink = readable(t.ink, surface, 4.5);
            muted = readable(t.muted, surface, 3.2);
            label = readable(t.is("cyberpunk") ? t.neonBlue : t.primary, surface, 3.0);
            fill = opaque(t.primary);
            onFill = readable(t.onPrimary, fill, 4.5);
            soft = opaque(t.is("cyberpunk") ? t.soft : blend(t.soft, surface, 0.35f));
            onSoft = readable(t.ink, soft, 4.5);
            blob = opaque(t.is("cyberpunk") ? t.neonPurple : t.soft);
            blobAlpha = t.is("cyberpunk") ? 60 : t.is("glass") ? 170 : 140;
            bigId = pixel
                ? R.id.wg_big_px
                : t.is("steampunk") || t.is("nature") || t.is("scrapbook") || t.is("modern")
                    ? R.id.wg_big_serif
                    : t.is("manga") ? R.id.wg_big_comic : R.id.wg_big;
        }
    }

    static RemoteViews build(Context context, WidgetKind kind, WidgetModel m, float widthDp, float heightDp) {
        Look look = new Look(m.theme);
        switch (kind) {
            case TOGETHER:
                return together(context, m, look, heightDp);
            case COUNTDOWN:
                return countdown(context, m, look, heightDp);
            case FEELING:
                return feeling(context, m, look, widthDp, heightDp);
            case TAP:
                return tap(context, m, look);
            default:
                return question(context, m, look, widthDp, heightDp);
        }
    }

    // —— The widgets ————————————————————————————————————————————————————————————

    private static RemoteViews together(Context c, WidgetModel m, Look look, float heightDp) {
        RemoteViews v = card(c, R.layout.wg_together, look);
        // Small widgets keep the number and drop the last line rather than cutting it.
        if (heightDp < 160) v.setViewVisibility(R.id.wg_foot, View.GONE);
        if (heightDp < 150) v.setViewVisibility(R.id.wg_label, View.GONE);
        Calendar today = WidgetModel.today();
        String route = "/";
        String description;
        v.setTextViewText(R.id.wg_label, "TOGETHER");
        if (!m.hasData || !m.signedIn) {
            big(v, look, m.hasData ? "Sign in" : "Hello");
            sub(v, look, "Open BLUBLUB to start counting");
            foot(v, look, "");
            description = "Open BLUBLUB to count your days together";
        } else if (m.together == null) {
            big(v, look, "Day 1?");
            sub(v, look, "Add your anniversary");
            foot(v, look, "Tap to set it in Profile");
            route = "/profile";
            description = "Add your anniversary in Profile";
        } else {
            int days = m.daysTogether(today);
            boolean anniversary = m.isAnniversary(today);
            if (anniversary) {
                int years = today.get(Calendar.YEAR) - m.together.get(Calendar.YEAR);
                v.setTextViewText(R.id.wg_label, "HAPPY ANNIVERSARY");
                big(v, look, String.valueOf(years));
                sub(v, look, years == 1 ? "year together today" : "years together today");
            } else {
                big(v, look, NumberFormat.getIntegerInstance().format(days));
                sub(v, look, days == 1 ? "day of us" : "days of us");
            }
            String names = names(m);
            String since = "since " + format(m.together.getTime(), "MMMdyyyy");
            foot(v, look, names.isEmpty() ? since : names + "\n" + since);
            description = days + " days together, " + since;
        }
        v.setTextColor(R.id.wg_sub, look.ink);
        finish(c, v, route, description);
        return v;
    }

    private static RemoteViews countdown(Context c, WidgetModel m, Look look, float heightDp) {
        RemoteViews v = card(c, R.layout.wg_countdown, look);
        if (heightDp < 160) {
            v.setViewVisibility(R.id.wg_foot, View.GONE);
            if (heightDp < 150) v.setViewVisibility(R.id.wg_label, View.GONE);
            v.setInt(R.id.wg_title, "setMaxLines", 1);
        }
        Calendar today = WidgetModel.today();
        WidgetModel.Special next = m.hasData && m.signedIn ? m.nextSpecial(today) : null;
        v.setTextColor(R.id.wg_title, look.ink);
        v.setTextColor(R.id.wg_unit, look.muted);
        String route = "/calendar";
        String description;
        if (next == null) {
            v.setTextViewText(R.id.wg_label, "COMING UP");
            big(v, look, "Soon");
            v.setViewVisibility(R.id.wg_unit, View.GONE);
            v.setTextViewText(R.id.wg_title, !m.hasData || !m.signedIn ? "Open BLUBLUB to see what's next" : "Nothing planned yet");
            foot(v, look, m.hasData && m.signedIn ? "Tap to add a plan" : "");
            description = "Nothing planned yet";
        } else {
            int days = next.daysFrom(today);
            v.setTextViewText(R.id.wg_label, days == 0 ? "TODAY" : "COMING UP");
            if (days >= 2) {
                big(v, look, NumberFormat.getIntegerInstance().format(days));
                v.setViewVisibility(R.id.wg_unit, View.VISIBLE);
                v.setTextViewText(R.id.wg_unit, "days to go");
            } else {
                big(v, look, days == 0 ? "Today" : "Tomorrow");
                v.setViewVisibility(R.id.wg_unit, View.GONE);
            }
            v.setTextViewText(R.id.wg_title, next.title);
            foot(v, look, when(c, next));
            if (!"plan".equals(next.kind)) route = "/";
            description = (days == 0 ? "Today: " : days == 1 ? "Tomorrow: " : days + " days until ") + next.title;
        }
        finish(c, v, route, description);
        return v;
    }

    private static RemoteViews question(Context c, WidgetModel m, Look look, float widthDp, float heightDp) {
        RemoteViews v = card(c, R.layout.wg_question, look);
        String text = m.hasData && m.signedIn && m.paired ? m.questionToday() : null;
        v.setTextViewText(R.id.wg_label, "TODAY'S QUESTION");
        v.setTextViewText(R.id.wg_date, format(new Date(), "EEEMMMd"));
        v.setTextColor(R.id.wg_date, look.muted);
        v.setTextColor(R.id.wg_title, look.ink);
        v.setTextColor(R.id.wg_sub, look.muted);
        // Taller widgets show more of a long question; short ones use a smaller size.
        v.setInt(R.id.wg_title, "setMaxLines", heightDp < 140 ? 2 : heightDp < 200 ? 3 : 5);
        if (heightDp < 150) v.setTextViewTextSize(R.id.wg_title, android.util.TypedValue.COMPLEX_UNIT_SP, 15);
        String description;
        if (text == null) {
            String title = !m.hasData
                ? "Open BLUBLUB to see today's question"
                : !m.signedIn ? "Sign in to BLUBLUB to see today's question" : "Pair up with your partner to get a question every day";
            v.setTextViewText(R.id.wg_title, title);
            v.setViewVisibility(R.id.wg_actions, View.GONE);
            description = title;
        } else {
            v.setTextViewText(R.id.wg_title, text);
            String status = status(m);
            v.setTextViewText(R.id.wg_sub, status);
            boolean answered = m.answeredToday() && m.answeredMe;
            button(v, look, R.id.wg_btn, answered ? "Read" : "Answer", true);
            chat(v, look);
            boolean narrow = widthDp < 230;
            v.setViewVisibility(R.id.wg_sub, narrow || heightDp < 140 ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.wg_btn2, narrow ? View.GONE : View.VISIBLE);
            v.setOnClickPendingIntent(R.id.wg_btn, BlublubWidgets.open(c, "/questions"));
            v.setOnClickPendingIntent(R.id.wg_btn2, BlublubWidgets.open(c, "/chat"));
            description = "Today's question: " + text + ". " + status;
        }
        finish(c, v, "/questions", description);
        return v;
    }

    private static RemoteViews feeling(Context c, WidgetModel m, Look look, float widthDp, float heightDp) {
        boolean wide = widthDp >= 250;
        RemoteViews v = card(c, wide ? R.layout.wg_feeling_wide : R.layout.wg_feeling, look);
        String partner = m.partner != null && !m.partner.isEmpty() ? m.partner : null;
        String who = partner == null ? "THEY" : partner;
        // Small widgets: "ANGEL FEELS"; wide ones: "HOW ANGEL FEELS".
        String label = wide ? "HOW " + who + (partner == null ? " FEEL" : " FEELS") : who + (partner == null ? " FEEL" : " FEELS");
        v.setTextViewText(R.id.wg_label, label.toUpperCase(Locale.getDefault()));
        v.setTextColor(R.id.wg_title, look.ink);
        v.setTextColor(R.id.wg_sub, look.muted);
        float artDp = wide ? 120 : 96;
        String description;
        if (m.hasData && m.signedIn && m.feelingLabel != null && !m.feelingLabel.isEmpty()) {
            v.setTextViewText(R.id.wg_title, m.feelingLabel);
            v.setTextViewText(R.id.wg_sub, ago(m.feelingAt));
            Bitmap art = m.feelingArt == null ? null : BitmapFactory.decodeByteArray(m.feelingArt, 0, m.feelingArt.length);
            if (art != null) {
                v.setImageViewBitmap(R.id.wg_art, crisp(c, art, artDp));
            } else {
                v.setViewVisibility(R.id.wg_art, View.GONE);
            }
            if (wide) {
                boolean hasNote = m.feelingNote != null && !m.feelingNote.trim().isEmpty();
                v.setViewVisibility(R.id.wg_note, hasNote && heightDp >= 160 ? View.VISIBLE : View.GONE);
                if (hasNote) v.setTextViewText(R.id.wg_note, m.feelingNote.trim());
                v.setTextColor(R.id.wg_note, look.ink);
            }
            description = (partner == null ? "Your partner" : partner) + " feels " + m.feelingLabel + ", " + ago(m.feelingAt);
        } else {
            v.setTextViewText(R.id.wg_title, m.hasData && m.signedIn ? "Nothing shared yet" : "Open BLUBLUB");
            v.setTextViewText(R.id.wg_sub, m.hasData && m.signedIn
                ? "When " + (partner == null ? "they share" : partner + " shares") + ", it shows here"
                : "to see how your partner feels");
            // A soft heart where the feeling's picture goes, and room for the words to wrap.
            v.setImageViewResource(R.id.wg_art, R.drawable.wg_ic_heart);
            v.setInt(R.id.wg_art, "setColorFilter", look.soft);
            v.setInt(R.id.wg_title, "setMaxLines", 2);
            v.setInt(R.id.wg_sub, "setMaxLines", 2);
            if (wide) v.setViewVisibility(R.id.wg_note, View.GONE);
            description = "Nothing shared yet";
        }
        if (wide) {
            v.setInt(R.id.wg_tile, "setColorFilter", look.soft);
            if (look.pixel) v.setImageViewResource(R.id.wg_tile, R.drawable.wg_surface_square);
            button(v, look, R.id.wg_btn, "Share yours", false);
            if (heightDp < 150) v.setViewVisibility(R.id.wg_btn, View.GONE);
            v.setOnClickPendingIntent(R.id.wg_btn, BlublubWidgets.open(c, "/cooldown"));
        }
        finish(c, v, "/cooldown", description);
        return v;
    }

    /** Three cat buttons; each opens the app with "?tap=…", which sends that tap (lib/taps.ts). */
    private static RemoteViews tap(Context c, WidgetModel m, Look look) {
        RemoteViews v = card(c, R.layout.wg_tap, look);
        String partner = m.partner != null && !m.partner.isEmpty() ? m.partner : null;
        v.setTextViewText(R.id.wg_label, (partner == null ? "SEND A LITTLE SOMETHING" : "SEND " + partner)
            .toUpperCase(Locale.getDefault()));
        int[][] ids = {
            {R.id.wg_tap1, R.id.wg_tap1_bg, R.id.wg_tap1_art, R.id.wg_tap1_text, R.drawable.wg_tap_thinking},
            {R.id.wg_tap2, R.id.wg_tap2_bg, R.id.wg_tap2_art, R.id.wg_tap2_text, R.drawable.wg_tap_miss},
            {R.id.wg_tap3, R.id.wg_tap3_bg, R.id.wg_tap3_art, R.id.wg_tap3_text, R.drawable.wg_tap_hug},
        };
        String[] keys = {"thinking", "miss", "hug"};
        String[] labels = {"Thinking of you", "Miss you", "A hug"};
        for (int i = 0; i < 3; i++) {
            if (look.pixel) v.setImageViewResource(ids[i][1], R.drawable.wg_surface_square);
            v.setInt(ids[i][1], "setColorFilter", look.soft);
            Bitmap art = BitmapFactory.decodeResource(c.getResources(), ids[i][4]);
            if (art != null) {
                // The stickers are 50x50 pixel art drawn at 10x: shrink back to the grid, then scale up crisply
                Bitmap grid = Bitmap.createScaledBitmap(art, 50, 50, false);
                v.setImageViewBitmap(ids[i][2], crisp(c, grid, 56));
            }
            v.setTextViewText(ids[i][3], labels[i]);
            v.setTextColor(ids[i][3], look.onSoft);
            v.setOnClickPendingIntent(ids[i][0], BlublubWidgets.open(c, "/?tap=" + keys[i]));
            v.setContentDescription(ids[i][0], "Send " + labels[i]);
        }
        finish(c, v, "/chat", "Send " + (partner == null ? "your partner" : partner) + " a little something");
        return v;
    }

    // —— Shared pieces ————————————————————————————————————————————————————————————

    /** The card: its colour, the corner splash, the style's rim and square corners. */
    private static RemoteViews card(Context c, int layout, Look look) {
        RemoteViews v = new RemoteViews(c.getPackageName(), layout);
        WidgetTheme t = look.t;
        if (look.pixel) {
            v.setImageViewResource(R.id.wg_bg, R.drawable.wg_surface_square);
            v.setImageViewResource(R.id.wg_blob, R.drawable.wg_blob_square);
            v.setInt(android.R.id.background, "setBackgroundResource", R.drawable.wg_clip_square);
        }
        v.setInt(R.id.wg_bg, "setColorFilter", look.surface);
        v.setInt(R.id.wg_bg, "setImageAlpha", look.surfaceAlpha);
        v.setInt(R.id.wg_blob, "setColorFilter", look.blob);
        v.setInt(R.id.wg_blob, "setImageAlpha", look.blobAlpha);
        int rim = 0;
        int rimAlpha = 255;
        if (look.pixel) {
            v.setImageViewResource(R.id.wg_frame, R.drawable.wg_pixel_frame);
            rim = opaque(t.ink);
            rimAlpha = 210;
        } else if (t.is("cyberpunk")) {
            rim = opaque(t.neonBlue);
            rimAlpha = 170;
        } else if (t.is("steampunk")) {
            rim = opaque(t.brass);
        } else if (t.is("nature")) {
            rim = opaque(t.leaf);
            rimAlpha = 120;
        } else if (t.is("glass")) {
            rim = Color.WHITE;
            rimAlpha = 200;
        } else if (t.is("manga")) {
            v.setImageViewResource(R.id.wg_frame, R.drawable.wg_ink_frame);
            rim = opaque(t.ink);
        }
        if (rim != 0) {
            v.setViewVisibility(R.id.wg_frame, View.VISIBLE);
            v.setInt(R.id.wg_frame, "setColorFilter", rim);
            v.setInt(R.id.wg_frame, "setImageAlpha", rimAlpha);
        }
        v.setTextColor(R.id.wg_label, look.label);
        return v;
    }

    private static void finish(Context c, RemoteViews v, String route, String description) {
        v.setOnClickPendingIntent(android.R.id.background, BlublubWidgets.open(c, route));
        v.setContentDescription(android.R.id.background, description);
    }

    /** The big text, in the style's number font (the other two are hidden). */
    private static void big(RemoteViews v, Look look, String text) {
        for (int id : new int[] {R.id.wg_big, R.id.wg_big_px, R.id.wg_big_serif, R.id.wg_big_comic}) {
            v.setViewVisibility(id, id == look.bigId ? View.VISIBLE : View.GONE);
        }
        v.setTextViewText(look.bigId, text);
        v.setTextColor(look.bigId, look.ink);
    }

    private static void sub(RemoteViews v, Look look, String text) {
        v.setTextViewText(R.id.wg_sub, text);
        v.setTextColor(R.id.wg_sub, look.ink);
    }

    private static void foot(RemoteViews v, Look look, String text) {
        v.setTextViewText(R.id.wg_foot, text);
        v.setTextColor(R.id.wg_foot, look.muted);
    }

    private static void button(RemoteViews v, Look look, int id, String text, boolean strong) {
        int bg = id == R.id.wg_btn ? R.id.wg_btn_bg : R.id.wg_btn2_bg;
        int label = id == R.id.wg_btn ? R.id.wg_btn_text : 0;
        if (look.pixel) v.setImageViewResource(bg, R.drawable.wg_pill_square);
        v.setInt(bg, "setColorFilter", strong ? look.fill : look.soft);
        if (label != 0) {
            v.setTextViewText(label, text);
            v.setTextColor(label, strong ? look.onFill : look.onSoft);
        }
    }

    private static void chat(RemoteViews v, Look look) {
        if (look.pixel) v.setImageViewResource(R.id.wg_btn2_bg, R.drawable.wg_pill_square);
        v.setInt(R.id.wg_btn2_bg, "setColorFilter", look.soft);
        v.setInt(R.id.wg_btn2_icon, "setColorFilter", look.onSoft);
    }

    private static String status(WidgetModel m) {
        String partner = m.partner != null && !m.partner.isEmpty() ? m.partner : "Your partner";
        if (!m.answeredToday()) return "Answers show once you both reply";
        if (m.answeredMe && m.answeredPartner) return "You both answered ♥";
        if (m.answeredMe) return "You answered ✓ waiting for " + partner;
        if (m.answeredPartner) return partner + " answered — your turn";
        return "Answers show once you both reply";
    }

    private static String names(WidgetModel m) {
        boolean me = m.me != null && !m.me.isEmpty();
        boolean them = m.partner != null && !m.partner.isEmpty();
        if (me && them) return m.me + " & " + m.partner;
        return me ? m.me : them ? m.partner : "";
    }

    private static String when(Context c, WidgetModel.Special s) {
        String day = format(s.date.getTime(), "EEEMMMd");
        if (s.time == null) return day;
        Calendar at = (Calendar) s.date.clone();
        try {
            at.set(Calendar.HOUR_OF_DAY, Integer.parseInt(s.time.substring(0, 2)));
            at.set(Calendar.MINUTE, Integer.parseInt(s.time.substring(3, 5)));
        } catch (RuntimeException e) {
            return day;
        }
        String clock = android.text.format.DateFormat.is24HourFormat(c) ? "HH:mm" : "h:mm a";
        return day + " · " + new SimpleDateFormat(clock, Locale.getDefault()).format(at.getTime());
    }

    private static String format(Date date, String skeleton) {
        String pattern = android.text.format.DateFormat.getBestDateTimePattern(Locale.getDefault(), skeleton);
        return new SimpleDateFormat(pattern, Locale.getDefault()).format(date);
    }

    /** "just now", "5m ago", "3h ago", "yesterday", "38 days ago". */
    static String ago(long at) {
        long minutes = Math.max(0, (System.currentTimeMillis() - at) / 60_000);
        if (minutes < 1) return "just now";
        if (minutes < 60) return minutes + "m ago";
        long hours = minutes / 60;
        if (hours < 24) return hours + "h ago";
        long days = hours / 24;
        return days == 1 ? "yesterday" : days + " days ago";
    }

    // —— Art ————————————————————————————————————————————————————————————————————

    /** Pixel art blown up by a whole number, without smoothing, so every pixel stays square. */
    private static Bitmap crisp(Context c, Bitmap b, float sizeDp) {
        float target = sizeDp * c.getResources().getDisplayMetrics().density;
        int side = Math.max(b.getWidth(), b.getHeight());
        int scale = Math.max(1, Math.round(target / side));
        if (scale == 1) return b;
        Bitmap out = Bitmap.createBitmap(b.getWidth() * scale, b.getHeight() * scale, Bitmap.Config.ARGB_8888);
        new Canvas(out).drawBitmap(b, null, new Rect(0, 0, out.getWidth(), out.getHeight()), new Paint());
        return out;
    }

    // —— Colour ————————————————————————————————————————————————————————————————————

    private static int opaque(int color) {
        return color | 0xFF000000;
    }

    private static int blend(int from, int to, float f) {
        int r = Math.round(Color.red(from) + (Color.red(to) - Color.red(from)) * f);
        int g = Math.round(Color.green(from) + (Color.green(to) - Color.green(from)) * f);
        int b = Math.round(Color.blue(from) + (Color.blue(to) - Color.blue(from)) * f);
        return Color.rgb(r, g, b);
    }

    private static double luminance(int color) {
        double r = channel(Color.red(color));
        double g = channel(Color.green(color));
        double b = channel(Color.blue(color));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    private static double channel(int v) {
        double c = v / 255.0;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }

    private static double contrast(int a, int b) {
        double la = luminance(a);
        double lb = luminance(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }

    /** The colour, nudged toward black or white until it reads well on `on`. */
    private static int readable(int color, int on, double target) {
        int c = opaque(color);
        int bg = opaque(on);
        if (contrast(c, bg) >= target) return c;
        int toward = luminance(bg) > 0.4 ? 0xFF1E1220 : 0xFFFFFFFF;
        for (int i = 1; i <= 10; i++) {
            int next = blend(c, toward, i / 10f);
            if (contrast(next, bg) >= target) return next;
        }
        return toward;
    }
}
