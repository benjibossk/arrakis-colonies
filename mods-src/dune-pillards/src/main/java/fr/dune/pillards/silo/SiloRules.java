package fr.dune.pillards.silo;

/** The sums of the spice silo, without a single game class: tools/test_silo.js runs them alone. */
public final class SiloRules {
    /** Spice held at level 0 (not built) to 5. */
    private static final int[] CAPACITY = {0, 300, 600, 1200, 2000, 3000};
    public static final int MAX_LEVEL = CAPACITY.length - 1;
    /** What one block of spice is worth, as in its recipe. */
    public static final int BLOCK = 9;

    private SiloRules() {}

    public static int capacity(int level) {
        return CAPACITY[Math.max(0, Math.min(MAX_LEVEL, level))];
    }

    /** Free room. Never below zero: a silo taken down by a level keeps what it holds and takes nothing more. */
    public static int room(int stock, int capacity) {
        return Math.max(0, capacity - stock);
    }

    /** Loose spice that goes in. */
    public static int depositLoose(int asked, int carried, int room) {
        return Math.max(0, Math.min(asked, Math.min(carried, room)));
    }

    /** Whole blocks that go in, after the loose spice. A block is never broken: it goes in whole or not at all. */
    public static int depositBlocks(int asked, int carried, int room) {
        return Math.max(0, Math.min(Math.min(asked, room) / BLOCK, carried));
    }

    /** Spice that comes out: never more than the stock, nor than the pockets can take. */
    public static int withdraw(int asked, int stock, int pockets) {
        return Math.max(0, Math.min(asked, Math.min(stock, pockets)));
    }

    /** A change asked by another system: what is really applied, between an empty silo and a full one. */
    public static int change(int asked, int stock, int capacity) {
        return asked >= 0 ? Math.min(asked, room(stock, capacity)) : -Math.min(stock, asked == Integer.MIN_VALUE ? Integer.MAX_VALUE : -asked);
    }
}
