package com.hernandes.treino;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Grava o GPS durante a corrida, mesmo com a tela bloqueada. Só coleta posições: tempo,
 * distância e pace são calculados no app web (js/runs.js), que lê os pontos pela ponte.
 * Cada ponto também vai para um arquivo, para a corrida sobreviver se o Android fechar o app.
 */
public class RunService extends Service implements LocationListener {

    static final String CHANNEL = "run_v1";
    static final int NOTIF_ID = 43;
    static final String ACTION_PAUSE = "pause";
    static final String ACTION_RESUME = "resume";

    private static final List<String> POINTS = new ArrayList<String>();
    private static boolean loaded = false;
    static volatile boolean running = false;

    private LocationManager lm;
    private PowerManager.WakeLock wake;
    private boolean listening = false;

    private static File file(Context ctx) { return new File(ctx.getFilesDir(), "run-points.txt"); }

    static boolean granted(Context ctx) {
        return ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /** Apaga os pontos da corrida anterior. */
    static void reset(Context ctx) {
        synchronized (POINTS) {
            POINTS.clear();
            loaded = true;
            file(ctx).delete();
        }
    }

    /** Pontos a partir do índice, como JSON: [[horaMs,lat,lng,precisao],...] */
    static String points(Context ctx, int from) {
        synchronized (POINTS) {
            load(ctx);
            StringBuilder sb = new StringBuilder("[");
            for (int i = Math.max(0, from); i < POINTS.size(); i++) {
                if (sb.length() > 1) sb.append(',');
                sb.append('[').append(POINTS.get(i)).append(']');
            }
            return sb.append(']').toString();
        }
    }

    private static void load(Context ctx) {
        if (loaded) return;
        loaded = true;
        try (BufferedReader r = new BufferedReader(new FileReader(file(ctx)))) {
            String line;
            // uma linha cortada no meio da gravação é ignorada
            while ((line = r.readLine()) != null) if (line.split(",").length == 4 && line.endsWith("0")) POINTS.add(line);
        } catch (IOException ignored) { /* sem corrida anterior */ }
    }

    static String format(Location l) {
        // hora pelo relógio do aparelho: é a mesma base do cronômetro do app
        long age = (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1000000L;
        return String.format(Locale.US, "%d,%.6f,%.6f,%.1f0", System.currentTimeMillis() - Math.max(0, age),
                l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 999f);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        boolean paused = intent != null && ACTION_PAUSE.equals(intent.getAction());
        try {
            Notification n = notification(paused, intent == null ? 0 : intent.getLongExtra("base", 0));
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTIF_ID, n);
            running = true;
            if (paused) stopGps(); else startGps();
        } catch (RuntimeException e) {
            // permissão retirada ou início em segundo plano: o app tenta de novo ao ser aberto
            running = false;
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private void startGps() {
        if (listening) return;
        if (lm == null) lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, Looper.getMainLooper());
        listening = true;
        if (wake == null) {
            wake = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "treino:corrida");
            wake.setReferenceCounted(false);
        }
        wake.acquire(12 * 60 * 60 * 1000L);
    }

    private void stopGps() {
        if (listening) lm.removeUpdates(this);
        listening = false;
        if (wake != null && wake.isHeld()) wake.release();
    }

    @Override
    public void onLocationChanged(Location l) {
        String p = format(l);
        synchronized (POINTS) {
            load(this);
            POINTS.add(p);
            try (FileWriter w = new FileWriter(file(this), true)) {
                w.write(p + "\n");
            } catch (IOException ignored) { /* continua na memória */ }
        }
    }

    private Notification notification(boolean paused, long base) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Corrida em andamento", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Fica visível enquanto o GPS grava o percurso");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification.Builder b = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setContentTitle(paused ? "Percurso pausado" : "Gravando o percurso")
                .setContentText("Toque para abrir o app")
                .setColor(0xFFC6F432)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(PendingIntent.getActivity(this, 1, open,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        if (!paused && base > 0) b.setUsesChronometer(true).setShowWhen(true).setWhen(base);
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }

    @Override
    public void onDestroy() {
        stopGps();
        running = false;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
    // obrigatórios até o Android 10; sem eles o app fecha quando o GPS é desligado
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override @SuppressWarnings("deprecation") public void onStatusChanged(String provider, int status, Bundle extras) { }
}
