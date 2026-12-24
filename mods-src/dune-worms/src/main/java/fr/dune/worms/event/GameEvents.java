package fr.dune.worms.event;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.advancements.AdvancementTriggerRegistry;
import fr.dune.worms.brewing.WormToothBrewing;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.entity.IK.worm.WormHeadSegment;
import fr.dune.worms.helper.SandSink;
import java.util.List;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.brewing.PlayerBrewedPotionEvent;
import net.neoforged.neoforge.event.brewing.RegisterBrewingRecipesEvent;
import net.neoforged.neoforge.event.level.ExplosionEvent;
import net.neoforged.neoforge.event.tick.LevelTickEvent;

@EventBusSubscriber(modid = DuneWorms.MODID)
public class GameEvents {
    @SubscribeEvent
    public static void onExplosion(ExplosionEvent.Detonate event) {
        if (event.getLevel().isClientSide()) return;
        Vec3 pos = event.getExplosion().center();
        List<WormHeadSegment> heads = event.getLevel().getEntitiesOfClass(WormHeadSegment.class, new AABB(pos, pos).inflate(5));
        for (WormHeadSegment head : heads) {
            head.hitSandwormHead(event.getExplosion().getIndirectSourceEntity(), ServerConfigs.EXPLOSION_DAMAGE.get());
        }
    }

    @SubscribeEvent
    public static void onLevelTick(LevelTickEvent.Post event) {
        if (event.getLevel() instanceof ServerLevel level) SandSink.get(level).tick(level);
    }

    @SubscribeEvent
    public static void registerBrewing(RegisterBrewingRecipesEvent event) {
        event.getBuilder().addRecipe(new WormToothBrewing());
    }

    @SubscribeEvent
    public static void brewPotion(PlayerBrewedPotionEvent event) {
        if (event.getEntity() instanceof ServerPlayer player && WormToothBrewing.getTier(event.getStack()) > 0) {
            AdvancementTriggerRegistry.DUNE_ELIXIR.get().trigger(player);
        }
    }
}
