package fr.dune.vehicles;

/**
 * What the kits of a vehicle change. No Minecraft here: tools/test_kits.js compiles this file alone. A "mask" is the
 * sum of the bits of the fitted kits.
 */
public final class KitRules {
    public static final int TANK = 24000;
    public static final int BIG_TANK = 32000;

    private KitRules() {
    }

    /** The slots of a vehicle, by its id: the kits it can take. Only the sandbike and the buggy have any so far. */
    public static boolean fits(String vehicle, Kit kit) {
        return switch (vehicle) {
            case "sandbike" -> kit != Kit.ARMOR;
            case "buggy" -> kit != Kit.ENGINE;
            default -> false;
        };
    }

    public static int maxFuel(int mask) {
        return Kit.TANK.in(mask) ? BIG_TANK : TANK;
    }

    public static float maxHealth(float base, int mask) {
        return Kit.ARMOR.in(mask) ? base + 15.0F : base;
    }

    /** The armour takes away 15% of every hit. */
    public static float damage(float amount, int mask) {
        return Kit.ARMOR.in(mask) ? amount * 0.85F : amount;
    }

    public static float speed(float base, int mask) {
        return Kit.ENGINE.in(mask) ? base * 17.0F / 15.0F : base;
    }

    /** Fuel burnt on one moving tick: 30% more with the tuned engine, 20% more under armour, spread over ticks. */
    public static int burn(long tick, int base, int mask) {
        long percent = (Kit.ENGINE.in(mask) ? 130 : 100) * (Kit.ARMOR.in(mask) ? 120 : 100) / 100;
        return (int) (tick * base * percent / 100 - (tick - 1) * base * percent / 100);
    }

    /** A louder engine or a heavier hull is heard from farther by the worm. */
    public static int wormSign(int base, int mask) {
        return base + (Kit.ENGINE.in(mask) ? 1 : 0) + (Kit.ARMOR.in(mask) ? 1 : 0);
    }

    /** Slots of the trunk of a vehicle, whole rows of nine. */
    public static int trunkSlots(String vehicle, int mask) {
        int bag = Kit.BAG.in(mask) ? 9 : 0;
        return switch (vehicle) {
            case "sandbike" -> bag;
            case "buggy" -> 18 + bag;
            case "groundcar" -> 9;
            case "suspensor_scarab" -> 18;
            case "suspensor_shuttle" -> 27;
            default -> 0;
        };
    }

    /** Health after the maximum changes: the same share of it, so that fitting a kit back and forth repairs nothing. */
    public static float rescale(float health, float oldMax, float newMax) {
        return health >= oldMax ? newMax : health * newMax / oldMax;
    }

    /** The extra tank only comes off once what is left fits in the tank of the vehicle. */
    public static boolean canRemove(Kit kit, int mask, int fuel) {
        return kit.in(mask) && (kit != Kit.TANK || fuel <= TANK);
    }
}
