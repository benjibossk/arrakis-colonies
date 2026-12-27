package fr.dune.worms.craft;

/**
 * When a craft built by players is on the sand, rolling or flying. Numbers only, no game class: tools/test_worm_crafts.js
 * reads the one-line rules below and plays them, so keep each of them a single return.
 */
final class CraftRules {
    /** Blocks between the hull and the ground: up to this, the craft touches it. */
    static final double TOUCH = 1.25;
    /** Wheels hang below the blocks of the craft: with wheels, the hull may be this much higher. */
    static final double WHEELS = 1.5;
    /** A craft deeper than this below the surface is in a cave, not on the sand. */
    static final double BURIED = 6;
    /** Blocks per second: 0.1 block per tick, the same threshold as for the other vehicles. */
    static final double ROLLING = 2;
    /** Faster than this is a teleport. */
    static final double TELEPORT = 200;
    /** Engines higher than this are not heard, nor looked for. */
    static final double LOW = 16;
    /** Ticks: at the top of a jump the game no longer ties the player to the deck. A jump lasts 12 ticks. */
    static final int JUMP = 20;

    private CraftRules() {
    }

    static boolean stillAboard(boolean seated, int since) {
        return !seated && since >= 0 && since <= JUMP;
    }

    static double height(double hull, double ground, boolean wheels) {
        return hull - ground - (wheels ? WHEELS : 0);
    }

    static boolean onSand(int sandPoints, double height) {
        return sandPoints >= 3 && height > -BURIED;
    }

    static boolean flying(double height) {
        return height > TOUCH;
    }

    static boolean rolling(boolean house, boolean sand, double height, double speed) {
        return !house && sand && height <= TOUCH && speed >= ROLLING && speed < TELEPORT;
    }

    /** Do the steps, or the mount, of a player count? Not in flight, not even a run on the deck; not in the seat of a craft. */
    static boolean ownNoise(boolean aboard, boolean flying, boolean seated) {
        return !flying && !(aboard && seated);
    }
}
