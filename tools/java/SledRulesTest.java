// Run by tools/test_sled.js against the mod's SledRules.java: javac only, no game classes.
import fr.dune.vehicles.SledRules;

public class SledRulesTest {
    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    public static void main(String[] args) {
        check(SledRules.follows("atreides", "follow", "p1", "p1"), "a follower of the pilot boards");
        check(!SledRules.follows("atreides", "hold", "p1", "p1"), "a soldier holding a post stays");
        check(!SledRules.follows("atreides", "move", "p1", "p1"), "a soldier on the march stays");
        check(!SledRules.follows("atreides", "follow", "p2", "p1"), "a follower of another player stays");
        check(!SledRules.follows("atreides", "follow", "", ""), "no leader, no boarding");
        check(!SledRules.follows("", "follow", "p1", "p1"), "a soldier of no army stays");
        check(!SledRules.climbs(0.0, false), "flat ground");
        check(!SledRules.climbs(-0.6, false), "downhill");
        check(!SledRules.climbs(0.08, true), "rising on water is not a slope");
        check(SledRules.climbs(0.6, false), "a step up");
        check(SledRules.stepsFromWater(true, true) && !SledRules.stepsFromWater(false, true) && !SledRules.stepsFromWater(true, false), "only what floats climbs from water");
        check(SledRules.stepHeight(true, true) >= 1.6F && SledRules.stepHeight(true, true) < 2F, "a shore one block above the water, not two");
        check(SledRules.stepHeight(true, false) == 1.1F && SledRules.stepHeight(false, true) == 1.1F, "one block on land, and for the others");
        check(SledRules.topSpeed(SledRules.SPEED, true) == SledRules.CLIMB_SPEED, "slow uphill");
        check(SledRules.topSpeed(SledRules.SPEED, false) == SledRules.SPEED, "full speed on the flat");
        check(SledRules.CLIMB_SPEED < SledRules.SPEED / 2, "climbing is a labour");
        check(SledRules.BOARDING_TICKS % SledRules.BOARDING_EVERY == 0, "the last look is at the end of the window");
        System.out.println("rules ok");
    }
}
