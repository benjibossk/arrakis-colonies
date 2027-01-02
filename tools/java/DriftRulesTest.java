// Run by tools/test_floaters.js against the mod's DriftRules.java: javac only, no game classes.
import fr.dune.vehicles.DriftRules;

public class DriftRulesTest {
    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    public static void main(String[] args) {
        check(DriftRules.stopsAt(true, false), "stopped at the bank");
        check(!DriftRules.stopsAt(true, true) && !DriftRules.stopsAt(false, true), "a craft in the lake may leave");
        float leg = 0;
        int ticks = 0;
        for (int still = 0; leg < 1; still++, ticks++) {
            float was = leg;
            leg = DriftRules.stance(leg, still);
            check(leg >= was && leg - was <= DriftRules.LEG_STEP + 1e-6, "no jump of the legs");
            check(still >= DriftRules.STILL || leg == 0, "a short stop keeps them folded");
        }
        check(ticks > 15 && ticks < 30, "down in about a second: " + ticks);
        for (ticks = 0; leg > 0; ticks++) {
            leg = DriftRules.stance(leg, 0);
        }
        check(ticks >= 13 && ticks <= 15, "folded in two thirds of a second: " + ticks);
        check(DriftRules.ease(0) == 0 && DriftRules.ease(1) == 1 && Math.abs(DriftRules.ease(0.5F) - 0.5) < 1e-6, "ease");
        float spin = 0;
        for (int i = 0; i < 100; i++) {
            spin = DriftRules.spin(spin, true, 0);
        }
        check(Math.abs(spin - DriftRules.IDLE_SPIN) < 0.001, "idle");
        for (int i = 0; i < 100; i++) {
            spin = DriftRules.spin(spin, true, 2);
        }
        check(Math.abs(spin - DriftRules.FULL_SPIN) < 0.001, "full speed");
        for (int i = 0; i < 100; i++) {
            spin = DriftRules.spin(spin, false, 1);
        }
        check(spin == 0, "stopped");
        System.out.println("drift ok");
    }
}
