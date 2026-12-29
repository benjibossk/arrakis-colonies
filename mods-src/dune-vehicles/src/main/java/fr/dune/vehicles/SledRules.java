package fr.dune.vehicles;

/** Numbers and decisions of the suspensor sled, kept free of game classes so they can be tested alone. */
public final class SledRules {
    public static final float SPEED = 0.32F;
    public static final float CLIMB_SPEED = 0.12F;
    public static final int CLIMB_TICKS = 15;
    /** Followers step aboard during this time after the pilot takes the controls, then nothing looks again. */
    public static final int BOARDING_TICKS = 100;
    public static final int BOARDING_EVERY = 10;
    public static final double REACH = 6.0;

    private SledRules() {
    }

    /** Only a soldier of an army, ordered to follow this very pilot, comes aboard. */
    public static boolean follows(String side, String order, String leader, String pilot) {
        return !side.isEmpty() && "follow".equals(order) && !leader.isEmpty() && leader.equals(pilot);
    }

    /** A step up under the hull, as opposed to bobbing on water or settling. */
    public static boolean climbs(double rise, boolean inWater) {
        return !inWater && rise > 0.05;
    }

    /** Only what floats climbs a bank straight from the water. */
    public static boolean stepsFromWater(boolean floats, boolean inWater) {
        return floats && inWater;
    }

    /** Afloat, the hull sits half a block under the surface: a shore one block above the water is within reach. */
    public static float stepHeight(boolean floats, boolean inWater) {
        return floats && inWater ? 1.75F : 1.1F;
    }

    public static float topSpeed(float max, boolean climbing) {
        return climbing ? Math.min(max, CLIMB_SPEED) : max;
    }
}
