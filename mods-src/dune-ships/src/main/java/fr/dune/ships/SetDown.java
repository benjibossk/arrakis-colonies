package fr.dune.ships;

/** When a carrier that is flown down with a load under it puts that load on the ground. Plain numbers, no game class: tests/SetDownTest. */
final class SetDown {
    /** This close to the ground the load is let go. */
    static final double CLEAR = 0.4;
    /** The heights are read a column every few blocks: a load that stops sooner stands on what lies between. */
    static final int RESTING_TICKS = 6;

    /** Ticks a load on its way down has not moved. */
    private int resting;
    /** The load is on the ground: the key that brought it there is not obeyed until it is let go. */
    private boolean held;

    /** What is left of the order to climb or go down. */
    double order(double up) {
        if (!held) {
            return up;
        }
        held = up < 0;
        return Math.max(up, 0);
    }

    boolean held() {
        return held;
    }

    /**
     * One tick on the way down.
     *
     * @param near      the load is in the last blocks over the ground
     * @param clearance blocks between the load and the ground
     * @param moved     blocks the ship went up in the last tick
     * @param pace      blocks a tick it was asked to go down
     * @return true when the load has to be let go
     */
    boolean lower(boolean near, double clearance, double moved, double pace) {
        resting = near && moved > -pace * 0.4 ? resting + 1 : 0;
        if (clearance > CLEAR && resting <= RESTING_TICKS) {
            return false;
        }
        resting = 0;
        held = true;
        return true;
    }

    void stop() {
        resting = 0;
    }
}
