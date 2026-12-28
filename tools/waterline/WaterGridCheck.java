import fr.dune.worms.water.WaterGrid;

/** Swims worms at a held canal with the mod's own steering (run by tools/test_waterline.js). */
public class WaterGridCheck {
    static final String DIM = "dune:arrakis";

    static String ring(int half, boolean gap) {
        int side = half * 2 + 1;
        StringBuilder m = new StringBuilder();
        for (int z = -half; z <= half; z++)
            for (int x = -half; x <= half; x++) m.append(gap && x < 0 && Math.abs(z) <= 4 ? '0' : '1');
        if (m.length() != side * side) throw new AssertionError();
        return m.toString();
    }

    /** Closest a worm aiming at the middle gets to it; -1 if it ever entered a held column. */
    static double swim(double sx, double sz, double top, double half) {
        double x = sx, z = sz, vx = 0, vz = 0, best = 1e9;
        int[] side = {1};
        for (int t = 0; t < 1500; t++) {
            double d = Math.max(1e-6, Math.hypot(x, z));
            vx += -x / d * 0.1; vz += -z / d * 0.1;
            double v = Math.hypot(vx, vz);
            if (v > top) { vx *= top / v; vz *= top / v; }
            double[] way = WaterGrid.steer(DIM, x, z, vx, vz, half, side);
            if (way != null) { vx = way[0]; vz = way[1]; }
            x += vx; z += vz;
            if (WaterGrid.closed(DIM, x, z)) return -1;
            best = Math.min(best, Math.hypot(x, z));
        }
        return best;
    }

    static void check(boolean ok, String what) {
        if (!ok) { System.out.println("FAIL " + what); System.exit(1); }
    }

    public static void main(String[] args) {
        for (int half : new int[]{4, 12, 31}) {
            WaterGrid.clear();
            WaterGrid.set(DIM, 1, -half, -half, half * 2 + 1, half * 2 + 1, ring(half, false));
            for (double top : new double[]{0.2, 0.6, 1.1, 1.6})
                for (double width : new double[]{0.5, 1, 1.47, 2.2})
                    for (int a = 0; a < 360; a += 15) {
                        double r = 110, sx = Math.cos(Math.toRadians(a)) * r + 0.3, sz = Math.sin(Math.toRadians(a)) * r + 0.7;
                        check(swim(sx, sz, top, 3.75 * width) >= half, "crossed: half " + half + " speed " + top + " size " + width + " from " + a);
                    }
        }
        // a worm already inside is never held there, and another dimension is not concerned
        check(WaterGrid.steer(DIM, 0, 0, 1, 0, 4, new int[]{1}) == null, "inside");
        check(WaterGrid.steer("minecraft:overworld", -40, 0, 1, 0, 4, new int[]{1}) == null, "dimension");
        // along the edge or away from it nothing changes
        check(WaterGrid.steer(DIM, -45, 0, -1, 0, 4, new int[]{1}) == null, "away");
        // the canal breaks on the west side: the way is open again
        WaterGrid.clear();
        WaterGrid.set(DIM, 1, -12, -12, 25, 25, ring(12, false));
        check(WaterGrid.closed(DIM, -12, 0), "west edge");
        WaterGrid.remove(DIM, 1);
        check(swim(-110, 0.5, 1.1, 3.75) >= 0 && swim(-110, 0.5, 1.1, 3.75) < 3, "reopened");
        // a mask that does not fit its size holds nothing
        WaterGrid.set(DIM, 2, 0, 0, 5, 5, "111");
        check(!WaterGrid.closed(DIM, 1, 0), "bad mask");
        System.out.println("worms held: ok");
    }
}
