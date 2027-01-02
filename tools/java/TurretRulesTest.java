// Run by tools/test_defenses.js against the mod's TurretRules.java: javac only, no game classes.
import fr.dune.defenses.TurretRules;

public class TurretRulesTest {
    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    public static void main(String[] args) {
        movement();
        aim();
        missile();
        targets();
        System.out.println("turret rules ok");
    }

    static void movement() {
        float p = 0;
        for (int rise : new int[] {60, 24, 10, 37}) {
            p = 0;
            int ticks = 0;
            int marks = 0;
            for (; p < TurretRules.OUT && ticks < 1000; ticks++) {
                float next = TurretRules.next(p, true, true, true, rise);
                check(next > p, "the head rises at each tick");
                check(TurretRules.up(next) >= TurretRules.up(p), "never back down");
                check(TurretRules.up(next) == 0 || TurretRules.door(next) == 1, "the doors are open before the head passes");
                check(TurretRules.cap(next) == 0 || TurretRules.up(next) == 1, "the hats open once the head is out");
                for (float mark : new float[] {0, TurretRules.DOORS, TurretRules.RISEN}) {
                    marks += TurretRules.leaves(p, next, mark) ? 1 : 0;
                }
                p = next;
            }
            check(ticks - rise >= 0 && ticks - rise <= 1 && TurretRules.cap(p) == 1, "out in the time of the config");
            check(marks == 3, "each sound of the way up once");
        }
        int down = 0;
        int marks = 0;
        for (float q = p; q > 0; down++) {
            float next = TurretRules.next(q, false, true, true, 24);
            for (float mark : new float[] {0, TurretRules.DOORS, TurretRules.RISEN}) {
                marks += TurretRules.leaves(q, next, mark) ? 1 : 0;
            }
            q = next;
        }
        check(down == 60 && marks == 2, "stowed in three seconds, whatever the way up");
        check(TurretRules.next(p, false, true, false, 24) == p, "not stowed while turned");
        check(TurretRules.next(p, false, true, true, 24) == p - 1, "stowed once in line");
        check(TurretRules.next(30, true, false, true, 24) == 30 && TurretRules.next(30, false, false, true, 24) == 30, "no rotation, no movement");
        check(TurretRules.next(0, false, true, true, 24) == 0, "stays closed");
    }

    static void aim() {
        check(TurretRules.turn(170, -170) == 178, "by the short way");
        check(TurretRules.turn(2, 0) == 0 && TurretRules.home(0, 0) && !TurretRules.home(3, 0), "comes home exactly");
        double[][] ways = {{10, 20, 3}, {-7, 9, 30}, {4, 30, -25}, {-12, 2, -9}, {0, 20, -20}, {1, 40, 0}};
        for (int facing = 0; facing < 4; facing++) {
            for (double[] w : ways) {
                double length = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
                double[] t = TurretRules.tubes(TurretRules.yawTo(w[0], w[2], facing), TurretRules.tiltTo(w[0], w[1], w[2]), facing);
                for (int i = 0; i < 3; i++) {
                    check(Math.abs(t[i] - w[i] / length) < 1e-4, "the tubes look at the target, facing " + facing);
                }
            }
            // the front of the plan (north, -z) and the front of the head turn together
            int[] front = TurretRules.rotate(0, -1, facing);
            double[] tubes = TurretRules.tubes(0, 90, facing);
            check(Math.abs(front[0] - tubes[0]) < 1e-6 && Math.abs(front[1] - tubes[2]) < 1e-6, "plan and head, facing " + facing);
        }
        check(TurretRules.tiltTo(10, -5, 0) == TurretRules.MAX_TILT, "the launchers never dig into the roof");
    }

    static void missile() {
        double[] a = {0, 1, 0};
        double[] b = {0, -1, 0};
        double max = Math.toRadians(15);
        for (int i = 0; i < 12; i++) {
            double[] next = TurretRules.steer(a, b, max);
            double length = Math.sqrt(next[0] * next[0] + next[1] * next[1] + next[2] * next[2]);
            check(Math.abs(length - 1) < 1e-6, "steady speed");
            double dot = a[0] * next[0] + a[1] * next[1] + a[2] * next[2];
            check(Math.acos(Math.min(1, dot)) <= max + 1e-6, "no sharper than its turn");
            a = next;
        }
        check(a[1] < -0.999, "half a turn in twelve ticks");
        check(TurretRules.worthFiring(20, 24, 0) && !TurretRules.worthFiring(20, 24, 1), "one missile for a phantom");
        check(TurretRules.worthFiring(30, 24, 1) && !TurretRules.worthFiring(30, 24, 2), "two for thirty hearts");
    }

    static void targets() {
        for (int i = 0; i < 32; i++) {
            boolean player = (i & 1) != 0, rider = (i & 2) != 0, owned = (i & 4) != 0, flying = (i & 8) != 0, marked = (i & 16) != 0;
            boolean foe = TurretRules.isFoe(player, rider, owned, flying, marked);
            check(!foe || !player && !rider && !owned, "never a player, their mount or their pet");
            check(foe || player || rider || owned || !flying && !marked, "every other flying enemy");
        }
        check(TurretRules.inReach(0, 48, 0, 48) && !TurretRules.inReach(0, 49, 0, 48), "range");
        check(!TurretRules.inReach(5, -20, 0, 48), "not under the roof");
        check(TurretRules.restore(true, false) == TurretRules.Restore.PLACE
                && TurretRules.restore(false, true) == TurretRules.Restore.FORGET
                && TurretRules.restore(false, false) == TurretRules.Restore.DROP, "each kept block comes back once");
    }
}
