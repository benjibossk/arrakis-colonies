package fr.dune.ships;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The cables this client was told about, by carrier. No client class here: the server loads it too. */
public final class CableView {
    private static final Map<UUID, ShipNetwork.Cables> HELD = new HashMap<>();

    private CableView() {
    }

    static void receive(ShipNetwork.Cables cables) {
        if (cables.ends().isEmpty()) {
            HELD.remove(cables.carrier());
        } else {
            HELD.put(cables.carrier(), cables);
        }
    }

    public static Iterable<ShipNetwork.Cables> held() {
        return HELD.values();
    }

    public static boolean isEmpty() {
        return HELD.isEmpty();
    }

    public static void clear() {
        HELD.clear();
    }

    /** Where each cable is made fast, in the plot of the carrier and in the plot of the load. */
    public record Ends(CableGeometry.Point carrier, CableGeometry.Point load) {
    }
}
