package com.blublub.app.widgets;

import android.graphics.Color;
import org.json.JSONObject;

/**
 * The app style ("skin") and colours the widgets are drawn in. The app reads them from what is on
 * its screen right now and sends them along (src/spa/phone.ts), so the widgets always match the
 * style and colours the couple picked. Until the app has sent anything: the default BLUBLUB look.
 */
final class WidgetTheme {

    static final String[] SKINS = {
        "classic", "pixel", "jelly", "glass", "scrapbook", "cyberpunk", "steampunk", "nature", "manga",
        "modern",
    };

    final String skin;
    final int background;
    final int card;
    final int ink;
    final int muted;
    final int primary;
    final int onPrimary;
    final int soft;
    final int accent;
    final int sky;
    final int border;
    final float radiusDp;
    final boolean shadows;
    final float shadowStrength;
    // Colours some styles bring along.
    final int paper;
    final int scrapInk;
    final int brass;
    final int brassDark;
    final int brassLight;
    final int leaf;
    final int neonBlue;
    final int neonPurple;

    private WidgetTheme(JSONObject o) {
        skin = known(o.optString("skin", "classic"));
        background = color(o, "background", 0xFFFFF7FB);
        card = color(o, "card", 0xFFFFFFFF);
        ink = color(o, "ink", 0xFF3F2A3A);
        muted = color(o, "muted", 0xFF8A6B7A);
        primary = color(o, "primary", 0xFFFFAFCC);
        onPrimary = color(o, "onPrimary", 0xFF3F2A3A);
        soft = color(o, "soft", 0xFFFFC8DD);
        accent = color(o, "accent", 0xFFCDB4DB);
        sky = color(o, "sky", 0xFFA2D2FF);
        border = color(o, "border", 0xFFF5D6E4);
        radiusDp = (float) Math.max(0, Math.min(40, o.optDouble("radius", 20)));
        shadows = o.optBoolean("shadows", true);
        shadowStrength = (float) Math.max(0, Math.min(1, o.optDouble("shadowStrength", 0.32)));
        paper = color(o, "paper", 0xFFF8EFDF);
        scrapInk = color(o, "scrapInk", 0xFF3B2A1A);
        brass = color(o, "brass", 0xFFB08D57);
        brassDark = color(o, "brassDark", 0xFF7A5A2B);
        brassLight = color(o, "brassLight", 0xFFE9D29A);
        leaf = color(o, "leaf", 0xFF6F9A6A);
        neonBlue = color(o, "neonBlue", 0xFF6EE8FF);
        neonPurple = color(o, "neonPurple", 0xFFC59CFF);
    }

    static WidgetTheme from(JSONObject o) {
        return new WidgetTheme(o != null ? o : new JSONObject());
    }

    boolean is(String name) {
        return skin.equals(name);
    }

    private static String known(String skin) {
        for (String s : SKINS) {
            if (s.equals(skin)) return s;
        }
        return "classic";
    }

    private static int color(JSONObject o, String key, int fallback) {
        String value = o.optString(key, "");
        if (value.isEmpty()) return fallback;
        try {
            return Color.parseColor(value);
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }
}
