import fr.dune.ships.CargoRules;
import java.util.ArrayList;
import java.util.List;

/** Run by tools/test_carryall_lift.js: how a load hangs and which blocks belong to it. */
public class CargoRulesTest {
    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    /** Heading first, then a lean around the x axis of the world, as x, y, z, w. */
    static double[] turned(double heading, double lean) {
        double a = Math.sin(lean / 2), b = Math.cos(lean / 2), c = Math.sin(heading / 2), d = Math.cos(heading / 2);
        return new double[] {a * d, b * c, a * c, b * d};
    }

    static void box(List<int[]> to, int x, int y, int z, int size) {
        for (int i = 0; i < size * size * size; i++) {
            to.add(new int[] {x + i % size, y + i / size % size, z + i / size / size});
        }
    }

    public static void main(String[] args) {
        for (double heading = -3; heading <= 3; heading += 0.5) {
            for (double lean = 0; lean < 1; lean += 0.1) {
                double[] q = turned(heading, lean);
                check(Math.abs(CargoRules.lean(q[0], q[1], q[2], q[3]) - lean) < 1e-6, "lean " + heading + " " + lean);
                check(Math.abs(CargoRules.heading(q[0], q[1], q[2], q[3]) - heading) < 1e-6, "heading " + heading);
            }
        }
        check(CargoRules.waits(0.2, 0, 60), "a load does not follow a leaning carrier");
        check(!CargoRules.waits(0.001, 0, 60), "an upright carrier takes it at once");
        check(!CargoRules.waits(0.2, 61, 60), "it does not wait for ever");

        List<int[]> blocks = new ArrayList<>();
        blocks.add(new int[] {20, 5, 0});
        box(blocks, 0, 0, 0, 5);
        blocks.add(new int[] {5, 5, 2});
        blocks.add(new int[] {-1, -1, -1});
        List<int[]> kept = CargoRules.largest(blocks);
        check(kept.size() == 126, "the machine and the block on its edge, not the ones apart: " + kept.size());
        check(kept.stream().noneMatch(b -> b[0] == 20 || b[0] == -1), "a loose block was lifted");
        check(CargoRules.largest(new ArrayList<>()).isEmpty(), "nothing gives nothing");
        System.out.println("rules ok");
    }
}
