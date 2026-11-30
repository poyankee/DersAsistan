package com.dersasistani.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** "Unutma" widget'ı: yazılmamış ders kayıtları, beklenen ödemeler, geciken görevler, yaklaşan teslim */
public class RemindWidget extends AppWidgetProvider {

    private static final int[] ROW = {R.id.r_row0, R.id.r_row1, R.id.r_row2};
    private static final int[] BG = {R.id.r_bg0, R.id.r_bg1, R.id.r_bg2};
    private static final int[] ICO = {R.id.r_ico0, R.id.r_ico1, R.id.r_ico2};
    private static final int[] TITLE = {R.id.r_title0, R.id.r_title1, R.id.r_title2};
    private static final int[] SUB = {R.id.r_sub0, R.id.r_sub1, R.id.r_sub2};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    static void refresh(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, RemindWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = build(context);
        for (int id : ids) m.updateAppWidget(id, v);
    }

    private static RemoteViews build(Context context) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_remind);
        JSONObject data = Widgets.read(context);
        int accent = Widgets.accent(data);
        int soft = Widgets.accentSoft(data);
        v.setInt(R.id.r_dot, "setColorFilter", accent);

        // Her satır: simge, başlık, açıklama
        List<Object[]> rows = new ArrayList<>();
        String target = "dersasistani://bugun";
        JSONObject r = data != null ? data.optJSONObject("remind") : null;
        if (r != null) {
            int book = r.optInt("book"), pay = r.optInt("pay"), late = r.optInt("late"), today = r.optInt("today"), bills = r.optInt("bills");
            if (book > 0) { rows.add(new Object[]{R.drawable.ic_w_book, book + " ders kaydı", "konusu yazılmadı"}); target = "dersasistani://defter"; }
            if (pay > 0) rows.add(new Object[]{R.drawable.ic_w_wallet, pay + " ödeme", "öğrencilerden bekleniyor"});
            if (late > 0) rows.add(new Object[]{R.drawable.ic_w_alarm, late + " görev gecikti", r.optString("lateTitle")});
            else if (today > 0) rows.add(new Object[]{R.drawable.ic_w_check, today + " görev", "bugün bitmeli"});
            if (bills > 0) rows.add(new Object[]{R.drawable.ic_w_receipt, bills + " ödemem", "son günü yaklaşıyor"});
        }
        JSONArray cd = data != null ? data.optJSONArray("countdown") : null;
        if (cd != null && cd.length() > 0) {
            JSONObject c = cd.optJSONObject(0);
            int days = Widgets.daysBetween(Widgets.dateKey(Calendar.getInstance()), c.optString("date"));
            if (days <= 7) rows.add(new Object[]{R.drawable.ic_w_hourglass, days == 0 ? "Bugün" : days + " gün kaldı", c.optString("title")});
        }
        v.setOnClickPendingIntent(R.id.r_root, Widgets.link(context, 20, target));

        for (int i = 0; i < ROW.length; i++) {
            if (i < rows.size()) {
                Object[] x = rows.get(i);
                v.setViewVisibility(ROW[i], View.VISIBLE);
                v.setInt(BG[i], "setColorFilter", soft);
                v.setImageViewResource(ICO[i], (Integer) x[0]);
                v.setInt(ICO[i], "setColorFilter", accent);
                v.setTextViewText(TITLE[i], (String) x[1]);
                v.setTextViewText(SUB[i], (String) x[2]);
            } else {
                v.setViewVisibility(ROW[i], View.GONE);
            }
        }
        v.setViewVisibility(R.id.r_empty, rows.isEmpty() ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.r_count, rows.isEmpty() ? "" : String.valueOf(rows.size()));
        v.setViewVisibility(R.id.r_count, rows.isEmpty() ? View.GONE : View.VISIBLE);
        return v;
    }
}
