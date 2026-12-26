package at.littleus.app;

import android.Manifest;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.time.ZoneId;

/** Schrittsensor des Handys. Er zählt stromsparend in eigener Hardware; hier wird nur der Stand abgelesen. */
final class Steps {
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("schritte", Context.MODE_PRIVATE); }
    static Sensor sensor(Context c) { SensorManager m = c.getSystemService(SensorManager.class); return m == null ? null : m.getDefaultSensor(Sensor.TYPE_STEP_COUNTER); }
    static boolean allowed(Context c) { return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED; }
    static boolean on(Context c) { return prefs(c).getBoolean("an", false) && allowed(c) && sensor(c) != null; }

    static void turnOn(Context c) {
        prefs(c).edit().putBoolean("an", true).apply();
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j != null) j.schedule(new JobInfo.Builder(1, new ComponentName(c, StepJob.class)).setPeriodic(15 * 60_000L).setPersisted(true).build());
        read(c, null);
    }

    private static synchronized void store(Context c, long count) {
        long now = System.currentTimeMillis(); StepLog l = StepLog.load(prefs(c).getString("log", ""));
        l.reading(count, now, now - SystemClock.elapsedRealtime(), ZoneId.systemDefault()); prefs(c).edit().putString("log", l.save()).apply();
    }

    static synchronized String json(Context c) { return on(c) ? StepLog.load(prefs(c).getString("log", "")).json() : "[]"; }

    /** liest den aktuellen Stand; meldet sich spätestens nach vier Sekunden */
    static void read(Context c, Runnable done) {
        Context app = c.getApplicationContext(); Handler h = new Handler(Looper.getMainLooper()); SensorManager m = app.getSystemService(SensorManager.class); Sensor s = sensor(app);
        if (!on(app) || m == null || s == null) { if (done != null) h.post(done); return; }
        boolean[] ended = {false}; SensorEventListener[] l = {null};
        Runnable end = () -> { if (ended[0]) return; ended[0] = true; m.unregisterListener(l[0]); if (done != null) done.run(); };
        l[0] = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) { if (ended[0]) return; store(app, (long) e.values[0]); end.run(); }
            @Override public void onAccuracyChanged(Sensor x, int a) { }
        };
        m.registerListener(l[0], s, SensorManager.SENSOR_DELAY_NORMAL, h); h.postDelayed(end, 4000);
    }
    private Steps() { }
}
