import fr.dune.ships.CableGeometry;
import fr.dune.ships.CableGeometry.Face;
import fr.dune.ships.CableGeometry.Point;
import fr.dune.ships.CableGeometry.Tie;
import java.util.ArrayList;
import java.util.List;

/**
 * The shape of the carryall cables, without the game. From mods-src/dune-ships:
 * javac -d build/tests src/main/java/fr/dune/ships/CableGeometry.java tests/CableGeometryTest.java
 * java -cp build/tests CableGeometryTest
 */
public final class CableGeometryTest {
    private static int checks;

    public static void main(String[] args) {
        // a flat belly at 10, legs down to 0 in two corners, over a long load whose top is at 4
        List<Point> hull = new ArrayList<>();
        for (int x = 0; x < 20; x++) {
            for (int z = 0; z < 10; z++) {
                boolean leg = (x == 2 || x == 17) && (z == 1 || z == 8);
                hull.add(new Point(x + 0.5, leg ? 0 : 10, z + 0.5));
            }
        }
        List<Point> load = slab(-5, 25, 0, 10, 4);
        List<Tie> ties = CableGeometry.ties(hull, load);
        check(ties.size() == 4, "four cables: " + ties.size());
        boolean[] corners = new boolean[4];
        for (Tie tie : ties) {
            Point a = hull.get(tie.hull()), b = load.get(tie.load());
            check(Math.abs(a.x() - b.x()) <= 0.5 && Math.abs(a.z() - b.z()) <= 0.5, "straight down " + a + " " + b);
            check(a.y() - b.y() >= 1, "not on a leg that reaches under the load: " + a);
            corners[(b.x() > 10 ? 1 : 0) + (b.z() > 5 ? 2 : 0)] = true;
        }
        check(corners[0] && corners[1] && corners[2] && corners[3], "one cable per corner");

        // the load beside the carrier (test command): aslant, still to what is above it
        List<Point> beside = slab(30, 36, 0, 6, 4);
        ties = CableGeometry.ties(hull, beside);
        check(ties.size() == 4, "aslant: " + ties.size());
        for (Tie tie : ties) {
            check(hull.get(tie.hull()).y() - beside.get(tie.load()).y() >= 1, "aslant from above");
        }
        // nothing to hang from: no cable rather than one going up through the load
        check(CableGeometry.ties(hull, slab(0, 5, 0, 5, 20)).isEmpty(), "load above the carrier");
        check(CableGeometry.ties(hull, List.of()).isEmpty(), "no load");
        check(CableGeometry.ties(List.of(), load).isEmpty(), "no hull");
        // a single column of load gives a single cable
        check(CableGeometry.ties(hull, slab(5, 6, 5, 6, 4)).size() == 1, "one column, one cable");

        Point from = new Point(2.0e7, 100, -3.0e7);
        for (Point to : new Point[] {new Point(2.0e7, 88, -3.0e7),
                new Point(2.0e7 + 3, 91, -3.0e7 + 4), new Point(2.0e7 + 7, 100, -3.0e7)}) {
            List<Face> faces = CableGeometry.bar(from, to, 0.1);
            check(faces.size() == 6, "six faces");
            Point middle = CableGeometry.between(from, to, 0.5);
            for (Face f : faces) {
                Point n = f.normal();
                Point centre = CableGeometry.between(f.a(), f.c(), 0.5);
                check(Math.abs(Math.sqrt(dot(n, n)) - 1) < 1.0E-6, "unit normal");
                check(dot(minus(centre, middle), n) > 0.05, "normal outward");
                Point e = minus(f.b(), f.a()), g = minus(f.c(), f.a());
                Point c = new Point(e.y() * g.z() - e.z() * g.y(), e.z() * g.x() - e.x() * g.z(),
                        e.x() * g.y() - e.y() * g.x());
                check(dot(c, n) > 0, "anticlockwise from outside, or the face is culled");
            }
        }
        check(CableGeometry.bar(from, from, 0.1).isEmpty(), "no length, no bar");
        check(CableGeometry.sections(from, new Point(2.0e7, 87, -3.0e7)) == 7, "sections of two blocks");
        check(CableGeometry.sections(from, from) == 1, "at least one section");
        System.out.println("OK, " + checks + " checks");
    }

    private static List<Point> slab(int x0, int x1, int z0, int z1, double y) {
        List<Point> points = new ArrayList<>();
        for (int x = x0; x < x1; x++) {
            for (int z = z0; z < z1; z++) {
                points.add(new Point(x + 0.5, y, z + 0.5));
            }
        }
        return points;
    }

    private static Point minus(Point a, Point b) {
        return new Point(a.x() - b.x(), a.y() - b.y(), a.z() - b.z());
    }

    private static double dot(Point a, Point b) {
        return a.x() * b.x() + a.y() * b.y() + a.z() * b.z();
    }

    private static void check(boolean right, String what) {
        checks++;
        if (!right) {
            throw new AssertionError(what);
        }
    }
}
