package com.dersasistani.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Küçük widget: şu anki ya da sıradaki ders, temanın renginde; az bilgi, büyük yazı */
public class NextWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    static void refresh(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, NextWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = build(context);
        for (int id : ids) m.updateAppWidget(id, v);
    }

    private static RemoteViews build(Context context) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_next);
        v.setOnClickPendingIntent(R.id.n_root, Widgets.link(context, 10, "dersasistani://bugun"));
        JSONObject data = Widgets.read(context);
        v.setInt(R.id.n_bg, "setColorFilter", Widgets.accent(data));

        Calendar now = Calendar.getInstance();
        String today = Widgets.dateKey(now);
        Calendar tm = (Calendar) now.clone();
        tm.add(Calendar.DAY_OF_MONTH, 1);
        String tomorrow = Widgets.dateKey(tm);
        int nowMin = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);

        JSONObject current = null, next = null, tomorrowFirst = null;
        int left = 0;
        try {
            JSONArray arr = data != null ? data.optJSONArray("items") : null;
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject e = arr.getJSONObject(i);
                    String st = e.optString("status");
                    if ("cancelled".equals(st) || "postponed".equals(st)) continue;
                    String date = e.optString("date");
                    int s = Widgets.minutes(e.optString("start")), en = Widgets.minutes(e.optString("end"));
                    if (today.equals(date)) {
                        if (s <= nowMin && en > nowMin && current == null) current = e;
                        else if (s > nowMin) {
                            left++;
                            if (next == null || s < Widgets.minutes(next.optString("start"))) next = e;
                        }
                    } else if (tomorrow.equals(date)) {
                        if (tomorrowFirst == null || e.optString("start").compareTo(tomorrowFirst.optString("start")) < 0) tomorrowFirst = e;
                    }
                }
            }
        } catch (Exception ignored) {
            // veri bozuksa boş görünüm
        }

        if (current != null) {
            v.setTextViewText(R.id.n_label, "ŞU AN");
            v.setTextViewText(R.id.n_title, current.optString("title"));
            v.setTextViewText(R.id.n_time, current.optString("start") + " – " + current.optString("end"));
            v.setTextViewText(R.id.n_foot, next != null ? "Sonra " + next.optString("start") + " · " + next.optString("title") : "Bugünün son dersi");
        } else if (next != null) {
            v.setTextViewText(R.id.n_label, "SIRADAKİ DERS");
            v.setTextViewText(R.id.n_title, next.optString("title"));
            v.setTextViewText(R.id.n_time, next.optString("start") + " – " + next.optString("end"));
            v.setTextViewText(R.id.n_foot, left > 1 ? "Bugün " + left + " ders kaldı" : "Bugünün son dersi");
        } else {
            v.setTextViewText(R.id.n_label, "BUGÜN");
            v.setTextViewText(R.id.n_title, "Ders kalmadı");
            v.setTextViewText(R.id.n_time, tomorrowFirst != null ? "Yarın ilk ders " + tomorrowFirst.optString("start") : "Yarın ders yok");
            v.setTextViewText(R.id.n_foot, tomorrowFirst != null ? tomorrowFirst.optString("title") : "İyi dinlenmeler");
        }
        return v;
    }
}
