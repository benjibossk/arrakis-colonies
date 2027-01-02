package fr.dune.defenses;

/** Rules of the turret, without the game: movement, aim, custody, targets. Tested by tools/test_defenses.js. */
public final class TurretRules {
    /** Movement in ticks: the doors open, the head rises, the hats of the launchers open. */
    public static final float DOORS = 10;
    public static final float RISEN = 50;
    public static final float OUT = 60;
    /** Degrees per tick. */
    public static final float TURN = 8;
    public static final float MAX_TILT = 85;
    /** Height of the pivot of the head, above the floor of the head, once risen and while stowed (blocks). */
    public static final double PIVOT = 4.5;
    public static final double LIFT = 9;
    /** Pivot to muzzle, along the tubes, and the side distance of a launcher (blocks). */
    public static final double MUZZLE = 3.25;
    public static final double SIDE = 0.875;

    public enum Restore { PLACE, FORGET, DROP }

    private TurretRules() {
    }

    private static float part(float progress, float from, float to) {
        float t = Math.max(0, Math.min(1, (progress - from) / (to - from)));
        return t * t * (3 - 2 * t);
    }

    public static float door(float progress) {
        return part(progress, 0, DOORS);
    }

    public static float up(float progress) {
        return part(progress, DOORS, RISEN);
    }

    public static float cap(float progress) {
        return part(progress, RISEN, OUT);
    }

    /**
     * The head goes down only once back in line with its well, one step per tick. Nothing moves without rotation.
     * rise is the time of the whole way up, in ticks: same movement, played faster.
     */
    public static float next(float progress, boolean raise, boolean powered, boolean home, int rise) {
        if (!powered) {
            return progress;
        }
        if (raise) {
            return Math.min(OUT, progress + OUT / Math.max(1, rise));
        }
        return home ? Math.max(0, progress - 1) : progress;
    }

    /** Whether the movement has just gone past a mark, either way. */
    public static boolean leaves(float before, float now, float mark) {
        return now > before ? before <= mark && now > mark : before >= mark && now < mark;
    }

    public static float wrap(float degrees) {
        float d = degrees % 360;
        return d >= 180 ? d - 360 : d < -180 ? d + 360 : d;
    }

    /** One tick of turning towards an angle, by the short way. */
    public static float turn(float from, float to) {
        float gap = wrap(to - from);
        return wrap(from + Math.max(-TURN, Math.min(TURN, gap)));
    }

    public static boolean home(float yaw, float tilt) {
        return Math.abs(wrap(yaw)) < 0.01f && Math.abs(tilt) < 0.01f;
    }

    /** Yaw (0 = front of the turret, clockwise seen from above) for a target at dx, dz; facing in quarter turns from north. */
    public static float yawTo(double dx, double dz, int facing) {
        return wrap((float) Math.toDegrees(Math.atan2(dx, -dz)) - 90 * facing);
    }

    /** Tilt from the vertical; a low target gets the lowest shot, the missile bends down by itself. */
    public static float tiltTo(double dx, double dy, double dz) {
        float tilt = (float) Math.toDegrees(Math.atan2(Math.sqrt(dx * dx + dz * dz), dy));
        return Math.max(0, Math.min(MAX_TILT, tilt));
    }

    /** Unit vector of the tubes in the world. */
    public static double[] tubes(float yaw, float tilt, int facing) {
        double y = Math.toRadians(yaw + 90 * facing);
        double t = Math.toRadians(tilt);
        return new double[] {Math.sin(y) * Math.sin(t), Math.cos(t), -Math.cos(y) * Math.sin(t)};
    }

    /** x, z of the plan turned with the control block, as quarter turns clockwise from north. */
    public static int[] rotate(int x, int z, int facing) {
        return switch (facing & 3) {
            case 1 -> new int[] {-z, x};
            case 2 -> new int[] {-x, -z};
            case 3 -> new int[] {z, -x};
            default -> new int[] {x, z};
        };
    }

    /**
     * What becomes of a block kept aside. Free place: back in the world. Same block already there: the world was saved
     * before the assembly, that block is the kept one. Anything else: given as an item, never lost.
     */
    public static Restore restore(boolean free, boolean same) {
        return free ? Restore.PLACE : same ? Restore.FORGET : Restore.DROP;
    }

    /** Players come first: none of the other answers can make a target of a player, of a friend or of their mount. */
    public static boolean isFoe(boolean player, boolean carriesPlayer, boolean owned, boolean flyingFoe, boolean marked) {
        return !player && !carriesPlayer && !owned && (flyingFoe || marked);
    }

    public static boolean inReach(double dx, double dy, double dz, double range) {
        double flat = Math.sqrt(dx * dx + dz * dz);
        return dx * dx + dy * dy + dz * dz <= range * range && dy >= -flat;
    }

    /** No missile on a foe that those already in flight will bring down. */
    public static boolean worthFiring(double health, double damage, int inFlight) {
        return inFlight * damage < health;
    }

    /** Turns the unit vector a towards the unit vector b by at most max radians. */
    public static double[] steer(double[] a, double[] b, double max) {
        double dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
        double angle = Math.acos(dot);
        if (angle <= max) {
            return b.clone();
        }
        double[] side = {b[0] - a[0] * dot, b[1] - a[1] * dot, b[2] - a[2] * dot};
        double length = Math.sqrt(side[0] * side[0] + side[1] * side[1] + side[2] * side[2]);
        if (length < 1e-6) {
            side = Math.abs(a[1]) < 0.9 ? new double[] {-a[2], 0, a[0]} : new double[] {1, 0, 0};
            length = Math.sqrt(side[0] * side[0] + side[1] * side[1] + side[2] * side[2]);
        }
        double[] out = new double[3];
        for (int i = 0; i < 3; i++) {
            out[i] = a[i] * Math.cos(max) + side[i] / length * Math.sin(max);
        }
        return out;
    }
}
