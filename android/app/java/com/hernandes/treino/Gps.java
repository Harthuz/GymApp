package com.hernandes.treino;

import android.content.Context;
import android.location.GnssStatus;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.LocationRequest;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import java.util.List;

/**
 * Posição do aparelho. O satélite tem prioridade; enquanto ele não responde (lugar fechado,
 * partida a frio), vale a posição combinada do Android, que também usa Wi-Fi e antenas.
 */
class Gps implements LocationListener {

    interface Sink { void onFix(Location l); }

    /** Sem posição do satélite por este tempo, aceita as outras fontes. */
    private static final long SATELLITE_TIMEOUT_MS = 10_000;

    /** Satélites visíveis e em uso, para a tela mostrar que a busca está andando. */
    static volatile int seen = 0, used = 0;

    private final Context ctx;
    private final LocationManager lm;
    private final Sink sink;
    private boolean on = false;
    private long lastSatellite = -SATELLITE_TIMEOUT_MS;

    private final GnssStatus.Callback gnss = new GnssStatus.Callback() {
        @Override
        public void onSatelliteStatusChanged(GnssStatus s) {
            int n = 0;
            for (int i = 0; i < s.getSatelliteCount(); i++) if (s.usedInFix(i)) n++;
            seen = s.getSatelliteCount();
            used = n;
        }
    };

    Gps(Context ctx, Sink sink) {
        this.ctx = ctx;
        this.lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        this.sink = sink;
    }

    static boolean enabled(Context ctx) {
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 28) return lm.isLocationEnabled();
        return lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    /** Lança SecurityException sem a permissão de localização. */
    void start() {
        if (on) return;
        List<String> all = lm.getAllProviders();
        String[] wanted = {LocationManager.GPS_PROVIDER, "fused", LocationManager.NETWORK_PROVIDER};
        for (String p : wanted) {
            if (!all.contains(p)) continue;
            if (Build.VERSION.SDK_INT >= 31) {
                // sem isto a fonte combinada roda em modo econômico, menos preciso
                lm.requestLocationUpdates(p, new LocationRequest.Builder(1000)
                        .setQuality(LocationRequest.QUALITY_HIGH_ACCURACY).build(), ctx.getMainExecutor(), this);
            } else {
                lm.requestLocationUpdates(p, 1000, 0, this, Looper.getMainLooper());
            }
        }
        lm.registerGnssStatusCallback(gnss, new Handler(Looper.getMainLooper()));
        on = true;
    }

    void stop() {
        if (!on) return;
        lm.removeUpdates(this);
        lm.unregisterGnssStatusCallback(gnss);
        seen = used = 0;
        on = false;
    }

    /** Última posição conhecida, só para abrir o mapa no lugar certo. */
    Location last() {
        Location best = null;
        for (String p : lm.getAllProviders()) {
            Location l = lm.getLastKnownLocation(p);
            if (l != null && (best == null || l.getElapsedRealtimeNanos() > best.getElapsedRealtimeNanos())) best = l;
        }
        return best;
    }

    @Override
    public void onLocationChanged(Location l) {
        long now = SystemClock.elapsedRealtime();
        if (LocationManager.GPS_PROVIDER.equals(l.getProvider())) lastSatellite = now;
        else if (now - lastSatellite < SATELLITE_TIMEOUT_MS) return;
        sink.onFix(l);
    }

    // obrigatórios até o Android 10; sem eles o app fecha quando a localização é desligada
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override @SuppressWarnings("deprecation") public void onStatusChanged(String provider, int status, Bundle extras) { }
}
