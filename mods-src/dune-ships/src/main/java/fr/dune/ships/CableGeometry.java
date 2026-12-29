package fr.dune.ships;

import java.util.ArrayList;
import java.util.List;

/**
 * The shape of the cables of a loaded carrier: where they are made fast, and the solid that draws one. Plain numbers
 * only, so that it is tested without the game (tests/CableGeometryTest.java).
 */
public final class CableGeometry {
    /** Under this gap between the two hulls a cable would not be seen. */
    static final double SHORTEST = 1;
    /** The corners aimed at, as a share of the common area kept clear of its edges. */
    private static final double INSET = 0.12;
    private static final double SECTION = 2;

    private CableGeometry() {
    }

    /** A point; y is up. */
    public record Point(double x, double y, double z) {
        Point add(double dx, double dy, double dz) {
            return new Point(x + dx, y + dy, z + dz);
        }
    }

    /** One cable: its end on the carrier and its end on the load, as indices in the two lists given. */
    public record Tie(int hull, int load) {
    }

    /**
     * One cable toward each corner of what both craft cover, straight down wherever the carrier is above the load.
     *
     * @param hull the underside of each column of the carrier, at the middle of the column
     * @param load the top of each column of the load, in the same frame
     */
    public static List<Tie> ties(List<Point> hull, List<Point> load) {
        int[] above = new int[load.size()];
        List<Integer> pool = new ArrayList<>();
        for (int i = 0; i < load.size(); i++) {
            Point top = load.get(i);
            above[i] = -1;
            for (int j = 0; j < hull.size(); j++) {
                Point under = hull.get(j);
                if (Math.abs(under.x - top.x) <= 0.5 && Math.abs(under.z - top.z) <= 0.5
                        && under.y - top.y >= SHORTEST) {
                    above[i] = j;
                    pool.add(i);
                    break;
                }
            }
        }
        boolean straight = !pool.isEmpty();
        if (!straight) {
            // nothing of the carrier is over the load: the cables go aslant to the nearest of it
            for (int i = 0; i < load.size(); i++) {
                pool.add(i);
            }
        }
        List<Tie> ties = new ArrayList<>(4);
        if (pool.isEmpty()) {
            return ties;
        }
        double minX = Double.MAX_VALUE, maxX = -Double.MAX_VALUE, minZ = Double.MAX_VALUE, maxZ = -Double.MAX_VALUE;
        for (int i : pool) {
            Point p = load.get(i);
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minZ = Math.min(minZ, p.z);
            maxZ = Math.max(maxZ, p.z);
        }
        boolean[] taken = new boolean[load.size()];
        for (int corner = 0; corner < 4; corner++) {
            double x = minX + (maxX - minX) * ((corner & 1) == 0 ? INSET : 1 - INSET);
            double z = minZ + (maxZ - minZ) * ((corner & 2) == 0 ? INSET : 1 - INSET);
            int best = -1;
            double near = Double.MAX_VALUE;
            for (int i : pool) {
                Point p = load.get(i);
                double far = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
                if (!taken[i] && far < near) {
                    near = far;
                    best = i;
                }
            }
            if (best < 0) {
                break;
            }
            taken[best] = true;
            int end = straight ? above[best] : nearest(hull, load.get(best));
            if (end >= 0) {
                ties.add(new Tie(end, best));
            }
        }
        return ties;
    }

    private static int nearest(List<Point> hull, Point top) {
        int best = -1;
        double near = Double.MAX_VALUE;
        for (int j = 0; j < hull.size(); j++) {
            Point p = hull.get(j);
            double far = (p.x - top.x) * (p.x - top.x) + (p.z - top.z) * (p.z - top.z);
            if (p.y - top.y >= SHORTEST && far < near) {
                near = far;
                best = j;
            }
        }
        return best;
    }

    /** One face of a bar: four corners, anticlockwise seen from outside, and the way it faces. */
    public record Face(Point a, Point b, Point c, Point d, Point normal) {
    }

    /** Pieces a cable is cut into, so that each takes the light of its own place. */
    public static int sections(Point from, Point to) {
        double dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
        return Math.max(1, (int) Math.ceil(Math.sqrt(dx * dx + dy * dy + dz * dz) / SECTION));
    }

    public static Point between(Point from, Point to, double share) {
        return new Point(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share,
                from.z + (to.z - from.z) * share);
    }

    /** A square bar from one point to another, closed at both ends; nothing when the two are the same. */
    public static List<Face> bar(Point from, Point to, double half) {
        double dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
        double length = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (length < 1.0E-6) {
            return List.of();
        }
        Point along = new Point(dx / length, dy / length, dz / length);
        // any direction across the bar: from the axis it follows least
        Point other = Math.abs(along.y) < 0.9 ? new Point(0, 1, 0) : new Point(1, 0, 0);
        Point u = unit(cross(other, along));
        Point v = cross(along, u);
        Point[] ring = {
                new Point((u.x + v.x) * half, (u.y + v.y) * half, (u.z + v.z) * half),
                new Point((v.x - u.x) * half, (v.y - u.y) * half, (v.z - u.z) * half),
                new Point((-u.x - v.x) * half, (-u.y - v.y) * half, (-u.z - v.z) * half),
                new Point((u.x - v.x) * half, (u.y - v.y) * half, (u.z - v.z) * half)};
        Point[] low = new Point[4];
        Point[] high = new Point[4];
        for (int i = 0; i < 4; i++) {
            low[i] = from.add(ring[i].x, ring[i].y, ring[i].z);
            high[i] = to.add(ring[i].x, ring[i].y, ring[i].z);
        }
        Point[] out = {v, new Point(-u.x, -u.y, -u.z), new Point(-v.x, -v.y, -v.z), u};
        List<Face> faces = new ArrayList<>(6);
        for (int i = 0; i < 4; i++) {
            int next = (i + 1) % 4;
            faces.add(new Face(low[i], low[next], high[next], high[i], out[i]));
        }
        faces.add(new Face(low[3], low[2], low[1], low[0], new Point(-along.x, -along.y, -along.z)));
        faces.add(new Face(high[0], high[1], high[2], high[3], along));
        return faces;
    }

    private static Point cross(Point a, Point b) {
        return new Point(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
    }

    private static Point unit(Point p) {
        double length = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
        return new Point(p.x / length, p.y / length, p.z / length);
    }
}
