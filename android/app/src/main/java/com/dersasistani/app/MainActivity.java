package com.dersasistani.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridge.class);
        registerPlugin(UpdaterPlugin.class);
        // Hatalı bir arayüz güncellemesi uygulamayı açılmaz hâle getirmesin
        UpdaterPlugin.guardBundle(this);
        super.onCreate(savedInstanceState);
        // Durum / gezinme çubukları: son kullanılan temanın rengi (arayüz açılınca yeniden ayarlanır)
        try {
            String bars = getSharedPreferences(Widgets.PREFS, MODE_PRIVATE).getString("bars", null);
            if (bars != null) {
                String[] p = bars.split(";");
                int c = android.graphics.Color.parseColor(p[0]);
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
                androidx.core.view.WindowInsetsControllerCompat ic = androidx.core.view.WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
                boolean light = p.length > 1 && "1".equals(p[1]);
                ic.setAppearanceLightStatusBars(light);
                ic.setAppearanceLightNavigationBars(light);
            }
        } catch (Exception ignored) {
            // renk okunamazsa varsayılan çubuklar kalır
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        // Uygulamadan çıkınca widget'ı güncel tut
        Widgets.refreshAll(this);
    }
}
