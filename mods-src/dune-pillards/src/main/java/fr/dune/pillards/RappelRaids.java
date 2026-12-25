package fr.dune.pillards;

import java.util.Collections;
import java.util.Set;
import java.util.WeakHashMap;

/**
 * Raids called off by the scripts (dune_raids.js). MineColonies ends them like beaten raids,
 * so the mixins keep it from announcing a victory. Server thread only.
 */
public final class RappelRaids {
    private static final Set<Object> RECALLED = Collections.newSetFromMap(new WeakHashMap<>());
    /** True while a recalled ship raid is closing: its messages to the managers are dropped. */
    public static boolean muet;

    private RappelRaids() {}

    public static void rappeler(Object raid) {
        RECALLED.add(raid);
    }

    public static boolean rappele(Object raid) {
        return RECALLED.contains(raid);
    }
}
