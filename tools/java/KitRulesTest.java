// Run by tools/test_kits.js against the mod's Kit.java and KitRules.java: javac only, no game classes.
import fr.dune.vehicles.Kit;
import fr.dune.vehicles.KitRules;

public class KitRulesTest {
    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    static int mask(Kit... kits) {
        int mask = 0;
        for (Kit kit : kits) {
            mask |= kit.bit();
        }
        return mask;
    }

    static boolean near(float a, float b) {
        return Math.abs(a - b) < 0.001F;
    }

    static int burnt(int base, int mask) {
        int total = 0;
        for (int tick = 1; tick <= 1000; tick++) {
            total += KitRules.burn(tick, base, mask);
        }
        return total;
    }

    public static void main(String[] args) {
        for (String vehicle : new String[] {"sandbike", "buggy"}) {
            int slots = 0;
            for (Kit kit : Kit.values()) {
                check(Kit.of(kit.id) == kit, "id " + kit.id);
                slots += KitRules.fits(vehicle, kit) ? 1 : 0;
            }
            check(slots == 3, "three slots on the " + vehicle);
        }
        check(!KitRules.fits("sandbike", Kit.ARMOR) && !KitRules.fits("buggy", Kit.ENGINE), "closed slots");
        for (String other : new String[] {"ornithopter", "groundcar", "royal_cart", "suspensor_sled", "suspensor_scarab",
                "suspensor_shuttle", "suspensor_spotter"}) {
            for (Kit kit : Kit.values()) {
                check(!KitRules.fits(other, kit), "no kit on the " + other);
            }
        }
        check(Kit.of("cannon") == null, "unknown id");

        check(KitRules.maxFuel(0) == 24000 && KitRules.maxFuel(mask(Kit.TANK)) == 32000, "tank");
        check(near(KitRules.maxHealth(40, mask(Kit.ARMOR)), 55) && near(KitRules.maxHealth(40, 0), 40), "armour health");
        check(near(KitRules.damage(10, mask(Kit.ARMOR)), 8.5F) && near(KitRules.damage(10, mask(Kit.BAG)), 10), "armour");
        check(near(KitRules.speed(0.75F, mask(Kit.ENGINE)), 0.85F) && near(KitRules.speed(0.45F, mask(Kit.ENGINE)), 0.51F),
                "engine speed");
        check(near(KitRules.speed(0.5F, mask(Kit.ARMOR, Kit.TANK)), 0.5F), "no other kit changes the speed");
        check(burnt(1, 0) == 1000 && burnt(2, 0) == 2000, "bare burn is unchanged");
        check(burnt(1, mask(Kit.ENGINE)) == 1300 && burnt(1, mask(Kit.ARMOR)) == 1200, "engine and armour burn more");
        check(KitRules.wormSign(2, mask(Kit.ENGINE)) == 3 && KitRules.wormSign(3, mask(Kit.ARMOR)) == 4
                && KitRules.wormSign(3, mask(Kit.BAG, Kit.TANK)) == 3, "worm");

        check(KitRules.trunkSlots("sandbike", 0) == 0 && KitRules.trunkSlots("sandbike", mask(Kit.BAG)) == 9, "bike trunk");
        check(KitRules.trunkSlots("buggy", 0) == 18 && KitRules.trunkSlots("buggy", mask(Kit.BAG)) == 27, "buggy trunk");
        check(KitRules.trunkSlots("groundcar", 0) == 9 && KitRules.trunkSlots("suspensor_scarab", 0) == 18
                && KitRules.trunkSlots("ornithopter", 0) == 0, "the other trunks are as before");
        check(KitRules.trunkSlots("suspensor_shuttle", 0) == 27 && KitRules.trunkSlots("suspensor_spotter", 0) == 0, "shuttle and spotter");

        check(near(KitRules.rescale(40, 40, 55), 55), "whole stays whole");
        check(near(KitRules.rescale(KitRules.rescale(20, 40, 55), 55, 40), 20), "fitting and removing repairs nothing");
        check(KitRules.canRemove(Kit.TANK, mask(Kit.TANK), 24000), "tank off when it fits");
        check(!KitRules.canRemove(Kit.TANK, mask(Kit.TANK), 24001), "no fuel is lost");
        check(!KitRules.canRemove(Kit.BAG, 0, 0), "nothing to remove");
        System.out.println("kit rules ok");
    }
}
