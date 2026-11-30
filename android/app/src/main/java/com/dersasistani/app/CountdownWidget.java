package com.dersasistani.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Geri sayım widget'ı: en yakın proje / sınav / etkinliğe kalan gün, büyük rakamla */
public class CountdownWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    static void refresh(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, CountdownWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = build(context);
        for (int id : ids) m.updateAppWidget(id, v);
    }

    private static String kindLabel(String k) {
        return "exam".equals(k) ? "SINAV" : "task".equals(k) ? "TESLİM" : "ETKİNLİK";
    }

    private static RemoteViews build(Context context) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);
        v.setOnClickPendingIntent(R.id.c_root, Widgets.link(context, 30, "dersasistani://bugun"));
        JSONObject data = Widgets.read(context);
        int accent = Widgets.accent(data);
        v.setTextColor(R.id.c_days, accent);
        v.setTextColor(R.id.c_label, accent);
        v.setInt(R.id.c_icon, "setColorFilter", accent);
        String today = Widgets.dateKey(Calendar.getInstance());
        JSONArray cd = data != null ? data.optJSONArray("countdown") : null;
        JSONObject first = null, second = null;
        if (cd != null) {
            for (int i = 0; i < cd.length(); i++) {
                JSONObject c = cd.optJSONObject(i);
                if (c == null || c.optString("date").compareTo(today) < 0) continue;
                if (first == null) first = c;
                else if (second == null) second = c;
            }
        }
        if (first == null) {
            v.setTextViewText(R.id.c_label, "GERİ SAYIM");
            v.setTextViewText(R.id.c_days, "—");
            v.setViewVisibility(R.id.c_unit, View.GONE);
            v.setTextViewText(R.id.c_title, "Yaklaşan bir şey yok");
            v.setTextViewText(R.id.c_date, "Tarihli görev ya da etkinlik ekleyin");
            v.setViewVisibility(R.id.c_next, View.GONE);
            return v;
        }
        int days = Widgets.daysBetween(today, first.optString("date"));
        String kind = first.optString("kind");
        v.setTextViewText(R.id.c_label, kindLabel(kind));
        v.setImageViewResource(R.id.c_icon, "exam".equals(kind) ? R.drawable.ic_w_school : "task".equals(kind) ? R.drawable.ic_w_flag : R.drawable.ic_w_event);
        v.setTextViewText(R.id.c_days, days == 0 ? "Bugün" : String.valueOf(days));
        v.setViewVisibility(R.id.c_unit, days == 0 ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.c_unit, " gün");
        v.setTextViewText(R.id.c_title, first.optString("title"));
        v.setTextViewText(R.id.c_date, Widgets.shortDate(first.optString("date")));
        if (days <= 3) v.setTextColor(R.id.c_days, 0xFFE0453A);
        if (second != null) {
            int d2 = Widgets.daysBetween(today, second.optString("date"));
            v.setViewVisibility(R.id.c_next, View.VISIBLE);
            v.setTextViewText(R.id.c_next, "Sonra: " + second.optString("title") + " · " + d2 + " gün");
        } else {
            v.setViewVisibility(R.id.c_next, View.GONE);
        }
        return v;
    }
}
