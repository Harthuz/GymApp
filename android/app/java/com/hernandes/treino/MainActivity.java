package com.hernandes.treino;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * App de treino: uma WebView que carrega o app web embutido em assets/www.
 * Os arquivos são servidos em https://appassets.androidplatform.net/ (contexto seguro,
 * localStorage persistente) e a ponte "AndroidBridge" oferece recursos nativos.
 */
public class MainActivity extends Activity {

    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/index.html#treinos";
    static final int REQ_FILE = 1001;
    static final int REQ_NOTIF = 1002;
    static final int REQ_LOCATION = 1003;
    static final int REQ_STEPS = 1004;

    /** true enquanto o app está na tela: aí o próprio app web toca o alarme. */
    static volatile boolean foreground = false;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;

    // prévia do GPS na aba Aeróbico, antes de iniciar (o percurso em si é gravado pelo RunService)
    private boolean wantPreview = false;
    private boolean previewing = false;
    private volatile Location lastLocation;
    private Gps preview;

    private static final Map<String, String> MIME = new HashMap<String, String>();
    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("webmanifest", "application/manifest+json");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("ico", "image/x-icon");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        AlarmReceiver.ensureChannel(this);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0D0F12);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        // permite chamar a IA local em http:// a partir da página https://
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setTextZoom(100);

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setWebViewClient(new AssetClient());
        web.setWebChromeClient(new ChromeClient());

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START_URL);

        requestNotificationPermission();
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        foreground = true;
        web.onResume();
        AlarmReceiver.clearNotification(this);
        updatePreview();
    }

    /** Liga a prévia só com o app na tela e a aba aberta. */
    private void updatePreview() {
        boolean on = wantPreview && foreground && RunService.granted(this);
        if (on == previewing) return;
        try {
            if (preview == null) preview = new Gps(this, new Gps.Sink() {
                @Override public void onFix(Location l) { lastLocation = l; }
            });
            if (on) {
                if (lastLocation == null) lastLocation = preview.last();
                preview.start();
            } else preview.stop();
            previewing = on;
        } catch (RuntimeException ignored) { /* permissão retirada */ }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_LOCATION) updatePreview();
        if (code == REQ_STEPS && RunService.stepsGranted(this)) RunService.stepsAllowed();
    }

    @Override
    protected void onPause() {
        foreground = false;
        updatePreview();
        // não chamamos web.onPause()/pauseTimers(): o timer continua rodando em segundo plano
        super.onPause();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("(window.App && App.onBack) ? App.onBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) {
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    /** Serve os arquivos de assets/www no domínio https://appassets.androidplatform.net */
    private class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            path = path.replace("..", "");
            String ext = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1).toLowerCase() : "";
            String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("Cache-Control", "no-cache");
            try {
                InputStream in = getAssets().open("www" + path);
                return new WebResourceResponse(mime, "utf-8", 200, "OK", headers, in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (HOST.equals(u.getHost())) return false;
            // links externos abrem no navegador
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
            return true;
        }
    }

    private class ChromeClient extends WebChromeClient {
        @Override
        @SuppressWarnings("deprecation")
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                startActivityForResult(Intent.createChooser(i, "Escolher arquivo"), REQ_FILE);
                return true;
            } catch (Exception e) {
                fileCallback = null;
                return false;
            }
        }
    }

    /** Métodos chamados pelo JavaScript como window.AndroidBridge.* */
    public class Bridge {

        @JavascriptInterface
        public void scheduleAlarm(long delayMs, String title, String body) {
            Context ctx = MainActivity.this;
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            PendingIntent pi = AlarmReceiver.pending(ctx, title, body);
            long at = System.currentTimeMillis() + Math.max(0, delayMs);
            am.cancel(pi);
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
        }

        @JavascriptInterface
        public void cancelAlarm() {
            Context ctx = MainActivity.this;
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            am.cancel(AlarmReceiver.pending(ctx, "", ""));
            AlarmReceiver.clearNotification(ctx);
        }

        @JavascriptInterface
        public void keepScreenOn(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void copyText(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("Treino", text));
        }

        @JavascriptInterface
        public String readClipboard() {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null || !cm.hasPrimaryClip() || cm.getPrimaryClip().getItemCount() == 0) return "";
            CharSequence t = cm.getPrimaryClip().getItemAt(0).coerceToText(MainActivity.this);
            return t == null ? "" : t.toString();
        }

        /** Salva um arquivo (backup/JSON) na pasta Downloads. */
        @JavascriptInterface
        public void saveFile(final String name, final String content) {
            String msg;
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    OutputStream out = getContentResolver().openOutputStream(uri);
                    out.write(content.getBytes(StandardCharsets.UTF_8));
                    out.close();
                    msg = "Salvo em Downloads/" + name;
                } else {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("application/json");
                    i.putExtra(Intent.EXTRA_SUBJECT, name);
                    i.putExtra(Intent.EXTRA_TEXT, content);
                    startActivity(Intent.createChooser(i, "Salvar backup"));
                    return;
                }
            } catch (Exception e) {
                msg = "Erro ao salvar: " + e.getMessage();
            }
            final String m = msg;
            runOnUiThread(new Runnable() {
                @Override public void run() { Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show(); }
            });
        }

        // ---------- corrida (js/runs.js) ----------

        /** {"perm":bool,"on":bool,"running":bool,"sats":[visíveis,em uso],"steps":"ok|ask|none","fix":[horaMs,lat,lng,precisao]|null} */
        @JavascriptInterface
        public String gpsStatus() {
            Location l = lastLocation;
            return "{\"perm\":" + RunService.granted(MainActivity.this) + ",\"on\":" + Gps.enabled(MainActivity.this)
                    + ",\"running\":" + RunService.running
                    + ",\"sats\":[" + Gps.seen + "," + Gps.used + "]"
                    + ",\"steps\":\"" + (RunService.stepSensor(MainActivity.this) == null ? "none"
                            : RunService.stepsGranted(MainActivity.this) ? "ok" : "ask") + "\""
                    + ",\"fix\":" + (l == null ? "null" : "[" + RunService.format(l) + "]") + "}";
        }

        @JavascriptInterface
        public void gpsPreview(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() { wantPreview = on; updatePreview(); }
            });
        }

        @JavascriptInterface
        public void askLocation() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
                }
            });
        }

        @JavascriptInterface
        public void askSteps() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (Build.VERSION.SDK_INT >= 29) requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, REQ_STEPS);
                }
            });
        }

        /** Abre as configurações: do app (permissão) ou de localização (GPS desligado). */
        @JavascriptInterface
        public void openLocationSettings(boolean app) {
            startActivity(app
                    ? new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))
                    : new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS));
        }

        /** Começa (fresh) ou continua a gravação. base = início do cronômetro mostrado na notificação. */
        @JavascriptInterface
        public boolean runStart(boolean fresh, double base, boolean indoor) {
            if (!(indoor ? RunService.stepsGranted(MainActivity.this) : RunService.granted(MainActivity.this))) return false;
            if (fresh) RunService.reset(MainActivity.this);
            return runCommand(RunService.ACTION_RESUME, (long) base, indoor);
        }

        @JavascriptInterface
        public boolean runPause(boolean indoor) { return runCommand(RunService.ACTION_PAUSE, 0, indoor); }

        @JavascriptInterface
        public String runPoints(int from) { return RunService.points(MainActivity.this, from); }

        @JavascriptInterface
        public void runStop() {
            stopService(new Intent(MainActivity.this, RunService.class));
            RunService.reset(MainActivity.this);
        }

        private boolean runCommand(String action, long base, boolean indoor) {
            try {
                startForegroundService(new Intent(MainActivity.this, RunService.class).setAction(action).putExtra("base", base).putExtra("indoor", indoor));
                return true;
            } catch (RuntimeException e) {
                return false;
            }
        }

        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }
    }
}
