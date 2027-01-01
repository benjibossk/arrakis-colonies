package fr.dune.pillards.journal;

/**
 * Sees a server that stays slow. Fed with every tick (two numbers, nothing else), answers once when 30 s in a row are
 * slow, once when it is over, and when the server stood still. Plain Java (tools/test_play_log.js).
 */
public final class Lag {
    public enum Kind { LOW, BACK, STALL }

    public record Report(Kind kind, double tps, double mspt, long seconds) {}

    private static final long WINDOW = 10_000_000_000L, STALL = 5_000_000_000L, LATE = 60_000_000L;
    private long from, lastTick, work, lowSince;
    private int ticks, late, low;
    private boolean told;
    private double worst = 20;

    /** now and spent are in nanoseconds; returns null nearly always. */
    public Report tick(long now, long spent) {
        if (lastTick != 0 && now - lastTick > STALL) {
            long gap = now - lastTick;
            from = lastTick = 0;
            tick(now, spent);
            return new Report(Kind.STALL, 0, 0, gap / 1_000_000_000L);
        }
        if (lastTick != 0 && now - lastTick > LATE) late++;
        lastTick = now;
        if (from == 0) {
            from = now;
            ticks = 0;
            late = 0;
            work = 0;
            return null;
        }
        ticks++;
        work += spent;
        long span = now - from;
        if (span < WINDOW) return null;
        double tps = Math.min(20, ticks * 1e9 / span), mspt = work / 1e6 / ticks;
        long started = from;
        // KubeJS runs the scripts after the end this mod can see: then the ticks come late one after the other, all along
        boolean spread = late * 2 > ticks;
        if (spread) mspt = Math.max(mspt, span / 1e6 / ticks);
        from = now;
        ticks = 0;
        late = 0;
        work = 0;
        // a pause of a few seconds is one long hole between good ticks: slow means slow AND busy
        if (tps < 15 && mspt > 50) {
            if (low++ == 0) lowSince = started;
            worst = Math.min(worst, tps);
            if (low == 3 && !told) {
                told = true;
                return new Report(Kind.LOW, tps, mspt, (now - lowSince) / 1_000_000_000L);
            }
            return null;
        }
        low = 0;
        if (!told) {
            worst = 20;
            return null;
        }
        told = false;
        Report r = new Report(Kind.BACK, worst, mspt, (started - lowSince) / 1_000_000_000L);
        worst = 20;
        return r;
    }

    public void reset() {
        from = lastTick = 0;
        low = 0;
        told = false;
        worst = 20;
    }
}
