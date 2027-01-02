package fr.dune.vehicles;

import java.util.ArrayList;
import java.util.List;

/**
 * The parts of a long craft that stick out of its collision box, which the game keeps square. They stop at walls by
 * themselves: a move or a turn is refused when it would push them further into the blocks. Further is the word: a hull
 * already caught in a wall can always leave it, and any way in is also a way out. Up and down are never refused.
 * No game class here: blocks are boxes of six numbers (min x, y, z, max x, y, z), and so can be tested alone.
 */
public final class HullRules {
    /** A box of the hull, in blocks from the middle of the craft at ground level: half width, bottom, top, back, front. */
    public record Part(double half, double low, double high, double back, double front) {
    }

    public record Pose(double x, double y, double z, float yaw) {
    }

    /** What a craft has beyond its box. kerb is the lower nose, which a slope of whole blocks may pass through. */
    public record Hull(double boxHalf, Part kerb, List<Part> parts) {
        /** Distance from the middle to the farthest corner. */
        public double reach() {
            double far = 0;
            for (Part p : all()) {
                far = Math.max(far, Math.hypot(p.half, Math.max(Math.abs(p.back), Math.abs(p.front))));
            }
            return far;
        }

        public double low() {
            return all().stream().mapToDouble(Part::low).min().orElse(0);
        }

        public double high() {
            return all().stream().mapToDouble(Part::high).max().orElse(0);
        }

        private List<Part> all() {
            List<Part> out = new ArrayList<>(parts);
            out.add(kerb);
            return out;
        }
    }

    /** Nose up to 1.5 blocks beyond the box, tail up to 4.7. Read from the model: see tools/test_floaters.js. */
    public static final Hull SHUTTLE = new Hull(1.625,
            new Part(1.1, 1.15, 2.05, 1.6, 3.1),
            List.of(new Part(1.1, 2.05, 3.05, 1.6, 3.1),
                    new Part(1.7, 1.35, 3.0, -2.75, -1.6),
                    new Part(1.7, 1.7, 2.95, -5.5, -2.75),
                    new Part(1.6, 2.7, 2.95, -6.3, -5.5)));

    /** Cubic blocks: under this a hull only brushes a wall. */
    public static final double BRUSH = 1.0E-4;

    private HullRules() {
    }

    /** Cubic blocks of the hull inside the boxes at this pose. */
    public static double inside(Hull hull, Pose pose, List<double[]> blocks, boolean kerb) {
        double sum = kerb ? inside(hull.kerb, pose, blocks) : 0;
        for (Part part : hull.parts) {
            sum += inside(part, pose, blocks);
        }
        return sum;
    }

    public static boolean allows(Hull hull, Pose from, Pose to, List<double[]> blocks) {
        boolean kerb = !climbs(hull, to, blocks);
        double after = inside(hull, to, blocks, kerb);
        return after <= BRUSH || after <= inside(hull, from, blocks, kerb) + BRUSH;
    }

    /** The part of a move the hull lets through: all of it, else along one axis, else none. {dx, dz}. */
    public static double[] clip(Hull hull, Pose at, double dx, double dz, List<double[]> blocks) {
        double[][] tries = Math.abs(dx) >= Math.abs(dz)
                ? new double[][] {{dx, dz}, {dx, 0}, {0, dz}} : new double[][] {{dx, dz}, {0, dz}, {dx, 0}};
        for (double[] t : tries) {
            if (allows(hull, at, new Pose(at.x + t[0], at.y, at.z + t[1], at.yaw), blocks)) {
                return t;
            }
        }
        return new double[] {0, 0};
    }

    /** The part of a turn the hull lets through, in degrees. */
    public static float turn(Hull hull, Pose at, float degrees, List<double[]> blocks) {
        for (float part = degrees; Math.abs(part) > 0.2F; part /= 2) {
            if (allows(hull, at, new Pose(at.x, at.y, at.z, at.yaw + part), blocks)) {
                return part;
            }
        }
        return 0;
    }

    /**
     * Is the ground before the box a step to climb? There is more of it below one block than above: on a slope the
     * first step stands alone, while a wall is as thick at the height of the eyes as at the feet.
     */
    static boolean climbs(Hull hull, Pose pose, List<double[]> blocks) {
        double ahead = hull.boxHalf + 1.6, half = hull.kerb.half;
        double feet = inside(new Part(half, 0.1, 1.0, 0, ahead), pose, blocks);
        double eyes = inside(new Part(half, 1.1, 2.0, 0, ahead), pose, blocks);
        return feet - eyes > 0.3 * 2 * half * 0.9;
    }

    private static double inside(Part part, Pose pose, List<double[]> blocks) {
        double rad = Math.toRadians(pose.yaw), sin = Math.sin(rad), cos = Math.cos(rad);
        // forward is (-sin, cos), right is (-cos, -sin), as everywhere in the game
        double[][] corners = new double[4][];
        double[][] flat = {{-part.half, part.back}, {part.half, part.back}, {part.half, part.front}, {-part.half, part.front}};
        double minX = 1e9, minZ = 1e9, maxX = -1e9, maxZ = -1e9;
        for (int i = 0; i < 4; i++) {
            double x = pose.x - cos * flat[i][0] - sin * flat[i][1], z = pose.z - sin * flat[i][0] + cos * flat[i][1];
            corners[i] = new double[] {x, z};
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minZ = Math.min(minZ, z);
            maxZ = Math.max(maxZ, z);
        }
        double sum = 0;
        for (double[] b : blocks) {
            double tall = Math.min(b[4], pose.y + part.high) - Math.max(b[1], pose.y + part.low);
            if (tall > 0 && b[0] < maxX && b[3] > minX && b[2] < maxZ && b[5] > minZ) {
                sum += tall * area(corners, b);
            }
        }
        return sum;
    }

    /** Area shared by a turned rectangle and a block seen from above: the rectangle is cut by the four sides. */
    private static double area(double[][] shape, double[] b) {
        double[][] s = cut(cut(cut(cut(shape, 0, b[0], 1), 0, b[3], -1), 1, b[2], 1), 1, b[5], -1);
        double sum = 0;
        for (int i = 0; i < s.length; i++) {
            double[] p = s[i], q = s[(i + 1) % s.length];
            sum += p[0] * q[1] - q[0] * p[1];
        }
        return Math.abs(sum) / 2;
    }

    private static double[][] cut(double[][] shape, int axis, double at, int way) {
        List<double[]> out = new ArrayList<>(8);
        for (int i = 0; i < shape.length; i++) {
            double[] p = shape[i], q = shape[(i + 1) % shape.length];
            double a = (p[axis] - at) * way, b = (q[axis] - at) * way;
            if (a >= 0) {
                out.add(p);
            }
            if (a > 0 && b < 0 || a < 0 && b > 0) {
                double k = a / (a - b);
                out.add(new double[] {p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k});
            }
        }
        return out.toArray(new double[0][]);
    }
}
