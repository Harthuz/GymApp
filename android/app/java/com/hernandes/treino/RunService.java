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
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.os.Build;
import android.os.IBinder;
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
 * Grava também os passos, usados para estimar a distância quando o sinal do GPS é fraco.
 * Cada ponto também vai para um arquivo, para a corrida sobreviver se o Android fechar o app.
 */
public class RunService extends Service implements Gps.Sink, SensorEventListener {

    static final String CHANNEL = "run_v1";
    static final int NOTIF_ID = 43;
    static final String ACTION_PAUSE = "pause";
    static final String ACTION_RESUME = "resume";

    private static final List<String> POINTS = new ArrayList<String>();
    private static boolean loaded = false;
    static volatile boolean running = false;
    private static RunService self;

    private Gps gps;
    private boolean counting = false;
    private long lastStep = 0;
    private PowerManager.WakeLock wake;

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

    /** A partir do índice, como JSON: posição [horaMs,lat,lng,precisao] ou passos [horaMs,total,0,-1]. */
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
        self = this;
        boolean paused = intent != null && ACTION_PAUSE.equals(intent.getAction());
        try {
            Notification n = notification(paused, intent == null ? 0 : intent.getLongExtra("base", 0));
            boolean indoor = intent != null && intent.getBooleanExtra("indoor", false);
            // na esteira o serviço só conta passos e não precisa da localização
            if (Build.VERSION.SDK_INT >= 34 && indoor) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            else if (Build.VERSION.SDK_INT >= 29 && !indoor) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTIF_ID, n);
            running = true;
            if (paused) stop(); else start(indoor);
        } catch (RuntimeException e) {
            // permissão retirada ou início em segundo plano: o app tenta de novo ao ser aberto
            running = false;
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private void start(boolean indoor) {
        if (gps == null) gps = new Gps(this, this);
        if (!indoor) gps.start();
        startSteps();
        if (wake == null) {
            wake = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "treino:corrida");
            wake.setReferenceCounted(false);
        }
        wake.acquire(12 * 60 * 60 * 1000L);
    }

    private void stop() {
        if (gps != null) gps.stop();
        if (counting) ((SensorManager) getSystemService(Context.SENSOR_SERVICE)).unregisterListener(this);
        counting = false;
        if (wake != null && wake.isHeld()) wake.release();
    }

    static Sensor stepSensor(Context ctx) {
        return ((SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE)).getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
    }

    static boolean stepsGranted(Context ctx) {
        return Build.VERSION.SDK_INT < 29
                || ctx.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
    }

    /** A permissão de passos pode chegar com a corrida já iniciada. */
    static void stepsAllowed() { if (self != null && self.wake != null && self.wake.isHeld()) self.startSteps(); }

    private void startSteps() {
        Sensor s = stepSensor(this);
        if (counting || s == null || !stepsGranted(this)) return;
        counting = ((SensorManager) getSystemService(Context.SENSOR_SERVICE)).registerListener(this, s, SensorManager.SENSOR_DELAY_NORMAL);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        long t = System.currentTimeMillis() - Math.max(0, (SystemClock.elapsedRealtimeNanos() - e.timestamp) / 1000000L);
        if (t - lastStep < 2000) return; // o total é acumulado: nenhum passo se perde
        lastStep = t;
        add(String.format(Locale.US, "%d,%d,0,-1.0", t, (long) e.values[0]));
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    @Override
    public void onFix(Location l) { add(format(l)); }

    private void add(String p) {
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
                .setContentTitle(paused ? "Treino pausado" : "Treino aeróbico em andamento")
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
        stop();
        running = false;
        self = null;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
