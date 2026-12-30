package fr.dune.ships;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * What decides how a load hangs and which blocks belong to it. Plain numbers only, so that it is tested without the
 * game (tools/java/CargoRulesTest.java).
 */
public final class CargoRules {
    /** A carrier that leans less than this, in radians, is upright. */
    static final double UPRIGHT = 0.01;

    private CargoRules() {
    }

    /** How far a craft with this orientation leans, in radians, wherever it heads. */
    public static double lean(double x, double y, double z, double w) {
        double up = 1 - 2 * (x * x + z * z) / (x * x + y * y + z * z + w * w);
        return Math.acos(Math.max(-1, Math.min(1, up)));
    }

    /** The heading left once a craft with this orientation has righted itself, in radians around the vertical. */
    public static double heading(double x, double y, double z, double w) {
        return 2 * Math.atan2(y, w);
    }

    /** A load waits for its carrier to stand upright, but not for ever. */
    public static boolean waits(double lean, double waited, double limit) {
        return lean > UPRIGHT && waited <= limit;
    }

    /**
     * The blocks of the largest single piece, in the order given. Blocks hold together by a face or an edge, as Sable
     * has it: it would cut the others off as wrecks of their own.
     *
     * @param blocks x, y, z of each block, none twice
     */
    public static List<int[]> largest(List<int[]> blocks) {
        Map<List<Integer>, Integer> at = new HashMap<>(blocks.size() * 2);
        for (int i = 0; i < blocks.size(); i++) {
            int[] b = blocks.get(i);
            at.put(List.of(b[0], b[1], b[2]), i);
        }
        int[] piece = new int[blocks.size()];
        Arrays.fill(piece, -1);
        int best = -1;
        int most = 0;
        ArrayDeque<Integer> open = new ArrayDeque<>();
        for (int first = 0; first < piece.length; first++) {
            if (piece[first] >= 0) {
                continue;
            }
            int size = 0;
            piece[first] = first;
            open.add(first);
            while (!open.isEmpty()) {
                int[] b = blocks.get(open.poll());
                size++;
                for (int dx = -1; dx <= 1; dx++) {
                    for (int dy = -1; dy <= 1; dy++) {
                        for (int dz = -1; dz <= 1; dz++) {
                            if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 2) {
                                continue;
                            }
                            Integer next = at.get(List.of(b[0] + dx, b[1] + dy, b[2] + dz));
                            if (next != null && piece[next] < 0) {
                                piece[next] = first;
                                open.add(next);
                            }
                        }
                    }
                }
            }
            if (size > most) {
                most = size;
                best = first;
            }
        }
        List<int[]> kept = new ArrayList<>(most);
        for (int i = 0; i < piece.length; i++) {
            if (piece[i] == best) {
                kept.add(blocks.get(i));
            }
        }
        return kept;
    }
}
