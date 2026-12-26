package at.littleus.app;

import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.OutcomeReceiver;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import java.util.function.Consumer;

/** Health Connect, ab Android 14 fest im System. Samsung Health, Fitbit und andere schreiben dorthin; Doppeltes rechnet Health Connect selbst heraus. */
final class Health {
    static final String READ = "android.permission.health.READ_STEPS";
    static boolean there(Context c) { return Build.VERSION.SDK_INT >= 34 && c.getSystemService(HealthConnectManager.class) != null; }
    static boolean allowed(Context c) { return there(c) && c.checkSelfPermission(READ) == PackageManager.PERMISSION_GRANTED; }

    static void read(Context c, int days, Consumer<String> done) {
        if (!allowed(c)) { done.accept("[]"); return; }
        LocalDate today = LocalDate.now();
        AggregateRecordsRequest<Long> q = new AggregateRecordsRequest.Builder<Long>(new LocalTimeRangeFilter.Builder().setStartTime(today.minusDays(days).atStartOfDay()).setEndTime(today.plusDays(1).atStartOfDay()).build()).addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
        try {
            c.getSystemService(HealthConnectManager.class).aggregateGroupByPeriod(q, Period.ofDays(1), c.getMainExecutor(), new OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<Long>>, HealthConnectException>() {
                @Override public void onResult(List<AggregateRecordsGroupedByPeriodResponse<Long>> r) {
                    StringBuilder s = new StringBuilder("[");
                    for (AggregateRecordsGroupedByPeriodResponse<Long> g : r) { Long n = g.get(StepsRecord.STEPS_COUNT_TOTAL); if (n == null || n <= 0) continue; if (s.length() > 1) s.append(','); s.append("[\"").append(g.getStartTime().toLocalDate()).append("\",").append(Math.min(200_000, n)).append(']'); }
                    done.accept(s.append(']').toString());
                }
                @Override public void onError(HealthConnectException e) { done.accept("[]"); }
            });
        } catch (RuntimeException e) { done.accept("[]"); }
    }
    private Health() { }
}
