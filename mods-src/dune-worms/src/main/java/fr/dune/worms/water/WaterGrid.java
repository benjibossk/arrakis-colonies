package fr.dune.worms.water;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Worksites held by a fed water canal, and how a worm goes round them. Water is death to the sandworm.
 * The modpack scripts measure the canals (kubejs/server_scripts/dune_waterline.js) and hand them here as
 * column masks: nothing here reads a block. No game class, so that it can be run on its own.
 */
public final class WaterGrid {
    private static final Map<String, Map<Integer, Area>> AREAS = new HashMap<>();
    /** Ways tried, in degrees off the worm's own course, nearest first. */
    private static final int[] TURNS = {0, 25, 50, 75, 100, 130, 160, 180};

    private record Area(int minX, int minZ, int width, int length, String mask) {
        boolean has(int x, int z) {
            int i = x - minX, j = z - minZ;
            return i >= 0 && j >= 0 && i < width && j < length && mask.charAt(j * width + i) == '1';
        }
    }

    private WaterGrid() {
    }

    public static void set(String dimension, int id, int minX, int minZ, int width, int length, String mask) {
        if (width <= 0 || length <= 0 || mask.length() != width * length) {
            remove(dimension, id);
            return;
        }
        AREAS.computeIfAbsent(dimension, d -> new LinkedHashMap<>()).put(id, new Area(minX, minZ, width, length, mask));
    }

    public static void remove(String dimension, int id) {
        Map<Integer, Area> areas = AREAS.get(dimension);
        if (areas != null && areas.remove(id) != null && areas.isEmpty()) AREAS.remove(dimension);
    }

    public static void clear() {
        AREAS.clear();
    }

    /** Is this column inside a held worksite, its canal included? */
    public static boolean closed(String dimension, double x, double z) {
        Map<Integer, Area> areas = AREAS.get(dimension);
        if (areas == null) return false;
        int bx = (int) Math.floor(x), bz = (int) Math.floor(z);
        for (Area a : areas.values()) if (a.has(bx, bz)) return true;
        return false;
    }

    /** Distance to the nearest held column, or {@code reach} when there is none that close. */
    public static double clearance(String dimension, double x, double z, double reach) {
        Map<Integer, Area> areas = AREAS.get(dimension);
        if (areas == null) return reach;
        double best = reach * reach;
        for (Area a : areas.values()) {
            int x0 = Math.max(a.minX, (int) Math.floor(x - reach)), x1 = Math.min(a.minX + a.width - 1, (int) Math.floor(x + reach));
            int z0 = Math.max(a.minZ, (int) Math.floor(z - reach)), z1 = Math.min(a.minZ + a.length - 1, (int) Math.floor(z + reach));
            for (int bx = x0; bx <= x1; bx++) {
                for (int bz = z0; bz <= z1; bz++) {
                    if (!a.has(bx, bz)) continue;
                    double dx = Math.max(0, Math.max(bx - x, x - bx - 1)), dz = Math.max(0, Math.max(bz - z, z - bz - 1));
                    best = Math.min(best, dx * dx + dz * dz);
                }
            }
        }
        return Math.sqrt(best);
    }

    /**
     * The horizontal velocity a worm should take instead of (vx, vz), or null to keep its own.
     * A worm already inside is left alone: it must never be trapped there.
     *
     * @param half half the width of the worm
     * @param side one cell: the side (1 or -1) it keeps turning to until its way is clear
     */
    public static double[] steer(String dimension, double x, double z, double vx, double vz, double half, int[] side) {
        double speed = Math.sqrt(vx * vx + vz * vz);
        if (!AREAS.containsKey(dimension) || speed < 1.0e-4 || closed(dimension, x, z)) return null;
        double reach = half + speed * 8 + 2;
        double margin = half * 0.5;
        if (clearance(dimension, x, z, reach + margin) >= reach + margin) return null;
        // never wider than where it already is: a way out of the edge stays open
        double keep = Math.max(0, Math.min(margin, clearance(dimension, x, z, margin + 1) - 0.5));
        double course = Math.atan2(vz, vx);
        int first = side[0] < 0 ? -1 : 1;
        for (int turn : TURNS) {
            for (int k = 0; k < (turn == 0 || turn == 180 ? 1 : 2); k++) {
                int s = k == 0 ? first : -first;
                double a = course + Math.toRadians(s * turn);
                double dx = Math.cos(a), dz = Math.sin(a);
                // the very next step first: a corner can slip between two probes a block apart
                if (closed(dimension, x + dx * speed, z + dz * speed) || blocked(dimension, x, z, dx, dz, reach, keep)) continue;
                if (turn == 0) return null;
                side[0] = s;
                return new double[]{dx * speed, dz * speed};
            }
        }
        return new double[]{0, 0};
    }

    private static boolean blocked(String dimension, double x, double z, double dx, double dz, double reach, double margin) {
        for (double d = 1; d <= reach; d += 1) {
            double px = x + dx * d, pz = z + dz * d;
            if (closed(dimension, px, pz) || (margin > 0 && clearance(dimension, px, pz, margin) < margin)) return true;
        }
        return false;
    }
}
