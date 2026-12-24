package fr.dune.ships;

import org.jetbrains.annotations.Nullable;

/** Last status received by the pilot's client. No client class here: the server loads it too. */
public final class PilotView {
    private static final long FRESH_NANOS = 2_000_000_000L;
    @Nullable
    private static ShipNetwork.Status last;
    private static long receivedAt;

    private PilotView() {
    }

    static void receive(ShipNetwork.Status status) {
        last = status;
        receivedAt = System.nanoTime();
    }

    /** Null as soon as the server no longer sees this player at a helm. */
    @Nullable
    public static ShipNetwork.Status current() {
        if (last != null && System.nanoTime() - receivedAt > FRESH_NANOS) {
            last = null;
        }
        return last;
    }

    public static void clear() {
        last = null;
    }
}
