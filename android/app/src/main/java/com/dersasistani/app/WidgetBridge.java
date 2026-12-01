package com.dersasistani.app;

import android.content.Context;
import android.graphics.Color;
import android.view.Window;
import android.view.WindowManager;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Web tarafından çağrılan küçük yerel işlemler: widget'ı yenileme ve yazdırma / PDF */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridge extends Plugin {
    @PluginMethod
    public void refresh(PluginCall call) {
        try {
            Widgets.refreshAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Widget yenilenemedi", e);
        }
    }

    /** Widget'tan yapılan işlemleri (ör. görev tamamlandı) uygulamaya verir ve sırayı boşaltır */
    @PluginMethod
    public void takeActions(PluginCall call) {
        try {
            JSObject r = new JSObject();
            r.put("actions", new JSArray(Widgets.takeActions(getContext())));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Widget işlemleri okunamadı", e);
        }
    }

    /** Android'in durum ve gezinme çubuklarını uygulamanın zemin rengine boyar */
    @PluginMethod
    public void setSystemBars(PluginCall call) {
        String color = call.getString("color", "#FFFFFF");
        boolean light = Boolean.TRUE.equals(call.getBoolean("light", true));
        getActivity().runOnUiThread(() -> {
            try {
                Window w = getActivity().getWindow();
                int c = Color.parseColor(color);
                w.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
                w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
                w.setStatusBarColor(c);
                w.setNavigationBarColor(c);
                WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, w.getDecorView());
                ic.setAppearanceLightStatusBars(light);
                ic.setAppearanceLightNavigationBars(light);
                getContext().getSharedPreferences(Widgets.PREFS, Context.MODE_PRIVATE).edit().putString("bars", color + (light ? ";1" : ";0")).apply();
                call.resolve();
            } catch (Exception e) {
                call.reject("Çubuk rengi ayarlanamadı", e);
            }
        });
    }

    /** Sayfanın yazdırma görünümünü Android yazdırma hizmetine verir ("PDF olarak kaydet" dahil) */
    @PluginMethod
    public void print(PluginCall call) {
        String name = call.getString("name", "Ders Asistani");
        boolean landscape = Boolean.TRUE.equals(call.getBoolean("landscape", false));
        getActivity().runOnUiThread(() -> {
            try {
                WebView web = getBridge().getWebView();
                PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = web.createPrintDocumentAdapter(name);
                PrintAttributes attrs = new PrintAttributes.Builder()
                    .setMediaSize(landscape ? PrintAttributes.MediaSize.ISO_A4.asLandscape() : PrintAttributes.MediaSize.ISO_A4)
                    .build();
                pm.print(name, adapter, attrs);
                call.resolve();
            } catch (Exception e) {
                call.reject("Yazdırma başlatılamadı", e);
            }
        });
    }
}
