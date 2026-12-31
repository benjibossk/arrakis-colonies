package fr.dune.pillards.caravanes;

import net.minecraft.client.Minecraft;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.animal.horse.AbstractChestedHorse;
import net.minecraft.world.entity.animal.horse.TraderLlama;
import net.neoforged.neoforge.client.event.RenderLivingEvent;

import java.util.Map;
import java.util.WeakHashMap;

/** Draws the marked caravan llamas as the kulon of dune_creatures: a client-side kulon follows each of them. */
public final class BetesClient {
    private static final Map<TraderLlama, AbstractChestedHorse> DOUBLES = new WeakHashMap<>();

    private BetesClient() {
    }

    public static void avant(RenderLivingEvent.Pre<?, ?> ev) {
        if (!(ev.getEntity() instanceof TraderLlama lama) || lama.getCustomName() == null
                || !Caravanes.BETE.equals(lama.getCustomName().getStyle().getInsertion())) {
            return;
        }
        AbstractChestedHorse kulon = DOUBLES.get(lama);
        if (kulon == null || kulon.level() != lama.level()) {
            var type = BuiltInRegistries.ENTITY_TYPE.getOptional(ResourceLocation.fromNamespaceAndPath("dune_creatures", "kulon"));
            Entity e = type.map(t -> t.create(lama.level())).orElse(null);
            if (!(e instanceof AbstractChestedHorse k)) {
                return;
            }
            kulon = k;
            DOUBLES.put(lama, kulon);
        }
        if (kulon.tickCount != lama.tickCount) {
            kulon.tickCount = lama.tickCount;
            kulon.walkAnimation.update(lama.walkAnimation.speed(), 1f);
        }
        kulon.setChest(lama.hasChest());
        kulon.yBodyRot = lama.yBodyRot;
        kulon.yBodyRotO = lama.yBodyRotO;
        kulon.yHeadRot = lama.yHeadRot;
        kulon.yHeadRotO = lama.yHeadRotO;
        kulon.setXRot(lama.getXRot());
        kulon.xRotO = lama.xRotO;
        ev.setCanceled(true);
        Minecraft.getInstance().getEntityRenderDispatcher().getRenderer(kulon)
            .render(kulon, lama.getYRot(), ev.getPartialTick(), ev.getPoseStack(), ev.getMultiBufferSource(), ev.getPackedLight());
    }
}
