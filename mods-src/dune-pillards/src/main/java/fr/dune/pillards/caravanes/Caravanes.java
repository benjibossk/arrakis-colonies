package fr.dune.pillards.caravanes;

import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.animal.horse.TraderLlama;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.event.lifecycle.FMLClientSetupEvent;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;

import java.util.Set;

/** Chronicle Caravans on Arrakis (both sides). Without that mod, and without Trade Post, nothing here does anything. */
@Mod("dune_pillards")
public final class Caravanes {
    /** Mark on the caravan animals, read by the client: drawn as kulons. No slash, PnjRenderer reads those. */
    public static final String BETE = "dune:kulon";

    public Caravanes(IEventBus bus) {
        boolean caravanes = ModList.get().isLoaded("chroniclecaravans");
        bus.addListener((FMLCommonSetupEvent e) -> {
            if (caravanes) controler(Reecriture.COMMUN.keySet());
            if (ModList.get().isLoaded("mctradepost")) controler(Reecriture.COMPTOIR.keySet());
        });
        if (!caravanes) {
            return;
        }
        bus.addListener((FMLClientSetupEvent e) -> controler(Reecriture.ECRANS.keySet()));
        NeoForge.EVENT_BUS.addListener(Caravanes::kulon);
    }

    /** Loads every patched class now: an author's change shows at start-up, not in the middle of a game. */
    private static void controler(Set<String> classes) {
        for (String nom : classes) {
            try {
                Class.forName(nom, false, Caravanes.class.getClassLoader()).getDeclaredField(Reecriture.TEMOIN);
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException("Arrakis patch not applied to " + nom, e);
            }
        }
    }

    /** The only llamas without AI in the pack are those of the caravans (no wandering trader spawns). */
    private static void kulon(EntityJoinLevelEvent e) {
        if (!e.getLevel().isClientSide() && e.getEntity() instanceof TraderLlama lama && lama.isNoAi() && !lama.hasCustomName()) {
            lama.setCustomName(Component.translatable("entity.dune_creatures.kulon").withStyle(s -> s.withInsertion(BETE)));
        }
    }
}
