package fr.dune.voix;

import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.common.Mod;

/** Server-only mod. All the logic is in {@link VoixPlugin} (loaded by Simple Voice Chat). */
@Mod(value = DuneVoix.MODID, dist = Dist.DEDICATED_SERVER)
public final class DuneVoix {
    public static final String MODID = "dune_voix";
    public DuneVoix() {}
}
