package fr.dune.ships;

/**
 * The lift balloons of a carryall: how full they are, and their shape. They stand in a bunch, narrow at the roof, each a
 * long lobe that widens upwards and leans away from the others. Drawn by the clients only. No class of the game here.
 */
public final class Balloons {
    /** Receives a face: four corners, the normal and the place in the canvas, in blocks, of each. */
    public interface Canvas {
        void face(double[] corners, double[] normals, double[] cloth);
    }

    /** Pieces along a balloon and in each gore, near and far. */
    public static final int RINGS = 20;
    public static final int SIDES = 4;
    public static final int FAR_RINGS = 10;
    public static final int FAR_SIDES = 2;

    /** Gores of a balloon: the seams between them are drawn in. */
    private static final int GORES = 8;
    private static final double NECK = 1.3;

    private double filled;
    private double clock;

    /** To the wanted state, at the pace of the ship. */
    public void move(double seconds, boolean lifted, double inflate, double deflate) {
        clock += seconds;
        filled = Math.clamp(filled + (lifted ? seconds / inflate : -seconds / deflate), 0, 1);
    }

    /** For who arrives when the load already hangs. */
    public void fill() {
        filled = 1;
    }

    public double filled() {
        return filled;
    }

    public double clock() {
        return clock;
    }

    /** Height of the bunch above its roots for a share of gas: it rises first, then swells. */
    static double height(double filled, double length) {
        return length * (0.04 + 0.96 * smooth(filled / 0.75));
    }

    static double swell(double filled) {
        return 0.07 + 0.93 * smooth((filled - 0.15) / 0.85);
    }

    /** Radius along the balloon, from 0 to 1: a taper, the widest part at two thirds, a round top. */
    static double profile(double at) {
        return at >= 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(at, 1.7)), 0.5);
    }

    /**
     * One balloon, relative to its root.
     *
     * @param awayX   direction in which it leans, with {@code awayZ}, of length 1
     * @param lean    how far the widest part stands from the root, sideways
     * @param rings   pieces along it
     * @param sides   pieces in a gore
     * @param phase   of its slow sway, different for each
     */
    public static void balloon(Canvas out, double filled, double clock, double awayX, double awayZ, double length,
                               double radius, double lean, int rings, int sides, double phase) {
        double tall = height(filled, length), swell = swell(filled);
        int around = GORES * sides;
        double[][] point = new double[(rings + 1) * (around + 1)][];
        // half full, the canvas hangs in deep folds
        double folds = 0.07 + 0.3 * (1 - smooth(filled));
        double sway = filled * length * 0.008;
        for (int i = 0; i <= rings; i++) {
            // closer rings near the round top
            double at = Math.sin((double) i / rings * Math.PI / 2);
            double out1 = lean * swell * smooth(at / 0.7);
            double cx = awayX * out1 + sway * at * Math.sin(clock * 0.5 + phase);
            double cz = awayZ * out1 + sway * at * Math.cos(clock * 0.37 + phase);
            double r = Math.max(radius * swell * profile(at), NECK * (1 - at));
            for (int k = 0; k <= around; k++) {
                double angle = 2 * Math.PI * k / around;
                double gore = Math.abs(Math.sin(angle * GORES / 2));
                double wide = r * (1 - folds * (1 - gore));
                point[i * (around + 1) + k] = new double[] {cx + wide * Math.cos(angle), tall * at, cz + wide * Math.sin(angle)};
            }
        }
        double[][] normal = new double[point.length][];
        for (int i = 0; i <= rings; i++) {
            for (int k = 0; k <= around; k++) {
                int row = i * (around + 1), down = Math.max(0, i - 1) * (around + 1), up = Math.min(rings, i + 1) * (around + 1);
                double[] a = minus(point[up + k], point[down + k]);
                double[] b = minus(point[row + (k + 1) % around], point[row + (k + around - 1) % around]);
                double[] n = {a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]};
                double size = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]);
                normal[row + k] = size < 1e-6 ? new double[] {0, 1, 0} : new double[] {n[0] / size, n[1] / size, n[2] / size};
            }
        }
        // one gore is as wide as one width of canvas, whatever the gas in it: the cloth does not stretch
        for (int i = 0; i < rings; i++) {
            double low = length * Math.sin((double) i / rings * Math.PI / 2), high = length * Math.sin((i + 1.0) / rings * Math.PI / 2);
            for (int k = 0; k < around; k++) {
                int a = i * (around + 1) + k, b = a + around + 1;
                int[] order = {a, b, b + 1, a + 1};
                double[] corners = new double[12], normals = new double[12];
                for (int q = 0; q < 4; q++) {
                    System.arraycopy(point[order[q]], 0, corners, q * 3, 3);
                    System.arraycopy(normal[order[q]], 0, normals, q * 3, 3);
                }
                double left = (double) k / sides, right = (k + 1.0) / sides;
                out.face(corners, normals, new double[] {left, low, left, high, right, high, right, low});
            }
        }
    }

    private static double[] minus(double[] a, double[] b) {
        return new double[] {a[0] - b[0], a[1] - b[1], a[2] - b[2]};
    }

    private static double smooth(double t) {
        double c = Math.clamp(t, 0, 1);
        return c * c * (3 - 2 * c);
    }
}
