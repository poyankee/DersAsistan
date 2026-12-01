package com.dersasistani.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** Widget'ların ortak yardımcıları: kayıtlı veri, tema rengi, bağlantılar ve hepsini yenileme */
final class Widgets {
    static final String PREFS = "CapacitorStorage";
    static final String KEY = "widget-v1";
    static final String[] MONTHS = {"Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"};
    static final String[] DAYS = {"Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"};
    static final String[] DAYS_SHORT = {"Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"};

    private Widgets() {}

    /** Uygulamanın son kaydettiği widget verisi (yoksa null) */
    static JSONObject read(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY, null);
            return raw == null ? null : new JSONObject(raw);
        } catch (Exception e) {
            return null;
        }
    }

    static int parseColor(String c, int fallback) {
        try {
            return Color.parseColor(c);
        } catch (Exception e) {
            return fallback;
        }
    }

    /** Temanın ana rengi (v3 verisinde hazır; eskilerde ana renk adından) */
    static int accent(JSONObject data) {
        if (data != null) {
            JSONObject t = data.optJSONObject("theme");
            if (t != null) return parseColor(t.optString("a"), 0xFF8B6A52);
            switch (data.optString("accent", "")) {
                case "mavi": return 0xFF2F6FED;
                case "turkuaz": return 0xFF0E8C9C;
                case "yesil": return 0xFF1B9A63;
                case "turuncu": return 0xFFF0672A;
                case "pembe": return 0xFFE0408F;
                case "kirmizi": return 0xFFDF3348;
                case "mor": return 0xFF6542F0;
                default: break;
            }
        }
        return 0xFF8B6A52;
    }

    static int accentSoft(JSONObject data) {
        JSONObject t = data != null ? data.optJSONObject("theme") : null;
        return t != null ? parseColor(t.optString("soft"), 0xFFF3ECE6) : 0xFFF3ECE6;
    }

    static PendingIntent link(Context context, int code, String uri) {
        Intent i = new Intent(context, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (uri != null) {
            i.setAction(Intent.ACTION_VIEW);
            i.setData(Uri.parse(uri));
        }
        return PendingIntent.getActivity(context, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static String dateKey(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static int minutes(String hm) {
        try {
            String[] p = hm.split(":");
            return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]);
        } catch (Exception e) {
            return 0;
        }
    }

    /** İki YYYY-MM-DD tarihi arasındaki gün farkı */
    static int daysBetween(String from, String to) {
        try {
            Calendar a = Calendar.getInstance();
            Calendar b = Calendar.getInstance();
            String[] f = from.split("-");
            String[] t = to.split("-");
            a.set(Integer.parseInt(f[0]), Integer.parseInt(f[1]) - 1, Integer.parseInt(f[2]), 12, 0, 0);
            b.set(Integer.parseInt(t[0]), Integer.parseInt(t[1]) - 1, Integer.parseInt(t[2]), 12, 0, 0);
            return Math.round((b.getTimeInMillis() - a.getTimeInMillis()) / 86400000f);
        } catch (Exception e) {
            return 0;
        }
    }

    /** "17.12" + kısa gün */
    static String shortDate(String iso) {
        try {
            String[] p = iso.split("-");
            Calendar c = Calendar.getInstance();
            c.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
            return Integer.parseInt(p[2]) + " " + MONTHS[Integer.parseInt(p[1]) - 1].substring(0, 3) + " " + DAYS_SHORT[c.get(Calendar.DAY_OF_WEEK) - 1];
        } catch (Exception e) {
            return iso;
        }
    }

    static final String ACTIONS = "widget-actions";

    /** Widget'tan gelen işlemi sıraya ekler (ör. görev tamamlandı); uygulama açılınca uygulanır */
    static synchronized void queueAction(Context context, String type, String id) {
        try {
            SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONArray arr = new JSONArray(p.getString(ACTIONS, "[]"));
            JSONObject o = new JSONObject();
            o.put("type", type);
            o.put("id", id);
            o.put("at", System.currentTimeMillis());
            arr.put(o);
            p.edit().putString(ACTIONS, arr.toString()).apply();
        } catch (Exception ignored) {
            // sıraya yazılamazsa işlem uygulamada yapılır
        }
    }

    /** Sırada bekleyen işlemlerin kimlikleri (widget'ı çizerken gizlemek için) */
    static java.util.Set<String> pendingIds(Context context, String type) {
        java.util.Set<String> out = new java.util.HashSet<>();
        try {
            JSONArray arr = new JSONArray(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(ACTIONS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o != null && type.equals(o.optString("type"))) out.add(o.optString("id"));
            }
        } catch (Exception ignored) {
            // bozuk liste: boş say
        }
        return out;
    }

    /** Bekleyen işlemleri verir ve sırayı boşaltır */
    static synchronized String takeActions(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = p.getString(ACTIONS, "[]");
        p.edit().remove(ACTIONS).apply();
        return raw;
    }

    private static boolean has(Context context, Class<?> cls) {
        int[] ids = AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, cls));
        return ids != null && ids.length > 0;
    }

    /** Ana ekrandaki tüm Ders Asistanı widget'larını yeniler */
    static void refreshAll(Context context) {
        try { TodayWidget.refreshAll(context); } catch (Exception ignored) { }
        try { if (has(context, NextWidget.class)) NextWidget.refresh(context); } catch (Exception ignored) { }
        try { if (has(context, RemindWidget.class)) RemindWidget.refresh(context); } catch (Exception ignored) { }
        try { if (has(context, CountdownWidget.class)) CountdownWidget.refresh(context); } catch (Exception ignored) { }
    }
}
