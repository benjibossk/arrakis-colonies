package fr.dune.ships;

/**
 * The shapes of the moving parts that are drawn instead of being built. Each is given as four-cornered faces, relative to
 * its root, in the axes of the ship: x to the right, y up, z to the back. No class of the game here.
 */
public final class RigMesh {
    /** Receives the corners of a face in order, then is told which material it has. */
    public interface Sink {
        void face(int material, double[] corners, double nx, double ny, double nz, double u, double v);
    }

    public static final int BLADE = 0;
    public static final int SPAR = 1;
    private static final double ARM = 0.16;

    private RigMesh() {
    }

    /**
     * One long thin blade: a dark arm, then a leading edge that carries a narrow vane, widest at two fifths.
     *
     * @param side    1 on the right flank, -1 on the left one
     * @param section length of a piece, in blocks: longer ones cost less, from afar
     * @param trail   only the vane, for the blur
     */
    public static void blade(Sink out, WingMotion.Pose pose, double length, double chord, int side, double section,
                             boolean trail) {
        double sweep = Math.toRadians(pose.sweep()), lift = Math.toRadians(pose.lift());
        // along the blade, towards its trailing edge, and out of its upper face
        double ax = side * Math.cos(sweep) * Math.cos(lift), ay = Math.sin(lift), az = Math.sin(sweep) * Math.cos(lift);
        double tx = -side * Math.sin(sweep), tz = Math.cos(sweep);
        double ux = -side * Math.cos(sweep) * Math.sin(lift), uy = Math.cos(lift), uz = -Math.sin(sweep) * Math.sin(lift);
        int pieces = Math.max(3, (int) Math.round(length / section));
        double[] frame = {ax, ay, az, tx, 0, tz, ux, uy, uz};
        for (int i = 0; i < pieces; i++) {
            double from = length * i / pieces, to = length * (i + 1) / pieces;
            double a = from / length, b = to / length;
            double bendA = pose.bend() * a * a, bendB = pose.bend() * b * b;
            double size = mix(0.34, 0.12, a), next = mix(0.34, 0.12, b);
            if (!trail) {
                bar(out, SPAR, frame, side, from, to, -size / 2, size / 2, -next / 2, next / 2, size, next, bendA, bendB, i == pieces - 1);
            }
            if (b > ARM) {
                double wide = chord * vane(a), then = chord * vane(b);
                double thick = trail ? 0 : 0.1;
                bar(out, BLADE, frame, side, from, to, size / 2, size / 2 + wide, next / 2, next / 2 + then, thick, thick,
                        bendA, bendB, i == pieces - 1 && !trail);
            }
        }
    }

    /** Width of the vane along the blade, from 0 to 1. */
    private static double vane(double at) {
        if (at < ARM) {
            return 0;
        }
        double t = (at - ARM) / (1 - ARM);
        return t < 0.35 ? 0.35 + 0.65 * Math.sin(t / 0.35 * Math.PI / 2) : 1 - 0.68 * Math.pow((t - 0.35) / 0.65, 1.6);
    }

    /** A piece of a blade between two distances, two edges at each end. Without thickness: one face, seen from both sides. */
    private static void bar(Sink out, int material, double[] f, int side, double from, double to, double a1, double a2,
                            double b1, double b2, double thickA, double thickB, double bendA, double bendB, boolean tip) {
        double length = to - from;
        double[] p = {
            from, a1, bendA + thickA / 2, from, a2, bendA + thickA / 2, to, b2, bendB + thickB / 2, to, b1, bendB + thickB / 2,
            from, a1, bendA - thickA / 2, from, a2, bendA - thickA / 2, to, b2, bendB - thickB / 2, to, b1, bendB - thickB / 2};
        double[] w = new double[24];
        for (int i = 0; i < 8; i++) {
            for (int k = 0; k < 3; k++) {
                w[i * 3 + k] = p[i * 3] * f[k] + p[i * 3 + 1] * f[3 + k] + p[i * 3 + 2] * f[6 + k];
            }
        }
        double wide = Math.max(a2 - a1, b2 - b1);
        face(out, material, w, side > 0 ? UP : UP_LEFT, f[6], f[7], f[8], length, wide);
        if (thickA <= 0) {
            return;
        }
        face(out, material, w, side > 0 ? DOWN : DOWN_LEFT, -f[6], -f[7], -f[8], length, wide);
        face(out, material, w, side > 0 ? FRONT : FRONT_LEFT, -f[3], -f[4], -f[5], length, thickA);
        face(out, material, w, side > 0 ? BACK : BACK_LEFT, f[3], f[4], f[5], length, thickA);
        if (tip) {
            face(out, material, w, side > 0 ? TIP : TIP_LEFT, f[0], f[1], f[2], wide, thickA);
        }
    }

    // corners counter-clockwise seen from outside; the left flank is a mirror image, its order is reversed
    private static final int[] UP = {0, 1, 2, 3}, UP_LEFT = {3, 2, 1, 0};
    private static final int[] DOWN = {7, 6, 5, 4}, DOWN_LEFT = {4, 5, 6, 7};
    private static final int[] FRONT = {4, 0, 3, 7}, FRONT_LEFT = {7, 3, 0, 4};
    private static final int[] BACK = {6, 2, 1, 5}, BACK_LEFT = {5, 1, 2, 6};
    private static final int[] TIP = {7, 3, 2, 6}, TIP_LEFT = {6, 2, 3, 7};

    private static void face(Sink out, int material, double[] points, int[] order, double nx, double ny, double nz,
                             double u, double v) {
        double[] corners = new double[12];
        for (int i = 0; i < 4; i++) {
            System.arraycopy(points, order[i] * 3, corners, i * 3, 3);
        }
        out.face(material, corners, nx, ny, nz, u, v);
    }

    private static double mix(double a, double b, double part) {
        return a + (b - a) * part;
    }
}
