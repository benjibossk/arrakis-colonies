package fr.dune.defenses.client;

import fr.dune.defenses.DuneDefenses;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;

@EventBusSubscriber(modid = DuneDefenses.MODID, value = Dist.CLIENT)
final class ClientSetup {
    private ClientSetup() {
    }

    @SubscribeEvent
    static void renderers(EntityRenderersEvent.RegisterRenderers event) {
        event.registerBlockEntityRenderer(DuneDefenses.CONTROL_ENTITY.get(), TurretRenderer::new);
        event.registerEntityRenderer(DuneDefenses.MISSILE.get(), MissileRenderer::new);
    }
}
