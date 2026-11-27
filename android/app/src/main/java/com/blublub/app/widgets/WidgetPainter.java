package com.blublub.app.widgets;

import android.content.Context;
import android.content.res.Resources;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import androidx.core.content.res.ResourcesCompat;
import com.blublub.app.R;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Draws a widget as one picture, in the app style and colours the couple uses (WidgetTheme):
 * the card's frame and material (pixel frame, jelly gloss, frosted glass, scrapbook photo corners,
 * neon, brass and rivets, river stone with grass), the style's fonts, and the critters — pixel
 * sprites in the Pixel style, the app's smooth drawings in every other style.
 *
 * Everything is measured in dp (`d` pixels each), so it looks the same on every screen.
 */
final class WidgetPainter {

    static final class Result {
        Bitmap bitmap;
        String description = "";
        String route = "/";
        /** Whether the Answer / Chat buttons are drawn (the question widget). */
        boolean chips;
    }

    /** Where the question widget's buttons sit, in dp from the picture's bottom-right corner. */
    static final float CHIP_RIGHT = 16f;
    static final float CHIP_BOTTOM = 16f;
    static final float CHIP_HEIGHT = 30f;
    static final float CHAT_WIDTH = 64f;
    static final float ANSWER_WIDTH = 84f;
    static final float CHIP_GAP = 8f;

    private static final Map<Integer, Typeface> FONTS = new HashMap<>();
    private static final Map<Integer, Bitmap> PICTURES = new HashMap<>();

    private final Context context;
    private final WidgetTheme t;
    private final float d;
    private final boolean pixel;
    private final boolean neon;
    private final Typeface display;
    private final Typeface body;
    private final Typeface label;
    private final Typeface small;
    private final boolean labelCaps;
    private final float labelScale;
    private int surface;
    private int ink;
    private int muted;
    private int accentText;

    WidgetPainter(Context context, WidgetTheme theme, float pxPerDp) {
        this.context = context;
        this.t = theme;
        this.d = pxPerDp;
        this.pixel = theme.is("pixel");
        this.neon = theme.is("cyberpunk");
        Typeface nunito = font(R.font.nunito_extrabold);
        Typeface nunitoBold = font(R.font.nunito_bold);
        switch (theme.skin) {
            case "pixel":
                display = body = label = small = font(R.font.pixelify_sans_bold);
                labelCaps = true;
                labelScale = 1f;
                break;
            case "jelly":
                display = label = font(R.font.fredoka_semibold);
                body = nunito;
                small = nunitoBold;
                labelCaps = true;
                labelScale = 1f;
                break;
            case "scrapbook":
                display = label = font(R.font.caveat_bold);
                body = nunito;
                small = nunitoBold;
                labelCaps = false;
                labelScale = 1.45f;
                break;
            case "cyberpunk":
                display = label = font(R.font.orbitron_bold);
                body = small = font(R.font.rajdhani_bold);
                labelCaps = true;
                labelScale = 0.92f;
                break;
            case "steampunk":
                display = label = font(R.font.cinzel_bold);
                body = small = font(R.font.lora_semibold);
                labelCaps = true;
                labelScale = 1f;
                break;
            case "nature":
                display = font(R.font.fraunces_semibold);
                body = label = nunito;
                small = nunitoBold;
                labelCaps = true;
                labelScale = 1f;
                break;
            default: // classic and glass
                display = font(R.font.baloo2_extrabold);
                body = label = nunito;
                small = nunitoBold;
                labelCaps = true;
                labelScale = 1f;
        }
    }

    Result paint(WidgetKind kind, WidgetModel m, int width, int height) {
        Result out = new Result();
        out.bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out.bitmap);
        RectF box = frame(c, width, height);
        switch (kind) {
            case TOGETHER:
                together(c, box, m, out);
                break;
            case COUNTDOWN:
                countdown(c, box, m, out);
                break;
            default:
                question(c, box, m, width, height, out);
        }
        return out;
    }

    // —— The three widgets ————————————————————————————————————————————————————

    private void together(Canvas c, RectF box, WidgetModel m, Result out) {
        out.route = "/";
        if (!m.hasData || !m.signedIn) {
            empty(c, box, "seal_sleep", m.hasData ? "Sign in" : "Open BLUBLUB", m.hasData ? "Open BLUBLUB to count your days" : "to count your days together", out);
            return;
        }
        if (m.together == null) {
            out.route = "/profile";
            empty(c, box, "couple", "When did you meet?", "Add your anniversary in Profile", out);
            return;
        }
        Calendar today = WidgetModel.today();
        int days = m.daysTogether(today);
        boolean anniversary = m.isAnniversary(today);

        float artH = Math.min(box.height() * 0.42f, 86 * d);
        RectF art = new RectF(box.left, box.top, box.right, box.top + artH);
        drawCouple(c, art);

        String number = NumberFormat.getIntegerInstance().format(days);
        String caption = anniversary ? "Happy anniversary!" : days == 1 ? "day together" : "days together";
        String names = m.partner != null && !m.partner.isEmpty() ? m.me + " & " + m.partner : m.me;

        RectF rest = new RectF(box.left, art.bottom + 2 * d, box.right, box.bottom);
        List<Line> lines = new ArrayList<>();
        lines.add(Line.tight(number, big(number, rest.width(), Math.min(rest.height() * 0.5f, 44 * d))));
        lines.add(Line.of(caps(caption), labelPaint(11), 3 * d, false));
        if (!names.trim().isEmpty()) lines.add(Line.of(names, text(small, 10.5f, muted), 3 * d, true));
        stack(c, rest, lines);
        out.description = number + " " + caption + (names.isEmpty() ? "" : ", " + names);
    }

    private void countdown(Canvas c, RectF box, WidgetModel m, Result out) {
        out.route = "/calendar";
        if (!m.hasData || !m.signedIn) {
            empty(c, box, "seal_sleep", m.hasData ? "Sign in" : "Open BLUBLUB", m.hasData ? "Open BLUBLUB to see what's next" : "to see what's coming up", out);
            return;
        }
        Calendar today = WidgetModel.today();
        WidgetModel.Special next = m.nextSpecial(today);
        if (next == null) {
            empty(c, box, "seal_sleep", "Nothing planned yet", "Add plans to your calendar", out);
            return;
        }
        if (!"plan".equals(next.kind)) out.route = "/";
        int days = next.daysFrom(today);
        String critter = "anniversary".equals(next.kind)
            ? "cat_love"
            : "birthday".equals(next.kind) ? "penguin_cheer" : "seal_wave";

        float artH = Math.min(box.height() * 0.4f, 76 * d);
        RectF art = new RectF(box.left, box.top, box.right, box.top + artH);
        drawCritter(c, critter, art);

        String big = days == 0 ? "Today!" : days == 1 ? "Tomorrow" : NumberFormat.getIntegerInstance().format(days);
        RectF rest = new RectF(box.left, art.bottom + 2 * d, box.right, box.bottom);
        List<Line> lines = new ArrayList<>();
        lines.add(Line.tight(big, big(big, rest.width(), Math.min(rest.height() * (days > 1 ? 0.46f : 0.3f), 44 * d))));
        if (days > 1) lines.add(Line.of(caps("days to go"), labelPaint(10.5f), 3 * d, false));
        lines.add(Line.wrap(next.title, text(body, 12.5f, ink), 4 * d));
        lines.add(Line.of(when(next), text(small, 10.5f, muted), 2 * d, true));
        stack(c, rest, lines);
        out.description = (days == 0 ? "Today: " : days == 1 ? "Tomorrow: " : days + " days until ") + next.title;
    }

    private void question(Canvas c, RectF box, WidgetModel m, int width, int height, Result out) {
        out.route = "/questions";
        String text = m.questionToday();
        boolean ready = m.hasData && m.signedIn && m.paired && text != null;

        // The critter on the left, the words on the right, the buttons along the bottom right.
        float artW = Math.min(Math.min(box.height() * 0.72f, box.width() * 0.27f), 96 * d);
        RectF art = new RectF(box.left, box.top, box.left + artW, box.bottom);
        float chipsTop = height - (CHIP_BOTTOM + CHIP_HEIGHT) * d;
        RectF column = new RectF(art.right + 12 * d, box.top, box.right, (ready ? chipsTop : box.bottom) - 6 * d);
        drawCritter(c, ready || !m.hasData ? "penguin_curious" : "seal_sleep", new RectF(art.left, art.top, art.right, ready ? chipsTop : art.bottom));

        if (!ready) {
            String title = !m.hasData ? "Open BLUBLUB" : !m.signedIn ? "Sign in to BLUBLUB" : !m.paired ? "Invite your partner" : "Open BLUBLUB";
            String sub = !m.hasData || !m.signedIn ? "to see today's question" : !m.paired ? "Daily questions start once you pair up" : "to get today's question";
            List<Line> lines = new ArrayList<>();
            lines.add(Line.of(title, text(display, pixel ? 15 : 17, ink), 0, false));
            lines.add(Line.of(sub, text(small, 11.5f, muted), 4 * d, false));
            stackLeft(c, column, lines);
            out.description = title + " " + sub;
            return;
        }

        TextPaint labelPaint = labelPaint(10.5f);
        Paint.FontMetrics lm = labelPaint.getFontMetrics();
        float y = column.top - lm.ascent;
        c.drawText(TextUtils.ellipsize(caps("Today's question"), labelPaint, column.width(), TextUtils.TruncateAt.END).toString(), column.left, y, labelPaint);
        y += lm.descent + 5 * d;

        String status = status(m);
        TextPaint statusPaint = text(small, 11, muted);
        Paint.FontMetrics sm = statusPaint.getFontMetrics();
        float statusH = sm.descent - sm.ascent;

        // As large as fits: shrink the question a little before cutting it short.
        float available = column.bottom - y - statusH - 4 * d;
        StaticLayout layout = null;
        for (float size = pixel ? 15 : 16; size >= 11; size -= 1) {
            TextPaint q = text(body, size, ink);
            q.setTextAlign(Paint.Align.LEFT);
            Paint.FontMetrics qm = q.getFontMetrics();
            int maxLines = Math.max(1, (int) (available / ((qm.descent - qm.ascent) * 1.05f)));
            layout = StaticLayout.Builder.obtain(text, 0, text.length(), q, (int) column.width())
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setIncludePad(false)
                .setLineSpacing(0, 1.05f)
                .setMaxLines(Math.min(maxLines, 4))
                .setEllipsize(TextUtils.TruncateAt.END)
                .build();
            if (layout.getHeight() <= available && layout.getEllipsisCount(layout.getLineCount() - 1) == 0) break;
        }
        c.save();
        c.translate(column.left, y);
        layout.draw(c);
        c.restore();
        y += Math.min(layout.getHeight(), available) + 4 * d;
        statusPaint.setTextAlign(Paint.Align.LEFT);
        c.drawText(TextUtils.ellipsize(status, statusPaint, column.width(), TextUtils.TruncateAt.END).toString(), column.left, y - sm.ascent, statusPaint);

        boolean answered = m.answeredToday() && m.answeredMe;
        float right = width - CHIP_RIGHT * d;
        float bottom = height - CHIP_BOTTOM * d;
        RectF chat = new RectF(right - CHAT_WIDTH * d, bottom - CHIP_HEIGHT * d, right, bottom);
        RectF answer = new RectF(chat.left - CHIP_GAP * d - ANSWER_WIDTH * d, chat.top, chat.left - CHIP_GAP * d, chat.bottom);
        chip(c, answer, answered ? "Open" : "Answer", true);
        chip(c, chat, "Chat", false);
        out.chips = true;
        out.description = "Today's question: " + text + ". " + status;
    }

    private String status(WidgetModel m) {
        String partner = m.partner != null && !m.partner.isEmpty() ? m.partner : "Your partner";
        if (!m.answeredToday()) return "Answers show once you both reply";
        if (m.answeredMe && m.answeredPartner) return "You both answered ♥ tap to read";
        if (m.answeredMe) return "You answered ✓";
        if (m.answeredPartner) return partner + " answered — your turn!";
        return "Answers show once you both reply";
    }

    private String when(WidgetModel.Special s) {
        String pattern = android.text.format.DateFormat.getBestDateTimePattern(Locale.getDefault(), "EEEMMMd");
        String day = new SimpleDateFormat(pattern, Locale.getDefault()).format(s.date.getTime());
        if (s.time == null) return day;
        Calendar at = (Calendar) s.date.clone();
        try {
            at.set(Calendar.HOUR_OF_DAY, Integer.parseInt(s.time.substring(0, 2)));
            at.set(Calendar.MINUTE, Integer.parseInt(s.time.substring(3, 5)));
        } catch (RuntimeException e) {
            return day;
        }
        String clock = android.text.format.DateFormat.is24HourFormat(context) ? "HH:mm" : "h:mm a";
        return day + " · " + new SimpleDateFormat(clock, Locale.getDefault()).format(at.getTime());
    }

    private void empty(Canvas c, RectF box, String critter, String title, String sub, Result out) {
        float artH = Math.min(box.height() * 0.46f, 80 * d);
        RectF art = new RectF(box.left, box.top, box.right, box.top + artH);
        if ("couple".equals(critter)) drawCouple(c, art);
        else drawCritter(c, critter, art);
        RectF rest = new RectF(box.left, art.bottom + 4 * d, box.right, box.bottom);
        TextPaint titlePaint = text(display, pixel ? 13 : 15, ink);
        fitWidth(titlePaint, title, rest.width());
        List<Line> lines = new ArrayList<>();
        lines.add(Line.of(title, titlePaint, 0, false));
        lines.add(Line.of(sub, text(small, 10.5f, muted), 3 * d, true));
        stack(c, rest, lines);
        out.description = title + " " + sub;
    }

    // —— Frames: the card in each app style ————————————————————————————————————

    /** Draws the card and returns the area inside it for the content. */
    private RectF frame(Canvas c, int w, int h) {
        RectF box;
        switch (t.skin) {
            case "pixel":
                box = pixelFrame(c, w, h);
                break;
            case "jelly":
                box = jellyFrame(c, w, h);
                break;
            case "glass":
                box = glassFrame(c, w, h);
                break;
            case "scrapbook":
                box = scrapbookFrame(c, w, h);
                break;
            case "cyberpunk":
                box = neonFrame(c, w, h);
                break;
            case "steampunk":
                box = brassFrame(c, w, h);
                break;
            case "nature":
                box = stoneFrame(c, w, h);
                break;
            default:
                box = classicFrame(c, w, h);
        }
        ink = readable(t.ink, surface, 4.5);
        muted = readable(t.muted, surface, 3.2);
        accentText = readable(neon ? t.neonBlue : t.primary, surface, 3.0);
        return box;
    }

    private RectF classicFrame(Canvas c, int w, int h) {
        surface = t.card;
        RectF card = new RectF(4 * d, 3 * d, w - 4 * d, h - 7 * d);
        float r = Math.min(clamp(t.radiusDp, 6, 32) * d, card.height() / 2);
        Paint fill = fill(t.card);
        if (t.shadows) fill.setShadowLayer(6 * d, 0, 3 * d, alpha(t.primary, 0.25f + t.shadowStrength * 0.5f));
        c.drawRoundRect(card, r, r, fill);
        c.drawRoundRect(inset(card, 0.5f * d), r, r, stroke(t.border, d));
        return inset(card, 14 * d);
    }

    private RectF pixelFrame(Canvas c, int w, int h) {
        surface = t.card;
        float p = Math.max(1, Math.round(3 * d)); // outline, whole pixels
        float drop = Math.round(6 * d);
        int line = alpha(t.ink, 0.82f);
        RectF card = new RectF(p, p, w - p, h - p - drop);
        c.drawRect(card, fill(t.card));
        Paint lp = fill(line);
        lp.setAntiAlias(false);
        // Four bars that leave the corners empty: the notched pixel corner.
        c.drawRect(card.left, 0, card.right, p, lp);
        c.drawRect(card.left, card.bottom, card.right, card.bottom + p, lp);
        c.drawRect(0, card.top, p, card.bottom, lp);
        c.drawRect(card.right, card.top, w, card.bottom, lp);
        Paint dropPaint = fill(alpha(line, 0.16f));
        dropPaint.setAntiAlias(false);
        c.drawRect(card.left, card.bottom + p, card.right, h, dropPaint);
        return inset(card, 12 * d);
    }

    private RectF jellyFrame(Canvas c, int w, int h) {
        surface = t.card;
        RectF card = new RectF(4 * d, 2 * d, w - 4 * d, h - 10 * d);
        float r = Math.min(30 * d, card.height() / 2);
        Paint fill = fill(t.card);
        fill.setShadowLayer(10 * d, 0, 6 * d, alpha(t.primary, 0.6f));
        c.drawRoundRect(card, r, r, fill);
        c.save();
        c.clipPath(round(card, r));
        Paint gloss = new Paint(Paint.ANTI_ALIAS_FLAG);
        gloss.setShader(new LinearGradient(0, card.top, 0, card.top + 18 * d, alpha(Color.WHITE, 0.85f), alpha(Color.WHITE, 0), Shader.TileMode.CLAMP));
        c.drawRect(card.left, card.top, card.right, card.top + 18 * d, gloss);
        c.drawRect(card.left, card.top, card.right, card.top + 3 * d, fill(alpha(Color.WHITE, 0.75f)));
        Paint tint = new Paint(Paint.ANTI_ALIAS_FLAG);
        tint.setShader(new LinearGradient(0, card.bottom - 14 * d, 0, card.bottom, alpha(t.primary, 0), alpha(t.primary, 0.4f), Shader.TileMode.CLAMP));
        c.drawRect(card.left, card.bottom - 14 * d, card.right, card.bottom, tint);
        c.restore();
        return new RectF(card.left + 16 * d, card.top + 14 * d, card.right - 16 * d, card.bottom - 14 * d);
    }

    private RectF glassFrame(Canvas c, int w, int h) {
        RectF card = new RectF(4 * d, 2 * d, w - 4 * d, h - 8 * d);
        float r = Math.min(clamp(t.radiusDp, 8, 32) * d, card.height() / 2);
        c.save();
        c.clipPath(round(card, r));
        // The couple's colours glowing through frosted glass, like the app's Glass background.
        blob(c, card, 0.12f, 0.10f, 0.55f, alpha(t.primary, 0.7f));
        blob(c, card, 0.92f, 0.22f, 0.60f, alpha(t.accent, 0.7f));
        blob(c, card, 0.25f, 0.85f, 0.65f, alpha(t.sky, 0.55f));
        blob(c, card, 0.88f, 0.95f, 0.55f, alpha(t.soft, 0.8f));
        c.drawRect(card, fill(alpha(t.card, 0.62f)));
        c.restore();
        surface = blend(t.card, t.primary, 0.12f);
        c.drawRoundRect(inset(card, 0.5f * d), r, r, stroke(alpha(Color.WHITE, 0.7f), d));
        c.save();
        c.clipPath(round(card, r));
        c.drawRect(card.left, card.top, card.right, card.top + d, fill(alpha(Color.WHITE, 0.85f)));
        c.restore();
        return inset(card, 14 * d);
    }

    private RectF scrapbookFrame(Canvas c, int w, int h) {
        surface = t.paper;
        RectF card = new RectF(3 * d, 2 * d, w - 3 * d, h - 8 * d);
        float r = 3 * d;
        Paint fill = fill(t.paper);
        fill.setShadowLayer(6 * d, 0, 4 * d, alpha(t.scrapInk, 0.35f));
        c.drawRoundRect(card, r, r, fill);
        // Striped fabric photo corners holding the card down.
        float k = Math.min(28 * d, Math.min(card.width(), card.height()) / 3);
        Paint stripes = new Paint(Paint.ANTI_ALIAS_FLAG);
        float period = 11 * d;
        int cream = 0xFFFFF8EC;
        int gold = 0xFFF2C14E;
        stripes.setShader(new LinearGradient(
            0, 0, period * 0.7071f, -period * 0.7071f,
            new int[] {t.primary, t.primary, cream, cream, t.scrapInk, t.scrapInk, t.primary, t.primary, gold, gold},
            new float[] {0, 3 / 11f, 3 / 11f, 5 / 11f, 5 / 11f, 6 / 11f, 6 / 11f, 9 / 11f, 9 / 11f, 1},
            Shader.TileMode.REPEAT));
        float l = card.left, tp = card.top, rt = card.right, b = card.bottom;
        c.drawPath(triangle(l, tp, l + k, tp, l, tp + k), stripes);
        c.drawPath(triangle(rt, tp, rt - k, tp, rt, tp + k), stripes);
        c.drawPath(triangle(l, b, l + k, b, l, b - k), stripes);
        c.drawPath(triangle(rt, b, rt - k, b, rt, b - k), stripes);
        return new RectF(card.left + 14 * d, card.top + 12 * d, card.right - 14 * d, card.bottom - 12 * d);
    }

    private RectF neonFrame(Canvas c, int w, int h) {
        surface = t.card;
        RectF card = new RectF(8 * d, 8 * d, w - 8 * d, h - 8 * d);
        float r = Math.min(16 * d, card.height() / 2);
        Paint glow = fill(alpha(t.neonBlue, 0.55f));
        glow.setMaskFilter(new BlurMaskFilter(8 * d, BlurMaskFilter.Blur.NORMAL));
        c.drawRoundRect(card, r, r, glow);
        c.drawRoundRect(card, r, r, fill(t.card));
        c.save();
        c.clipPath(round(card, r));
        blob(c, card, 0.0f, 0.0f, 0.9f, alpha(t.neonPurple, 0.2f));
        blob(c, card, 1.0f, 1.0f, 0.8f, alpha(t.neonBlue, 0.16f));
        Paint grid = fill(alpha(t.neonBlue, 0.07f));
        float step = 16 * d;
        for (float x = card.left + step; x < card.right; x += step) c.drawRect(x, card.top, x + Math.max(1, d * 0.6f), card.bottom, grid);
        for (float y = card.top + step; y < card.bottom; y += step) c.drawRect(card.left, y, card.right, y + Math.max(1, d * 0.6f), grid);
        Paint inner = stroke(alpha(t.neonBlue, 0.5f), 6 * d);
        inner.setMaskFilter(new BlurMaskFilter(7 * d, BlurMaskFilter.Blur.NORMAL));
        c.drawRoundRect(card, r, r, inner);
        c.restore();
        c.drawRoundRect(inset(card, 0.5f * d), r, r, stroke(alpha(t.neonBlue, 0.6f), d));
        return inset(card, 13 * d);
    }

    private RectF brassFrame(Canvas c, int w, int h) {
        surface = t.card;
        RectF card = new RectF(3 * d, 2 * d, w - 3 * d, h - 7 * d);
        float r = 6 * d;
        Paint fill = fill(t.card);
        fill.setShadowLayer(6 * d, 0, 4 * d, alpha(0xFF3C280A, 0.45f));
        c.drawRoundRect(card, r, r, fill);
        c.save();
        c.clipPath(round(card, r));
        gear(c, card.right - 10 * d, card.bottom - 6 * d, Math.min(card.height() * 0.42f, 44 * d), alpha(t.brassDark, 0.1f));
        c.restore();
        c.drawRoundRect(inset(card, d), r, r, stroke(t.brass, 2 * d));
        c.drawRoundRect(inset(card, 3 * d), r - 2 * d, r - 2 * d, stroke(alpha(t.brassLight, 0.45f), 2 * d));
        float o = 9 * d;
        rivet(c, card.left + o, card.top + o);
        rivet(c, card.right - o, card.top + o);
        rivet(c, card.left + o, card.bottom - o);
        rivet(c, card.right - o, card.bottom - o);
        return new RectF(card.left + 16 * d, card.top + 14 * d, card.right - 16 * d, card.bottom - 12 * d);
    }

    private RectF stoneFrame(Canvas c, int w, int h) {
        surface = t.card;
        RectF card = new RectF(3 * d, 18 * d, w - 3 * d, h - 8 * d);
        float[] radii = {26 * d, 20 * d, 18 * d, 24 * d, 24 * d, 18 * d, 16 * d, 22 * d};
        Path stone = new Path();
        stone.addRoundRect(card, radii, Path.Direction.CW);
        Paint fill = fill(t.card);
        fill.setShadowLayer(9 * d, 0, 5 * d, alpha(0xFF2F4A2C, 0.4f));
        c.drawPath(stone, fill);
        c.drawPath(stone, stroke(alpha(t.leaf, 0.3f), d));
        grass(c, card.left + 18 * d, card.top + 3 * d);
        return new RectF(card.left + 16 * d, card.top + 12 * d, card.right - 16 * d, card.bottom - 12 * d);
    }

    // —— Pieces ——————————————————————————————————————————————————————————————

    private void chip(Canvas c, RectF r, String text, boolean strong) {
        int fillColor = strong ? t.primary : t.soft;
        int textColor = strong ? t.onPrimary : readable(t.ink, t.soft, 4.5);
        switch (t.skin) {
            case "pixel": {
                float p = Math.max(1, Math.round(2 * d));
                Paint f = fill(fillColor);
                f.setAntiAlias(false);
                c.drawRect(r, f);
                Paint lp = fill(alpha(t.ink, 0.82f));
                lp.setAntiAlias(false);
                c.drawRect(r.left, r.top - p, r.right, r.top, lp);
                c.drawRect(r.left, r.bottom, r.right, r.bottom + p, lp);
                c.drawRect(r.left - p, r.top, r.left, r.bottom, lp);
                c.drawRect(r.right, r.top, r.right + p, r.bottom, lp);
                c.drawRect(r.left, r.top, r.right, r.top + 3 * d, fill(alpha(Color.WHITE, 0.4f)));
                c.drawRect(r.left, r.bottom - 3 * d, r.right, r.bottom, fill(alpha(Color.BLACK, 0.14f)));
                break;
            }
            case "jelly": {
                float rr = r.height() / 2;
                Paint f = fill(fillColor);
                f.setShadowLayer(4 * d, 0, 3 * d, alpha(t.primary, 0.6f));
                c.drawRoundRect(r, rr, rr, f);
                c.save();
                c.clipPath(round(r, rr));
                c.drawRect(r.left, r.top, r.right, r.top + 4 * d, fill(alpha(Color.WHITE, 0.65f)));
                c.drawRect(r.left, r.bottom - 4 * d, r.right, r.bottom, fill(alpha(Color.BLACK, 0.1f)));
                c.restore();
                break;
            }
            case "glass": {
                float rr = r.height() / 2;
                c.drawRoundRect(r, rr, rr, fill(alpha(fillColor, strong ? 0.9f : 0.7f)));
                c.drawRoundRect(inset(r, 0.5f * d), rr, rr, stroke(alpha(Color.WHITE, 0.6f), d));
                break;
            }
            case "scrapbook": {
                Paint f = fill(strong ? fillColor : blend(t.paper, t.scrapInk, 0.08f));
                f.setShadowLayer(2 * d, 0, 1.5f * d, alpha(t.scrapInk, 0.3f));
                c.drawRoundRect(r, 3 * d, 3 * d, f);
                if (!strong) textColor = t.scrapInk;
                break;
            }
            case "cyberpunk": {
                float rr = 8 * d;
                if (strong) {
                    Paint f = new Paint(Paint.ANTI_ALIAS_FLAG);
                    f.setShader(new LinearGradient(r.left, 0, r.right, 0, t.neonBlue, t.neonPurple, Shader.TileMode.CLAMP));
                    f.setShadowLayer(6 * d, 0, 0, alpha(t.neonBlue, 0.75f));
                    c.drawRoundRect(r, rr, rr, f);
                    textColor = 0xFF06102A;
                } else {
                    c.drawRoundRect(r, rr, rr, fill(alpha(t.neonPurple, 0.14f)));
                    c.drawRoundRect(inset(r, 0.5f * d), rr, rr, stroke(alpha(t.neonPurple, 0.7f), d));
                    textColor = t.neonPurple;
                }
                break;
            }
            case "steampunk": {
                float rr = 6 * d;
                RectF ledge = new RectF(r.left, r.top + 3 * d, r.right, r.bottom + 3 * d);
                c.drawRoundRect(ledge, rr, rr, fill(t.brassDark));
                Paint f = new Paint(Paint.ANTI_ALIAS_FLAG);
                f.setShader(new LinearGradient(0, r.top, 0, r.bottom, strong ? t.brassLight : t.card, strong ? t.brass : blend(t.card, t.brassLight, 0.5f), Shader.TileMode.CLAMP));
                c.drawRoundRect(r, rr, rr, f);
                c.drawRoundRect(inset(r, d), rr, rr, stroke(t.brassDark, 2 * d));
                textColor = 0xFF3C280A;
                break;
            }
            case "nature": {
                float[] leafRadii = {14 * d, 14 * d, 5 * d, 5 * d, 14 * d, 14 * d, 5 * d, 5 * d};
                Path leaf = new Path();
                leaf.addRoundRect(r, leafRadii, Path.Direction.CW);
                Paint f = fill(fillColor);
                f.setShadowLayer(4 * d, 0, 3 * d, alpha(0xFF2F4A2C, 0.35f));
                c.drawPath(leaf, f);
                c.save();
                c.clipPath(leaf);
                c.drawRect(r.left, r.bottom - 3 * d, r.right, r.bottom, fill(alpha(t.leaf, 0.25f)));
                c.restore();
                break;
            }
            default: {
                float rr = Math.min(r.height() / 2, Math.max(6 * d, t.radiusDp * d));
                Paint f = fill(fillColor);
                if (t.shadows && strong) f.setShadowLayer(4 * d, 0, 2 * d, alpha(t.primary, 0.5f));
                c.drawRoundRect(r, rr, rr, f);
            }
        }
        String shown = neon || t.is("steampunk") ? text.toUpperCase(Locale.getDefault()) : text;
        TextPaint p = text(neon ? label : pixel ? body : small, neon ? 10 : pixel ? 12 : 12.5f, textColor);
        if (neon || t.is("steampunk")) p.setLetterSpacing(0.06f);
        p.clearShadowLayer();
        p.setTextAlign(Paint.Align.CENTER);
        fitWidth(p, shown, r.width() - 12 * d);
        Paint.FontMetrics fm = p.getFontMetrics();
        c.drawText(shown, r.centerX(), r.centerY() - (fm.ascent + fm.descent) / 2, p);
    }

    private void drawCouple(Canvas c, RectF area) {
        if (pixel) {
            Bitmap cat = picture(R.drawable.wpx_cat_love);
            Bitmap penguin = picture(R.drawable.wpx_penguin_love);
            Bitmap heart = picture(R.drawable.wpx_heart);
            int gap = 1;
            int lift = 4;
            int w = cat.getWidth() + gap + penguin.getWidth();
            int h = Math.max(cat.getHeight(), penguin.getHeight()) + lift;
            int s = Math.max(1, (int) Math.floor(Math.min(area.width() / w, area.height() / h)));
            float x = Math.round(area.centerX() - w * s / 2f);
            float y = Math.round(area.centerY() - h * s / 2f);
            Paint crisp = crisp();
            c.drawBitmap(cat, null, new RectF(x, y + (h - cat.getHeight()) * s, x + cat.getWidth() * s, y + h * s), crisp);
            float px = x + (cat.getWidth() + gap) * s;
            c.drawBitmap(penguin, null, new RectF(px, y + (h - penguin.getHeight()) * s, px + penguin.getWidth() * s, y + h * s), crisp);
            float hx = Math.round(x + (w - heart.getWidth()) * s / 2f);
            c.drawBitmap(heart, null, new RectF(hx, y, hx + heart.getWidth() * s, y + heart.getHeight() * s), crisp);
            return;
        }
        Bitmap cat = picture(R.drawable.wdc_cat_love);
        Bitmap penguin = picture(R.drawable.wdc_penguin_love);
        float overlap = 0.1f;
        float catW = cat.getWidth() * (area.height() / cat.getHeight());
        float penW = penguin.getWidth() * (area.height() / penguin.getHeight());
        float total = catW + penW * (1 - overlap);
        float scale = Math.min(1f, area.width() / total);
        float hgt = area.height() * scale;
        catW *= scale;
        penW *= scale;
        total = catW + penW * (1 - overlap);
        float x = area.centerX() - total / 2;
        float y = area.top + (area.height() - hgt) / 2;
        Paint smooth = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        c.drawBitmap(penguin, null, new RectF(x + catW - penW * overlap, y, x + total, y + hgt), smooth);
        c.drawBitmap(cat, null, new RectF(x, y, x + catW, y + hgt), smooth);
    }

    private void drawCritter(Canvas c, String name, RectF area) {
        if (pixel) {
            Bitmap b = picture(pixelId(name));
            int s = Math.max(1, (int) Math.floor(Math.min(area.width() / b.getWidth(), area.height() / b.getHeight())));
            float x = Math.round(area.centerX() - b.getWidth() * s / 2f);
            float y = Math.round(area.centerY() - b.getHeight() * s / 2f);
            c.drawBitmap(b, null, new RectF(x, y, x + b.getWidth() * s, y + b.getHeight() * s), crisp());
            return;
        }
        Bitmap b = picture(smoothId(name));
        float s = Math.min(area.width() / b.getWidth(), area.height() / b.getHeight());
        float bw = b.getWidth() * s;
        float bh = b.getHeight() * s;
        RectF dst = new RectF(area.centerX() - bw / 2, area.centerY() - bh / 2, area.centerX() + bw / 2, area.centerY() + bh / 2);
        c.drawBitmap(b, null, dst, new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG));
    }

    private static int pixelId(String name) {
        switch (name) {
            case "cat_love":
                return R.drawable.wpx_cat_love;
            case "penguin_love":
                return R.drawable.wpx_penguin_love;
            case "penguin_curious":
                return R.drawable.wpx_penguin_curious;
            case "penguin_cheer":
                return R.drawable.wpx_penguin_cheer;
            case "seal_wave":
                return R.drawable.wpx_seal_wave;
            default:
                return R.drawable.wpx_seal_sleep;
        }
    }

    private static int smoothId(String name) {
        switch (name) {
            case "cat_love":
                return R.drawable.wdc_cat_love;
            case "penguin_love":
                return R.drawable.wdc_penguin_love;
            case "penguin_curious":
                return R.drawable.wdc_penguin_curious;
            case "penguin_cheer":
                return R.drawable.wdc_penguin_cheer;
            case "seal_wave":
                return R.drawable.wdc_seal_wave;
            default:
                return R.drawable.wdc_seal_sleep;
        }
    }

    private void blob(Canvas c, RectF card, float fx, float fy, float size, int color) {
        float cx = card.left + card.width() * fx;
        float cy = card.top + card.height() * fy;
        float radius = Math.max(card.width(), card.height()) * size;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new RadialGradient(cx, cy, radius, color, color & 0x00FFFFFF, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, radius, p);
    }

    private void rivet(Canvas c, float x, float y) {
        c.drawCircle(x, y, 3.6f * d, fill(t.brassDark));
        c.drawCircle(x, y, 2.8f * d, fill(t.brass));
        c.drawCircle(x - 0.4f * d, y - 0.4f * d, 1.5f * d, fill(t.brassLight));
    }

    private void gear(Canvas c, float cx, float cy, float radius, int color) {
        Paint p = stroke(color, radius * 0.11f);
        p.setStrokeCap(Paint.Cap.ROUND);
        c.drawCircle(cx, cy, radius * 0.44f, p);
        c.drawCircle(cx, cy, radius * 0.16f, p);
        for (int i = 0; i < 8; i++) {
            double a = Math.PI / 4 * i;
            float x1 = cx + (float) Math.cos(a) * radius * 0.56f;
            float y1 = cy + (float) Math.sin(a) * radius * 0.56f;
            float x2 = cx + (float) Math.cos(a) * radius * 0.76f;
            float y2 = cy + (float) Math.sin(a) * radius * 0.76f;
            c.drawLine(x1, y1, x2, y2, p);
        }
    }

    /** A tuft of grass with a flower (the app's Nature cards), its roots at (x, base). */
    private void grass(Canvas c, float x, float base) {
        float s = d * 1.25f;
        float top = base - 18 * s;
        Paint blade = stroke(0xFF5F8A58, 1.6f * s);
        blade.setStrokeCap(Paint.Cap.ROUND);
        float[][] q = {
            {6, 18, 7, 10, 10, 5}, {10, 18, 10, 12, 7, 8}, {14, 18, 16, 9, 20, 4}, {19, 18, 18, 12, 15, 9},
            {24, 18, 25, 11, 28, 7}, {30, 18, 31, 9, 35, 5}, {34, 18, 33, 12, 30, 9},
        };
        for (float[] b : q) {
            Path p = new Path();
            p.moveTo(x + b[0] * s, top + b[1] * s);
            p.quadTo(x + b[2] * s, top + b[3] * s, x + b[4] * s, top + b[5] * s);
            c.drawPath(p, blade);
        }
        Paint stem = stroke(0xFF5F8A58, 1.2f * s);
        c.drawLine(x + 38 * s, top + 18 * s, x + 38 * s, top + 9 * s, stem);
        c.drawCircle(x + 38 * s, top + 7 * s, 3.4f * s, fill(0xFFF4A6C1));
        c.drawCircle(x + 38 * s, top + 7 * s, 1.3f * s, fill(0xFFF6D365));
    }

    // —— Text ——————————————————————————————————————————————————————————————————

    private static final class Line {
        final String text;
        final TextPaint paint;
        final float gap;
        final boolean optional;
        final boolean tight;
        final int maxLines;
        private StaticLayout layout;

        private Line(String text, TextPaint paint, float gap, boolean optional, boolean tight, int maxLines) {
            this.text = text;
            this.paint = paint;
            this.gap = gap;
            this.optional = optional;
            this.tight = tight;
            this.maxLines = maxLines;
        }

        static Line of(String text, TextPaint paint, float gap, boolean optional) {
            return new Line(text, paint, gap, optional, false, 1);
        }

        /** Text that may wrap onto a second line before it is cut short. */
        static Line wrap(String text, TextPaint paint, float gap) {
            return new Line(text, paint, gap, false, false, 2);
        }

        /** A big word or number: spaced by its own ink, not the font's line height. */
        static Line tight(String text, TextPaint paint) {
            return new Line(text, paint, 0, false, true, 1);
        }

        /** Lays out wrapping text at the width it will be drawn at. */
        void measure(float width, Layout.Alignment alignment) {
            if (maxLines <= 1) return;
            layout = StaticLayout.Builder.obtain(text, 0, text.length(), paint, Math.max(1, (int) width))
                .setAlignment(alignment)
                .setIncludePad(false)
                .setMaxLines(maxLines)
                .setEllipsize(TextUtils.TruncateAt.END)
                .build();
        }

        float height() {
            if (layout != null) return layout.getHeight();
            if (tight) {
                Rect r = new Rect();
                paint.getTextBounds(text, 0, text.length(), r);
                return r.height();
            }
            Paint.FontMetrics fm = paint.getFontMetrics();
            return fm.descent - fm.ascent;
        }

        float baselineOffset() {
            if (tight) {
                Rect r = new Rect();
                paint.getTextBounds(text, 0, text.length(), r);
                return -r.top;
            }
            return -paint.getFontMetrics().ascent;
        }
    }

    /** Lines centred in the area, dropping optional ones from the end if they don't fit. */
    private void stack(Canvas c, RectF area, List<Line> lines) {
        for (Line l : lines) {
            l.paint.setTextAlign(l.maxLines > 1 ? Paint.Align.LEFT : Paint.Align.CENTER);
            l.measure(area.width(), Layout.Alignment.ALIGN_CENTER);
        }
        List<Line> use = fitLines(area, lines);
        float y = area.top + Math.max(0, (area.height() - total(use)) / 2);
        for (Line l : use) {
            y += l.gap;
            if (l.layout != null) {
                c.save();
                c.translate(area.left, y);
                l.layout.draw(c);
                c.restore();
            } else {
                String s = TextUtils.ellipsize(l.text, l.paint, area.width(), TextUtils.TruncateAt.END).toString();
                c.drawText(s, area.centerX(), y + l.baselineOffset(), l.paint);
            }
            y += l.height();
        }
    }

    /** Lines from the top left of the area (the question widget's words column). */
    private void stackLeft(Canvas c, RectF area, List<Line> lines) {
        for (Line l : lines) {
            l.paint.setTextAlign(Paint.Align.LEFT);
            l.measure(area.width(), Layout.Alignment.ALIGN_NORMAL);
        }
        List<Line> use = fitLines(area, lines);
        float y = area.top + Math.max(0, (area.height() - total(use)) / 2);
        for (Line l : use) {
            y += l.gap;
            if (l.layout != null) {
                c.save();
                c.translate(area.left, y);
                l.layout.draw(c);
                c.restore();
            } else {
                String s = TextUtils.ellipsize(l.text, l.paint, area.width(), TextUtils.TruncateAt.END).toString();
                c.drawText(s, area.left, y + l.baselineOffset(), l.paint);
            }
            y += l.height();
        }
    }

    private static List<Line> fitLines(RectF area, List<Line> lines) {
        List<Line> use = new ArrayList<>(lines);
        while (total(use) > area.height()) {
            int drop = -1;
            for (int i = use.size() - 1; i >= 0; i--) {
                if (use.get(i).optional) {
                    drop = i;
                    break;
                }
            }
            if (drop < 0) break;
            use.remove(drop);
        }
        return use;
    }

    private static float total(List<Line> lines) {
        float sum = 0;
        for (Line l : lines) sum += l.gap + l.height();
        return sum;
    }

    private TextPaint text(Typeface face, float sizeDp, int color) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(face);
        p.setTextSize(sizeDp * d);
        p.setColor(color);
        if (pixel) p.setFontFeatureSettings("'liga' 0"); // its "fi" ligature reads as "A" (see skins.css)
        return p;
    }

    /** The big number or word, as large as fits. */
    private TextPaint big(String s, float maxWidth, float maxSize) {
        TextPaint p = text(display, 1, ink);
        p.setTextSize(Math.max(12 * d, maxSize));
        fitWidth(p, s, maxWidth);
        if (neon) p.setShadowLayer(6 * d, 0, 0, alpha(t.neonBlue, 0.8f));
        return p;
    }

    private TextPaint labelPaint(float sizeDp) {
        TextPaint p = text(label, sizeDp * labelScale, accentText);
        if (labelCaps) p.setLetterSpacing(neon ? 0.12f : 0.08f);
        if (neon) p.setShadowLayer(4 * d, 0, 0, alpha(t.neonBlue, 0.7f));
        return p;
    }

    private String caps(String s) {
        return labelCaps ? s.toUpperCase(Locale.getDefault()) : s;
    }

    private void fitWidth(TextPaint p, String s, float maxWidth) {
        float w = p.measureText(s);
        if (w > maxWidth && w > 0) p.setTextSize(Math.max(9 * d, p.getTextSize() * maxWidth / w));
    }

    // —— Small helpers —————————————————————————————————————————————————————————

    private Typeface font(int id) {
        synchronized (FONTS) {
            Typeface face = FONTS.get(id);
            if (face == null) {
                try {
                    face = ResourcesCompat.getFont(context, id);
                } catch (Resources.NotFoundException e) {
                    face = null;
                }
                if (face == null) face = Typeface.DEFAULT_BOLD;
                FONTS.put(id, face);
            }
            return face;
        }
    }

    private Bitmap picture(int id) {
        synchronized (PICTURES) {
            Bitmap b = PICTURES.get(id);
            if (b == null) {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inScaled = false;
                b = BitmapFactory.decodeResource(context.getResources(), id, o);
                PICTURES.put(id, b);
            }
            return b;
        }
    }

    private static Paint crisp() {
        Paint p = new Paint();
        p.setFilterBitmap(false);
        p.setAntiAlias(false);
        p.setDither(false);
        return p;
    }

    private static Paint fill(int color) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.FILL);
        p.setColor(color);
        return p;
    }

    private static Paint stroke(int color, float width) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width);
        p.setColor(color);
        return p;
    }

    private static Path round(RectF r, float radius) {
        Path p = new Path();
        p.addRoundRect(r, radius, radius, Path.Direction.CW);
        return p;
    }

    private static Path triangle(float x1, float y1, float x2, float y2, float x3, float y3) {
        Path p = new Path();
        p.moveTo(x1, y1);
        p.lineTo(x2, y2);
        p.lineTo(x3, y3);
        p.close();
        return p;
    }

    private static RectF inset(RectF r, float by) {
        return new RectF(r.left + by, r.top + by, r.right - by, r.bottom - by);
    }

    private static float clamp(float v, float lo, float hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    /** The colour with its see-through-ness multiplied by f. */
    private static int alpha(int color, float f) {
        int a = Math.round(Color.alpha(color) * clamp(f, 0, 1));
        return (color & 0x00FFFFFF) | (a << 24);
    }

    private static int blend(int from, int to, float f) {
        f = clamp(f, 0, 1);
        int a = Math.round(Color.alpha(from) + (Color.alpha(to) - Color.alpha(from)) * f);
        int r = Math.round(Color.red(from) + (Color.red(to) - Color.red(from)) * f);
        int g = Math.round(Color.green(from) + (Color.green(to) - Color.green(from)) * f);
        int b = Math.round(Color.blue(from) + (Color.blue(to) - Color.blue(from)) * f);
        return Color.argb(a, r, g, b);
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
        int opaque = color | 0xFF000000;
        int bg = on | 0xFF000000;
        if (contrast(opaque, bg) >= target) return opaque;
        int toward = luminance(bg) > 0.4 ? 0xFF1E1220 : 0xFFFFFFFF;
        for (int i = 1; i <= 10; i++) {
            int c = blend(opaque, toward, i / 10f);
            if (contrast(c, bg) >= target) return c;
        }
        return toward;
    }
}
