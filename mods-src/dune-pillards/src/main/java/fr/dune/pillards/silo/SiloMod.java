package fr.dune.pillards.silo;

import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;

/**
 * The spice silo: a colony building of five levels that keeps the spice of the colony. Both sides. This class names no
 * MineColonies class, so that the mod still loads without it.
 */
@Mod("dune_pillards")
public final class SiloMod {
    public SiloMod(IEventBus bus) {
        if (ModList.get().isLoaded("minecolonies")) SiloSetup.init(bus);
    }
}
