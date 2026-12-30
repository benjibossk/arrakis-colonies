// Run by tools/test_scarab.js against the mod's ScarabRules.java: javac only, no game classes.
import fr.dune.vehicles.ScarabRules;

public class ScarabRulesTest {
    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    public static void main(String[] args) {
        check(ScarabRules.SPEED < ScarabRules.ROAD_SPEED, "faster on roads and rock");
        check(ScarabRules.burn(0) + ScarabRules.burn(1) == 3, "half again as much fuel over two ticks");
        check(!ScarabRules.deep(false, false, false), "dry ground");
        check(!ScarabRules.deep(false, true, false), "a ford one block deep is crossed");
        check(!ScarabRules.deep(true, false, false), "water at the height of the car only, over a block");
        check(ScarabRules.deep(false, true, true), "two blocks of water under the car");
        check(ScarabRules.deep(true, true, false), "two blocks of water, car at the surface");
        check(ScarabRules.throttle(0.3F, true) == 0, "no throttle towards deep water");
        check(ScarabRules.throttle(-0.1F, false) == -0.1F, "the other way stays free");
        System.out.println("rules ok");
    }
}
