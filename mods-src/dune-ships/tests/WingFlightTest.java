package fr.dune.ships;

import fr.dune.ships.WingFlight.Phase;
import java.util.Arrays;

/**
 * How the winged ships fly, without the game: the real rules on a ship that gains and loses speed as the helm lets it.
 * From mods-src/dune-ships:
 * javac -d build/tests src/main/java/fr/dune/ships/WingFlight.java src/main/java/fr/dune/ships/WingMotion.java tests/WingFlightTest.java
 * java -cp build/tests fr.dune.ships.WingFlightTest
 */
public final class WingFlightTest {
    private static int checks;

    /** One ship over a ground that may rise. */
    private static final class Craft {
        final WingFlight wings = new WingFlight();
        final double top, accel, climb, descend;
        double y, v, vy, z, burnt, steepest;
        boolean manned = true, powered = true, blocked;
        java.util.function.DoubleUnaryOperator ground = z -> 0;

        Craft(double top, double accel, double climb, double descend, double y) {
            this.top = top; this.accel = accel; this.climb = climb; this.descend = descend; this.y = y;
            wings.fall();
        }

        void fly(double seconds, double forward, double up) {
            for (int i = 0; i < seconds * 20; i++) {
                double under = y - ground.applyAsDouble(z), ahead = under;
                for (double t : new double[] {0.7, 1.4, 2.2}) {
                    ahead = Math.min(ahead, y - ground.applyAsDouble(z + v * t));
                }
                double wanted = powered ? forward * top * (forward < 0 ? 0.4 : 1) : forward > 0 ? 0.4 * top : 0;
                wings.fly(new WingFlight.Input(top, wanted, forward, up, v, under, ahead, manned, powered, blocked));
                double c = Double.isNaN(wings.climb()) ? powered ? up > 0 ? climb : up < 0 ? -descend : 0 : -1.5 : wings.climb();
                v += Math.max(-accel / 20, Math.min(accel / 20, wings.speed() - v));
                vy += Math.max(-0.3, Math.min(0.3, c - vy));
                z += v / 20;
                y += vy / 20;
                burnt += wings.burn() / 20;
                steepest = Math.max(steepest, Math.abs(wings.pitch()));
            }
        }

        double low() {
            return y - ground.applyAsDouble(z);
        }
    }

    public static void main(String[] args) {
        ground();
        for (double[] kind : new double[][] {{18, 5, 7, 6}, {15, 4, 6, 6}, {12, 3, 5, 5}}) {
            String name = (int) kind[0] + " b/s";
            glide(name, kind);
            dive(name, kind);
            safety(name, kind);
        }
        motion();
        System.out.println("ok: blades, " + checks + " checks");
    }

    private static void ground() {
        WingFlight w = new WingFlight();
        check(!w.ground(true, false) && w.phase() == Phase.FOLDED, "folded as long as nobody leaves");
        int ticks = 1;
        while (!w.ground(true, ticks == 1)) {
            check(w.phase() == Phase.UNFOLDING, "unfolding");
            ticks++;
        }
        check(ticks == WingFlight.UNFOLD_TICKS && w.phase() == Phase.BEATING, "leaves after " + ticks + " ticks");
        w = new WingFlight();
        w.ground(true, true);
        check(!w.ground(false, false) && w.phase() == Phase.FOLDED, "folds again when the pilot gets up");
    }

    private static Craft cruising(double[] k, double y) {
        Craft c = new Craft(k[0], k[1], k[2], k[3], y);
        c.fly(8, 1, 0);
        check(c.wings.phase() == Phase.BEATING && Math.abs(c.v - k[0]) < 0.01 && Math.abs(c.y - y) < 0.01, "cruises level");
        return c;
    }

    private static void glide(String name, double[] k) {
        Craft c = cruising(k, 100);
        double y = c.y, z = c.z, burnt = c.burnt;
        c.fly(10, 0, 0);
        check(c.wings.phase() == Phase.GLIDING, name + ": glides when everything is let go");
        check(c.v > k[0] * 0.65 && c.v < k[0], name + ": keeps its speed, " + c.v);
        check(y - c.y > 10 && y - c.y < 13, name + ": sinks slowly, " + (y - c.y));
        check(c.burnt - burnt < 1.1, name + ": hardly burns");
        System.out.printf(java.util.Locale.ROOT, "  %s glide: in 10 s %.0f m forward, %.1f m down, speed %.1f, fuel %.0f%%%n", name, c.z - z, y - c.y, c.v,
                (c.burnt - burnt) * 10);
        c.fly(1, 1, 0);
        check(c.wings.phase() == Phase.BEATING, name + ": beats again at the first key");
        c.fly(60, 0, 0);
        check(c.wings.phase() == Phase.BEATING && c.v < 0.01 && Math.abs(c.vy) < 0.01 && c.low() > 8, name + ": a glide ends hovering");
        c = cruising(k, 100);
        c.fly(0.4, -1, 0);
        check(c.wings.phase() == Phase.BEATING, name + ": the brake is no glide");
    }

    private static void dive(String name, double[] k) {
        Craft c = cruising(k, 200);
        double y = c.y, burnt = c.burnt;
        c.fly(0.3, 1, -1);
        check(c.wings.phase() == Phase.BEATING, name + ": a brush of the keys is no dive");
        c.fly(5.7, 1, -1);
        double total = Math.hypot(c.v, c.vy);
        check(c.wings.phase() == Phase.DIVING, name + ": dives");
        check(total <= WingFlight.DIVE_MOST + 0.01 && total > k[0] * 1.05, name + ": faster, never too fast, " + total);
        check(c.steepest <= WingFlight.DIVE_PITCH + 0.01, name + ": nose not too low");
        System.out.printf(java.util.Locale.ROOT, "  %s dive: in 6 s %.1f m down, %.1f b/s in all, %.1f forward, fuel %.0f%%%n", name, y - c.y, total, c.v,
                (c.burnt - burnt) / 6 * 100);
        double low = c.y;
        c.fly(1.6, 1, 0);
        check(c.wings.phase() == Phase.BEATING && c.vy >= 0, name + ": comes out when the keys are let go");
        check(low - c.y < 12, name + ": pull-out takes " + (low - c.y));
        c.fly(10, 1, 0);
        check(Math.abs(c.v - k[0]) < 0.01 && Math.abs(c.wings.pitch()) < 0.01, name + ": what was won is lost again");
        c = cruising(k, 60);
        c.fly(3, 0, -1);
        check(c.wings.phase() == Phase.BEATING && c.steepest < 0.01, name + ": going down without going forward is the old landing");
    }

    private static void safety(String name, double[] k) {
        Craft c = cruising(k, 120);
        double lowest = 999;
        for (int i = 0; i < 600; i++) {
            c.fly(0.05, 1, -1);
            lowest = Math.min(lowest, c.low());
        }
        check(lowest > 8, name + ": keys held for 30 s over flat ground, lowest " + lowest);
        System.out.printf(java.util.Locale.ROOT, "  %s keys never let go: lowest %.1f m over the ground%n", name, lowest);
        // dunes: 15 up in 60
        c = new Craft(k[0], k[1], k[2], k[3], 130);
        c.ground = z -> 15 * (1 - Math.cos(z / 19));
        c.fly(8, 1, 0);
        lowest = 999;
        for (int i = 0; i < 1200; i++) {
            c.fly(0.05, 1, -1);
            lowest = Math.min(lowest, c.low());
        }
        check(lowest > 3, name + ": the same over high dunes, lowest " + lowest);
        System.out.printf(java.util.Locale.ROOT, "  %s over 30 m dunes: lowest %.1f m%n", name, lowest);
        c = cruising(k, 100);
        c.powered = false;
        double z = c.z;
        c.fly(5, 0, 0);
        check(c.wings.phase() == Phase.GLIDING && Double.isNaN(c.wings.climb()) && c.vy < -1.4, name + ": a dry tank glides down");
        check(c.z - z > k[0] * 3.5, name + ": and keeps its speed");
        c.fly(90, 0, 0);
        check(c.v < 0.01, name + ": but stops before the ground");
        c = cruising(k, 200);
        c.fly(3, 1, -1);
        c.manned = false;
        c.fly(4, 0, 0);
        check(c.wings.phase() == Phase.BEATING && c.v < k[0] * 0.5 && Math.abs(c.wings.pitch()) < 0.01, name + ": nobody at the helm, it stops level");
    }

    private static void motion() {
        WingMotion m = new WingMotion();
        m.move(0.05, Phase.FOLDED, 0, WingMotion.Style.FULL);
        double[] still = at(m);
        check(still[0] == 82 && still[1] == 3, "folded along the tail");
        double before = still[0], jump = 0;
        for (int i = 0; i < 90; i++) {
            m.move(1 / 60.0, Phase.UNFOLDING, 2, WingMotion.Style.FULL);
            jump = Math.max(jump, Math.abs(before - at(m)[0]));
            before = at(m)[0];
        }
        check(Math.abs(before + 18) < 0.01, "open after a second and a half, at " + before);
        check(jump < 4, "opens without a jump, " + jump);
        double most = swing(m, Phase.BEATING, WingMotion.Style.FULL), calm = swing(m, Phase.BEATING, WingMotion.Style.CALM);
        check(most > 15 && most < 30, "beats, " + most);
        check(calm > 3 && calm < 10, "beats less when asked, " + calm);
        check(swing(m, Phase.BEATING, WingMotion.Style.STILL) == 0, "does not beat when asked");
        swing(m, Phase.GLIDING, WingMotion.Style.FULL);
        check(swing(m, Phase.GLIDING, WingMotion.Style.FULL) == 0 && !m.blurred() && Math.abs(at(m)[0] + 18) < 0.01, "spread and still in a glide");
        swing(m, Phase.DIVING, WingMotion.Style.FULL);
        check(Math.abs(at(m)[0] - 62) < 0.01, "swept back in a dive");
        for (int i = 0; i < 240; i++) {
            m.move(1 / 60.0, Phase.FOLDED, 0, WingMotion.Style.FULL);
        }
        check(Arrays.equals(still, at(m)), "folded again after landing");
    }

    private static double swing(WingMotion m, Phase phase, WingMotion.Style style) {
        double low = 99, high = -99;
        for (int i = 0; i < 180; i++) {
            m.move(1 / 60.0, phase, 3, style);
            if (i > 90) {
                low = Math.min(low, at(m)[1]);
                high = Math.max(high, at(m)[1]);
            }
        }
        return high - low;
    }

    private static double[] at(WingMotion m) {
        WingMotion.Pose pose = m.pose(0, 22, -18, 5, 82, 3, 62, 1, 0);
        return new double[] {pose.sweep(), pose.lift()};
    }

    private static void check(boolean good, String what) {
        checks++;
        if (!good) {
            throw new AssertionError(what);
        }
    }
}
