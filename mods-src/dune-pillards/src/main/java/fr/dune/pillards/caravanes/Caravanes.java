package fr.dune.pillards.caravanes;

import net.minecraft.network.chat.Component;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.animal.horse.TraderLlama;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.EventPriority;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.event.lifecycle.FMLClientSetupEvent;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.fml.loading.FMLEnvironment;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;

import java.util.Set;

/** Chronicle Caravans on Arrakis (both sides). Without that mod, nothing here does anything. */
@Mod("dune_pillards")
public final class Caravanes {
    /** Mark on the caravan animals, read by the client: drawn as kulons. No slash, PnjRenderer reads those. */
    public static final String BETE = "dune:kulon";

    public Caravanes(IEventBus bus) {
        boolean caravanes = ModList.get().isLoaded("chroniclecaravans");
        bus.addListener((FMLCommonSetupEvent e) -> {
            if (caravanes) controler(Reecriture.COMMUN.keySet());
        });
        if (!caravanes) {
            return;
        }
        bus.addListener((FMLClientSetupEvent e) -> controler(Reecriture.ECRANS.keySet()));
        NeoForge.EVENT_BUS.addListener(Caravanes::kulon);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, Caravanes::parler);
        NeoForge.EVENT_BUS.addListener(EventPriority.HIGHEST, Caravanes::viser);
        if (FMLEnvironment.dist == Dist.CLIENT) {
            NeoForge.EVENT_BUS.addListener(GuideClient::ouvrir);
        }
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

    private static final ResourceLocation MAITRE = ResourceLocation.fromNamespaceAndPath("chroniclecaravans", "caravan_master");

    private static boolean maitre(PlayerInteractEvent e, Entity cible) {
        return !e.getEntity().isSpectator()
            && MAITRE.equals(BuiltInRegistries.ENTITY_TYPE.getKey(cible.getType()));
    }

    /**
     * Caravans halt at the bells of the villages, and MineColonies refuses the click of a player who has no rank there.
     * The master belongs to nobody's colony: he answers before the colony is asked, and nothing else is let through.
     * On both sides: in a solo world the colony also hears the client half of the click, and would refuse it aloud.
     */
    private static void parler(PlayerInteractEvent.EntityInteract e) {
        if (maitre(e, e.getTarget())) {
            e.setCancellationResult(e.getTarget().interact(e.getEntity(), e.getHand()));
            e.setCanceled(true);
        }
    }

    /** The first half of the same click, refused by the colony too. The master makes no use of it. */
    private static void viser(PlayerInteractEvent.EntityInteractSpecific e) {
        if (maitre(e, e.getTarget())) {
            e.setCancellationResult(InteractionResult.PASS);
            e.setCanceled(true);
        }
    }
}
