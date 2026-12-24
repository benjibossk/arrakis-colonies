package fr.dune.pillards;

import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;

/** Lieu nomme ou se tient un joueur, pour la musique (kubejs : server_scripts/dune_music.js). Cote serveur. */
public class Lieux {
    private static final String[][] LIEUX = {{"sietch", "sietch"}, {"fremen_village", "sietch"}, {"arrakeen", "arrakeen"}};

    /** "sietch", "arrakeen" ou "" : seulement les structures generees avec le monde, pas celles posees a la main. */
    public static String de(ServerPlayer p) {
        var niveau = p.serverLevel();
        var registre = niveau.registryAccess().registryOrThrow(Registries.STRUCTURE);
        for (var l : LIEUX) {
            var s = registre.get(ResourceLocation.fromNamespaceAndPath("dune", l[0]));
            if (s != null && niveau.structureManager().getStructureAt(p.blockPosition(), s).isValid()) return l[1];
        }
        return "";
    }
}
