package fr.dune.worms.block.thumper;

import java.util.List;

/**
 * Several thumpers set far apart bring several worms. The rules that need no game
 * (tools/test_thumper_chorus.js runs them); points are {x, z}.
 */
public final class ThumperChorus {
    /** Two thumpers closer than this beat as one. Under the 128 blocks a server simulating 8 chunks still ticks. */
    public static final double SPACING = 80;
    /** How far apart the thumpers of one call may stand. */
    public static final double RANGE = 400;

    private ThumperChorus() {
    }

    private static boolean within(double[] a, double[] b, double distance) {
        double dx = a[0] - b[0], dz = a[1] - b[1];
        return dx * dx + dz * dz < distance * distance;
    }

    /** How many distinct places are beating around x, z, its own counted. */
    public static int sites(double x, double z, List<double[]> thumpers) {
        double[] here = {x, z};
        List<double[]> sites = new java.util.ArrayList<>();
        sites.add(here);
        for (double[] thumper : thumpers) {
            if (within(thumper, here, RANGE) && sites.stream().noneMatch(s -> within(s, thumper, SPACING))) sites.add(thumper);
        }
        return sites.size();
    }

    /** Is a worm already on its way to this place? */
    public static boolean served(double x, double z, List<double[]> targets) {
        double[] here = {x, z};
        return targets.stream().anyMatch(t -> within(t, here, SPACING));
    }

    /**
     * May this thumper still call? With no worm around it always may, as before. A further worm needs
     * another place beating, none coming here already, and room under both caps.
     */
    public static boolean mayCall(int around, int sites, int inLevel, boolean served, int cap, int levelCap) {
        if (around == 0) return true;
        return !served && around < Math.min(cap, sites) && inLevel < levelCap;
    }

    /** The smallest size (ordinal of WormSize) of the worm that comes when others are there: adult, then large. */
    public static int sizeFloor(int around) {
        return Math.max(0, Math.min(around, 2));
    }
}
