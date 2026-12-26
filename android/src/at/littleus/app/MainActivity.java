package at.littleus.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.health.connect.HealthConnectManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/** Zeigt little us. und reicht Schritte durch. Die Oberfläche kommt immer aus dem Netz (bzw. offline aus dem Zwischenspeicher), Updates brauchen daher keine neue App-Datei. */
public final class MainActivity extends Activity {
    static final String HOST = "steinacher-designs.github.io", PATH = "/little-us-/", HOME = "https://" + HOST + PATH;
    static final int HC = 1, SENSOR = 2, FILE = 3;
    WebView web; private ValueCallback<Uri[]> picker;

    static boolean ours(String url) { if (url == null) return false; Uri u = Uri.parse(url); return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(PATH); }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(0xFF8B9D7F); web = new WebView(this); web.setBackgroundColor(0xFF8B9D7F); root.addView(web); setContentView(root);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setMediaPlaybackRequiresUserGesture(true);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setWebViewClient(new WebViewClient() {
            // Nur die eigene Seite läuft in der App, alles andere öffnet der Browser. So kommt keine fremde Seite an die Schritte.
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (ours(r.getUrl().toString())) return false; if (!r.isForMainFrame()) return true;
                String k = r.getUrl().getScheme(); if ("https".equals(k) || "mailto".equals(k)) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* kein Browser */ } return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#8B9D7F;color:#f1efe7;font:17px sans-serif;display:grid;place-content:center;height:90vh;text-align:center;gap:18px;margin:24px'><div>Beim ersten Start braucht little us. einmal Internet.</div><a style='color:#303b2d;background:#f1efe7;padding:15px;border-radius:26px;text-decoration:none' href='" + HOME + "'>Nochmal versuchen</a>", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null); picker = cb;
                try { startActivityForResult(p.createIntent(), FILE); return true; } catch (ActivityNotFoundException e) { picker = null; return false; }
            }
        });
        web.addJavascriptInterface(new Bridge(), "LittleUsAndroid"); web.loadUrl(HOME);
    }

    @Override protected void onResume() { super.onResume(); if (web != null) changed(); }
    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }
    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else moveTaskToBack(true); }
    @Override protected void onActivityResult(int code, int result, Intent data) { super.onActivityResult(code, result, data); if (code == FILE && picker != null) { picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); picker = null; } }
    @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
        super.onRequestPermissionsResult(code, p, g); boolean yes = g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED;
        if (code == SENSOR && yes) Steps.turnOn(this);
        // Nach zweimaligem Ablehnen fragt Android nicht mehr. Dann hilft nur die Einstellungsseite.
        if (!yes && g.length > 0 && !shouldShowRequestPermissionRationale(p[0])) { if (code == HC) healthSettings(); else startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); }
        changed();
    }

    void js(String code) { if (web != null && ours(web.getUrl())) web.evaluateJavascript(code, null); }
    void changed() { js("window.littleUsChanged&&window.littleUsChanged()"); }
    void healthSettings() { if (Health.there(this)) try { startActivity(new Intent(HealthConnectManager.ACTION_HEALTH_HOME_SETTINGS)); } catch (ActivityNotFoundException e) { /* nicht vorhanden */ } }
    void connect(String kind) {
        if ("hc".equals(kind)) { if (Health.there(this) && !Health.allowed(this)) requestPermissions(new String[]{Health.READ}, HC); }
        else if ("sensor".equals(kind) && Steps.sensor(this) != null) { if (Steps.allowed(this)) { Steps.turnOn(this); changed(); } else requestPermissions(new String[]{Manifest.permission.ACTIVITY_RECOGNITION}, SENSOR); }
    }
    void read() { Steps.read(this, () -> Health.read(this, 29, hc -> js("window.littleUsSteps&&window.littleUsSteps({hc:" + hc + ",sensor:" + Steps.json(this) + "})"))); }

    /** Diese Aufrufe kommen aus der Webseite, auf einem eigenen Thread. Sie geben nur Schritte und deren Freigabestand preis. */
    final class Bridge {
        private void ui(Runnable r) { runOnUiThread(() -> { if (web != null && ours(web.getUrl())) r.run(); }); }
        @JavascriptInterface public String state() {
            MainActivity a = MainActivity.this;
            return "{\"version\":1,\"hc\":\"" + (!Health.there(a) ? "fehlt" : Health.allowed(a) ? "verbunden" : "bereit") + "\",\"sensor\":\"" + (Steps.sensor(a) == null ? "fehlt" : Steps.on(a) ? "verbunden" : "bereit") + "\"}";
        }
        @JavascriptInterface public void connect(String kind) { ui(() -> MainActivity.this.connect(kind)); }
        @JavascriptInterface public void read() { ui(MainActivity.this::read); }
        @JavascriptInterface public void openHealthConnect() { ui(MainActivity.this::healthSettings); }
        @JavascriptInterface public void share(String text) { ui(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))); }
    }
}
