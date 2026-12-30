package fr.dune.vehicles;

/** Numbers and decisions of the closed suspensor car, kept free of game classes so they can be tested alone. */
public final class ScarabRules {
    public static final float SPEED = 0.30F;
    public static final float ROAD_SPEED = 0.50F;

    private ScarabRules() {
    }

    /** Fuel burnt on one moving tick: half again as much as a wheeled vehicle (2, 1, 2, 1...). */
    public static int burn(long tick) {
        return tick % 2 == 0 ? 2 : 1;
    }

    /**
     * Water at least two blocks deep in a column, given the block at the height of the car and the two under it.
     * A ford one block deep is crossed like any wheeled vehicle does; deeper water stops the car at the bank.
     */
    public static boolean deep(boolean level, boolean below, boolean belowThat) {
        return below && (level || belowThat);
    }

    /** The throttle once deep water lies ahead of the way it pushes: nothing, so the other way stays free. */
    public static float throttle(float target, boolean deepAhead) {
        return deepAhead ? 0 : target;
    }
}
