package fr.dune.voix;

import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.common.Mod;

/** Mod serveur uniquement. Toute la logique est dans {@link VoixPlugin} (chargé par Simple Voice Chat). */
@Mod(value = DuneVoix.MODID, dist = Dist.DEDICATED_SERVER)
public final class DuneVoix {
    public static final String MODID = "dune_voix";
    public DuneVoix() {}
}
