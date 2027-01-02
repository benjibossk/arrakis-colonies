package fr.dune.ships;

/** A load is let go on the ground, never in the air, and the key held down does not land the carrier on it. */
public final class SetDownTest {
    private static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    public static void main(String[] args) {
        double pace = 0.04;
        SetDown flat = new SetDown();
        double y = 6;
        int ticks = 0;
        while (!flat.lower(y < 3, y, ticks == 0 ? 0 : -pace, pace)) {
            check(flat.order(-1) == -1, "the key is obeyed on the way down");
            y -= pace;
            check(++ticks < 400, "never let go");
        }
        check(y > 0 && y <= SetDown.CLEAR, "let go at " + y);

        check(flat.held() && flat.order(-1) == 0 && flat.order(-1) == 0, "the key still held is not obeyed");
        check(flat.order(1) == 1 && !flat.held(), "up is obeyed at once");
        check(flat.order(-1) == -1, "a new press is obeyed");

        SetDown rock = new SetDown();
        for (int i = 0; i < SetDown.RESTING_TICKS; i++) {
            check(!rock.lower(true, 2, 0, pace), "let go too early on a rock");
        }
        check(rock.lower(true, 2, 0, pace), "a load that stands on a rock is let go");

        SetDown high = new SetDown();
        for (int i = 0; i < 200; i++) {
            check(!high.lower(false, 20, 0, pace), "let go in the air");
        }
        SetDown jolt = new SetDown();
        for (int i = 0; i < 200; i++) {
            check(!jolt.lower(true, 2, i % 5 == 0 ? -pace : 0, pace), "let go on a jolt");
        }
        System.out.println("SetDownTest ok");
    }
}
