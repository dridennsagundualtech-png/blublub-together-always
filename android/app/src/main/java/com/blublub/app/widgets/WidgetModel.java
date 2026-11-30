package com.blublub.app.widgets;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the widgets show, as last handed over by the app (src/lib/widget-data.ts). It carries
 * what the widgets need to stay right on their own while the app is closed: the day you got
 * together (the days are counted here), two weeks of questions and the special days coming up.
 */
final class WidgetModel {

    static final String PREFS = "blublub_widgets";
    static final String KEY_DATA = "data";

    static final class Special {
        final Calendar date;
        final String time; // "HH:MM" or null
        final String title;
        final String kind; // anniversary | birthday | plan

        Special(Calendar date, String time, String title, String kind) {
            this.date = date;
            this.time = time;
            this.title = title;
            this.kind = kind;
        }

        int daysFrom(Calendar today) {
            return daysBetween(today, date);
        }
    }

    boolean hasData;
    boolean signedIn;
    boolean paired;
    String me = "";
    String partner;
    Calendar together;
    final Map<String, String> questions = new HashMap<>();
    String answeredDay;
    boolean answeredMe;
    boolean answeredPartner;
    final List<Special> specials = new ArrayList<>();
    WidgetTheme theme = WidgetTheme.from(null);
    /** The partner's latest shared feeling: its name, their note, when (ms), its pixel picture. */
    String feelingLabel;
    String feelingNote;
    long feelingAt;
    byte[] feelingArt;

    static WidgetModel load(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_DATA, null);
        return raw == null ? new WidgetModel() : parse(raw);
    }

    static WidgetModel parse(String raw) {
        WidgetModel m = new WidgetModel();
        try {
            JSONObject o = new JSONObject(raw);
            m.theme = WidgetTheme.from(o.optJSONObject("theme"));
            m.signedIn = o.optBoolean("signedIn", false);
            m.paired = o.optBoolean("paired", false);
            m.me = o.optString("me", "");
            m.partner = o.isNull("partner") ? null : o.optString("partner", null);
            m.together = o.isNull("together") ? null : parseDay(o.optString("together", ""));
            JSONArray questions = o.optJSONArray("questions");
            if (questions != null) {
                for (int i = 0; i < questions.length(); i++) {
                    JSONObject q = questions.getJSONObject(i);
                    m.questions.put(q.getString("day"), q.getString("text"));
                }
            }
            JSONObject answered = o.optJSONObject("answered");
            if (answered != null) {
                m.answeredDay = answered.optString("day", null);
                m.answeredMe = answered.optBoolean("me", false);
                m.answeredPartner = answered.optBoolean("partner", false);
            }
            JSONArray specials = o.optJSONArray("specials");
            if (specials != null) {
                for (int i = 0; i < specials.length(); i++) {
                    JSONObject s = specials.getJSONObject(i);
                    Calendar date = parseDay(s.optString("date", ""));
                    if (date == null) continue;
                    String time = s.isNull("time") ? null : s.optString("time", null);
                    m.specials.add(new Special(date, time, s.optString("title", ""), s.optString("kind", "plan")));
                }
            }
            JSONObject feeling = o.optJSONObject("feeling");
            if (feeling != null) {
                m.feelingLabel = feeling.optString("label", "");
                m.feelingNote = feeling.isNull("note") ? null : feeling.optString("note", null);
                m.feelingAt = feeling.optLong("at", 0);
                String art = feeling.isNull("art") ? null : feeling.optString("art", null);
                if (art != null && !art.isEmpty()) {
                    try {
                        m.feelingArt = android.util.Base64.decode(art, android.util.Base64.DEFAULT);
                    } catch (IllegalArgumentException e) {
                        m.feelingArt = null;
                    }
                }
            }
            m.hasData = true;
        } catch (JSONException e) {
            return new WidgetModel();
        }
        return m;
    }

    /** Whole days since you got together (0 on the day itself). */
    int daysTogether(Calendar today) {
        return together == null ? 0 : Math.max(0, daysBetween(together, today));
    }

    boolean isAnniversary(Calendar today) {
        return together != null
            && together.get(Calendar.MONTH) == today.get(Calendar.MONTH)
            && together.get(Calendar.DAY_OF_MONTH) == today.get(Calendar.DAY_OF_MONTH)
            && daysTogether(today) > 0;
    }

    /** The next special day from today on (today included), or null. */
    Special nextSpecial(Calendar today) {
        for (Special s : specials) {
            if (s.daysFrom(today) >= 0) return s;
        }
        return null;
    }

    /** Today's question, by the app's question day (counted in UTC, like the app). */
    String questionToday() {
        return questions.get(questionDay());
    }

    boolean answeredToday() {
        return questionDay().equals(answeredDay);
    }

    static String questionDay() {
        Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        return String.format(
            Locale.US,
            "%04d-%02d-%02d",
            utc.get(Calendar.YEAR),
            utc.get(Calendar.MONTH) + 1,
            utc.get(Calendar.DAY_OF_MONTH)
        );
    }

    static Calendar today() {
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c;
    }

    /** "YYYY-MM-DD" → that day at midnight, phone time. */
    static Calendar parseDay(String iso) {
        if (iso == null || iso.length() < 10) return null;
        try {
            int y = Integer.parseInt(iso.substring(0, 4));
            int mo = Integer.parseInt(iso.substring(5, 7));
            int d = Integer.parseInt(iso.substring(8, 10));
            Calendar c = Calendar.getInstance();
            c.clear();
            c.set(y, mo - 1, d, 0, 0, 0);
            return c;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** Days from a to b (rounded, so summer-time changes don't matter). */
    static int daysBetween(Calendar a, Calendar b) {
        return (int) Math.round((b.getTimeInMillis() - a.getTimeInMillis()) / 86_400_000.0);
    }
}
