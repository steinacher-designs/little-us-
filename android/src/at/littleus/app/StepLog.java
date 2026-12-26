package at.littleus.app;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.TreeMap;

/** Rechnet den Zählerstand des Schrittsensors (seit dem letzten Neustart) in Tageswerte um. Ohne Android testbar. */
final class StepLog {
    final TreeMap<String, Integer> days = new TreeMap<>();
    long lastCount = -1, lastAt = 0, lastBoot = 0;

    /** @param count Sensorstand, @param now Uhrzeit, @param boot Startzeitpunkt des Handys */
    void reading(long count, long now, long boot, ZoneId zone) {
        if (count < 0) return;
        boolean first = lastCount < 0, restarted = !first && (count < lastCount || Math.abs(boot - lastBoot) > 600_000 && boot > lastAt);
        if (first) { lastCount = count; lastAt = now; lastBoot = boot; return; }            // was vor dem Einschalten war, zählt nicht
        long from = restarted ? Math.max(boot, lastAt) : lastAt, n = restarted ? count : count - lastCount;
        lastCount = count; lastAt = now; lastBoot = boot;
        if (n <= 0 || now <= from) return;
        if (n > (now - from) / 1000.0 * 5 + 50) return;                                      // mehr als fünf Schritte je Sekunde gibt es nicht
        // liegt Mitternacht dazwischen, wird nach Zeit aufgeteilt
        long left = n, t = from;
        LocalDate d = Instant.ofEpochMilli(from).atZone(zone).toLocalDate(), end = Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
        while (d.isBefore(end)) {
            long next = d.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli(), part = Math.min(left, Math.round((double) n * (next - t) / (now - from)));
            put(d, part); left -= part; t = next; d = d.plusDays(1);
        }
        put(end, left);
        while (days.size() > 40) days.pollFirstEntry();
    }

    private void put(LocalDate d, long n) { if (n > 0) days.merge(d.toString(), (int) n, (a, b) -> Math.min(200_000, a + b)); }

    String save() { StringBuilder s = new StringBuilder().append(lastCount).append(';').append(lastAt).append(';').append(lastBoot); for (Map.Entry<String, Integer> e : days.entrySet()) s.append(';').append(e.getKey()).append('=').append(e.getValue()); return s.toString(); }

    static StepLog load(String s) {
        StepLog l = new StepLog(); if (s == null || s.isEmpty()) return l;
        try { String[] p = s.split(";"); l.lastCount = Long.parseLong(p[0]); l.lastAt = Long.parseLong(p[1]); l.lastBoot = Long.parseLong(p[2]); for (int i = 3; i < p.length; i++) { String[] q = p[i].split("="); l.days.put(q[0], Integer.parseInt(q[1])); } return l; } catch (RuntimeException e) { return new StepLog(); }
    }

    String json() { StringBuilder s = new StringBuilder("["); for (Map.Entry<String, Integer> e : days.entrySet()) { if (s.length() > 1) s.append(','); s.append("[\"").append(e.getKey()).append("\",").append(e.getValue()).append(']'); } return s.append(']').toString(); }
}
