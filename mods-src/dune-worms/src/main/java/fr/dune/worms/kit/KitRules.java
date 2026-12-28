package fr.dune.worms.kit;

/** The rules of the fremkit that need no game: tools/test_fremkit.js runs them. */
public final class KitRules {
    public static final int ROWS = 2;
    public static final int SIZE = ROWS * 9;
    /** Inventory index of the other hand. */
    public static final int OFF_HAND = 40;

    private KitRules() {
    }

    /** Where the hotbar slot of that inventory index sits in the open screen; -1 when it is not in it. */
    public static int menuSlot(int inventory) {
        return inventory >= 0 && inventory < 9 ? SIZE + 27 + inventory : -1;
    }

    /**
     * A click that would move the open kit: on its own slot (take, shift, throw), or a swap by
     * number key or by the other-hand key that reaches it. Without this the kit could be put in
     * itself or taken away while what it holds is still on screen.
     */
    public static boolean frozen(int slot, boolean swap, int button, int kit) {
        if (slot >= 0 && slot == menuSlot(kit)) return true;
        return swap && button == kit;
    }

    /** An item entity gone because it was destroyed (not picked up, not despawned): its load spills. */
    public static boolean spills(boolean discarded, int health) {
        return discarded && health <= 0;
    }
}
