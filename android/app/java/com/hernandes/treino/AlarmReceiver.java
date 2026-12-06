package com.hernandes.treino;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

/** Dispara quando o descanso acaba com o app em segundo plano ou a tela bloqueada. */
public class AlarmReceiver extends BroadcastReceiver {

    static final String CHANNEL = "rest_timer_v1";
    static final int NOTIF_ID = 42;

    @Override
    public void onReceive(Context ctx, Intent intent) {
        // com o app aberto, o próprio app web toca o alarme
        if (MainActivity.foreground) return;
        ensureChannel(ctx);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent content = PendingIntent.getActivity(ctx, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification n = new Notification.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setContentTitle(title == null || title.isEmpty() ? "Descanso acabou! ⏰" : title)
                .setContentText(body == null ? "" : body)
                .setCategory(Notification.CATEGORY_ALARM)
                .setColor(0xFFC6F432)
                .setAutoCancel(true)
                .setContentIntent(content)
                .build();
        n.flags |= Notification.FLAG_INSISTENT; // repete o som até abrir/dispensar

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.notify(NOTIF_ID, n);
    }

    static void ensureChannel(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Timer de descanso", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Avisa quando o descanso entre exercícios acaba");
        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (sound == null) sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        ch.setSound(sound, new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 400, 200, 400, 200, 400});
        ch.setBypassDnd(false);
        nm.createNotificationChannel(ch);
    }

    static PendingIntent pending(Context ctx, String title, String body) {
        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.putExtra("title", title);
        i.putExtra("body", body);
        return PendingIntent.getBroadcast(ctx, 7, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void clearNotification(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.cancel(NOTIF_ID);
    }
}
