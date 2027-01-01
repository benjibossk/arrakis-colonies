package fr.dune.vehicles;

/** The kits of a vehicle, one slot each. The order of the values is the bit of the synced mask. */
public enum Kit {
    BAG("bag"), TANK("tank"), ARMOR("armor"), ENGINE("engine");

    public final String id;

    Kit(String id) {
        this.id = id;
    }

    public int bit() {
        return 1 << ordinal();
    }

    public boolean in(int mask) {
        return (mask & bit()) != 0;
    }

    /** Null for an unknown id, so that an old or edited save never breaks a vehicle. */
    public static Kit of(String id) {
        for (Kit kit : values()) {
            if (kit.id.equals(id)) {
                return kit;
            }
        }
        return null;
    }
}
