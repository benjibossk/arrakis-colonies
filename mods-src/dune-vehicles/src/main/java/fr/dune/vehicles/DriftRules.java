package fr.dune.vehicles;

/**
 * Numbers and decisions of the closed craft that came after the scarab: the van, the shuttle and the spotter. They
 * glide like it and stop before deep water. Kept free of game classes so they can be tested alone.
 */
public final class DriftRules {
    public static final float SHUTTLE_SPEED = 0.36F;
    public static final float SHUTTLE_ROAD_SPEED = 0.42F;
    public static final float SPOTTER_SPEED = 0.60F;
    /** Ticks without a move before the spotter puts its legs down. */
    public static final int STILL = 8;
    /** Share of the way the legs go in one tick: about two thirds of a second from one pose to the other. */
    public static final float LEG_STEP = 0.075F;
    /** Radians per tick of the turbine, idling and at full speed. */
    public static final float IDLE_SPIN = 0.25F;
    public static final float FULL_SPIN = 1.1F;

    private DriftRules() {
    }

    /** Deep water stops a craft at the bank, but one that already stands in it may always drive out. */
    public static boolean stopsAt(boolean deepAhead, boolean deepHere) {
        return deepAhead && !deepHere;
    }

    /** Where the legs are heading: 1 on the ground, 0 folded. */
    public static float stance(float now, int stillTicks) {
        return stillTicks >= STILL ? Math.min(1, now + LEG_STEP) : Math.max(0, now - LEG_STEP);
    }

    /** Even start and end of a move that runs from 0 to 1. */
    public static float ease(float k) {
        return k * k * (3 - 2 * k);
    }

    /** The turbine takes a second or two to start and to die. load is the speed, from 0 to 1. */
    public static float spin(float now, boolean running, float load) {
        float wanted = running ? IDLE_SPIN + (FULL_SPIN - IDLE_SPIN) * Math.min(1, load) : 0;
        return now + Math.max(-0.02F, Math.min(0.04F, wanted - now));
    }
}
