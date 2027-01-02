// Run by tools/test_floaters.js against the mod's HullRules.java: javac only, no game classes. A small world of blocks, a
// square box that stops like the game's, and the shuttle driven by hand or at random through doors and garages.
import fr.dune.vehicles.HullRules;
import fr.dune.vehicles.HullRules.Pose;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.PriorityQueue;
import java.util.Random;
import java.util.Set;

public class HullRulesTest {
    static final HullRules.Hull HULL = HullRules.SHUTTLE;
    static List<double[]> world = new ArrayList<>();
    static Pose at;

    static void check(boolean ok, String what) {
        if (!ok) {
            throw new AssertionError(what);
        }
    }

    static void fill(int x0, int y0, int z0, int x1, int y1, int z1) {
        for (int x = x0; x <= x1; x++) {
            for (int y = y0; y <= y1; y++) {
                for (int z = z0; z <= z1; z++) {
                    world.add(new double[] {x, y, z, x + 1, y + 1, z + 1});
                }
            }
        }
    }

    static double inside() {
        return HullRules.inside(HULL, at, world, true);
    }

    /** Does the square box of the game touch a block there? It steps over one block, as the craft does. */
    static boolean boxHits(double x, double z) {
        for (double[] b : world) {
            if (b[4] > at.y() + 1.01 && b[1] < at.y() + 3.65 && b[0] < x + 1.625 && b[3] > x - 1.625 && b[2] < z + 1.625 && b[5] > z - 1.625) {
                return true;
            }
        }
        return false;
    }

    /** One tick at this speed: what was really covered. */
    static double drive(double speed) {
        double rad = Math.toRadians(at.yaw()), dx = -Math.sin(rad) * speed, dz = Math.cos(rad) * speed;
        double[] free = HullRules.clip(HULL, at, dx, dz, world);
        double x = boxHits(at.x() + free[0], at.z()) ? at.x() : at.x() + free[0];
        double z = boxHits(x, at.z() + free[1]) ? at.z() : at.z() + free[1];
        Pose to = new Pose(x, at.y(), z, at.yaw());
        // as in VehicleEntity.move: a move the box has cut is looked at again
        if ((x != at.x() + free[0] || z != at.z() + free[1]) && !HullRules.allows(HULL, at, to, world)) {
            return 0;
        }
        double moved = Math.hypot(x - at.x(), z - at.z());
        at = to;
        return moved;
    }

    static float turn(float degrees) {
        float done = HullRules.turn(HULL, at, degrees, world);
        at = new Pose(at.x(), at.y(), at.z(), at.yaw() + done);
        return done;
    }

    static void drive(double speed, int ticks) {
        for (int i = 0; i < ticks; i++) {
            drive(speed);
        }
    }

    /** Searches the keys a driver may press (gas, reverse, wheel) until the craft stands outside. */
    static boolean wayOut() {
        PriorityQueue<Pose> open = new PriorityQueue<>(Comparator.comparingDouble(Pose::z));
        Set<List<Long>> seen = new HashSet<>();
        open.add(at);
        while (!open.isEmpty() && seen.size() < 600000) {
            Pose from = open.poll();
            if (from.z() < -4 || from.z() > 27 || Math.abs(from.x()) > 14) {
                return true;
            }
            for (int key = 0; key < 6; key++) {
                at = from;
                if (key < 2) {
                    drive(key == 0 ? 0.3 : -0.3);
                } else {
                    turn(new float[] {2.5F, -2.5F, 0.5F, -0.5F}[key - 2]);
                }
                if (seen.add(List.of(Math.round(at.x() * 10), Math.round(at.z() * 10), Math.round(at.yaw() * 2.0)))) {
                    open.add(at);
                }
            }
        }
        at = open.isEmpty() ? at : open.peek();
        return false;
    }

    public static void main(String[] args) {
        // yaw 0 looks to +z, yaw 90 to -x: as in the game
        world = new ArrayList<>();
        fill(-4, 0, 8, 4, 6, 8);
        at = new Pose(0, 0, 0, 0);
        drive(0.1, 200);
        check(at.z() + 3.1 <= 8.01 && at.z() + 3.1 > 7.85, "the nose stops at a wall: " + (at.z() + 3.1));
        world = new ArrayList<>();
        fill(-4, 0, -12, 4, 6, -12);
        at = new Pose(0, 0, 0, 0);
        drive(-0.1, 200);
        check(at.z() - 6.3 >= -11.01 && at.z() - 6.3 < -10.85, "the tail stops at a wall: " + (at.z() - 6.3));
        world = new ArrayList<>();
        fill(7, 0, -4, 7, 6, 4);
        at = new Pose(0, 0, 0, 90);
        drive(-0.1, 200);
        check(at.x() + 6.3 <= 7.01, "the same, turned a quarter");

        // the tail swings into a wall at its side
        world = new ArrayList<>();
        fill(3, 0, -10, 3, 6, 10);
        at = new Pose(0, 0, 0, 0);
        float swung = 0;
        for (int i = 0; i < 100; i++) {
            swung += turn(2.5F);
        }
        check(swung > 5 && swung < 60 && inside() < 0.001, "the turn stops at the wall: " + swung + " degrees");
        check(turn(-2.5F) == -2.5F, "the other way stays free");

        // steps of one block are climbed, a wall is not a step
        world = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            fill(-4, 0, 4 + i, 4, i, 4 + i);
        }
        at = new Pose(0, 0, 0, 0);
        drive(0.1, 24);
        check(at.z() > 2.3, "a slope of one block in one is reached by the box: " + at.z());

        // low walls and ceilings out of the hull are ignored
        world = new ArrayList<>();
        fill(-4, 0, -8, 4, 0, -5);
        fill(-4, 4, -8, 4, 4, 8);
        at = new Pose(0, 0, 0, 0);
        check(drive(-0.3) == 0.3 && inside() == 0, "one block under the tail, a ceiling four blocks up");

        // laid in a wall: it can always leave, never go deeper
        world = new ArrayList<>();
        fill(-4, 0, -6, 4, 6, -5);
        at = new Pose(0, 0, 0, 0);
        double stuck = inside();
        check(stuck > 1, "the tail is in the wall");
        check(drive(-0.2) == 0 && drive(0.2) == 0.2 && inside() < stuck, "it only leaves");
        drive(0.2, 20);
        check(inside() == 0, "and gets free");

        // a garage: a door of four by four, a room of seven by eleven
        world = new ArrayList<>();
        fill(-4, 0, 6, -3, 5, 6);
        fill(2, 0, 6, 3, 5, 6);
        fill(-4, 4, 6, 3, 5, 6);
        fill(-5, 0, 6, -5, 5, 18);
        fill(3, 0, 6, 3, 5, 18);
        fill(-5, 0, 18, 3, 5, 18);
        fill(-5, 5, 6, 3, 5, 18);
        at = new Pose(0, 0, 0, 0);
        drive(0.2, 200);
        check(at.z() + 3.1 > 17.8 && at.z() - 6.3 > 7, "all of it goes in by a door of four: " + at.z());
        drive(-0.2, 200);
        check(at.z() + 3.1 < 6, "and backs out");

        // thirty drivers who hit everything: never through a wall, and every way in is a way out
        double worst = 0;
        int refused = 0, entered = 0;
        for (int seed = 0; seed < 30; seed++) {
            Random dice = new Random(seed);
            at = new Pose(0, 0, 0, 0);
            drive(0.2, 20 + dice.nextInt(50));
            entered += at.z() > 6 ? 1 : 0;
            double speed = 0;
            float wheel = 0;
            for (int i = 0; i < 1500; i++) {
                if (i % 20 == 0) {
                    speed = (dice.nextInt(3) - 1) * 0.42 * dice.nextDouble();
                    wheel = (dice.nextInt(3) - 1) * 2.5F;
                }
                float turned = turn(wheel);
                Pose before = at;
                double moved = drive(speed);
                worst = Math.max(worst, inside());
                refused += moved < Math.abs(speed) - 1e-6 || turned != wheel ? 1 : 0;
                Pose now = at;
                // a refused way back can only be a matter of brushes, far too small to hold anyone
                check(HullRules.allows(HULL, now, before, world) || HullRules.inside(HULL, before, world, true) < 0.01, "no way back, seed " + seed);
            }
            Pose end = at;
            check(wayOut(), "stuck in the garage, seed " + seed + " " + end + inside());
        }
        check(entered > 10 && refused > 100, "the drivers went in and hit the walls: " + entered + ", " + refused);
        check(worst < 0.02, "never more than a brush in a wall: " + worst);
        System.out.println("hull ok, worst " + worst + ", refused " + refused);
    }
}
