package fr.dune.ships;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** The moving parts this client was told about, by ship. No client class here: the server loads it too. */
public final class RigView {
    private static final Map<UUID, Held> HELD = new HashMap<>();

    private RigView() {
    }

    /** What is wanted of a ship, and how far its parts have come. */
    public static final class Held {
        private ShipNetwork.Rig rig;
        public final WingMotion wings = new WingMotion();
        public final Balloons lift = new Balloons();

        public ShipNetwork.Rig rig() {
            return rig;
        }

        public WingFlight.Phase phase() {
            return WingFlight.Phase.values()[Math.floorMod(rig.wings(), WingFlight.Phase.values().length)];
        }
    }

    static void receive(ShipNetwork.Rig rig) {
        if (rig.isGone()) {
            HELD.remove(rig.craft());
        } else {
            HELD.computeIfAbsent(rig.craft(), id -> {
                Held held = new Held();
                if (rig.lifted()) {
                    held.lift.fill();
                }
                return held;
            }).rig = rig;
        }
    }

    public static Iterable<Held> held() {
        return HELD.values();
    }

    public static boolean isEmpty() {
        return HELD.isEmpty();
    }

    public static void clear() {
        HELD.clear();
    }
}
