package fr.dune.worms.entity;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.entity.IK.worm.WormHeadSegment;
import fr.dune.worms.entity.IK.worm.WormSegment;
import net.minecraft.core.registries.Registries;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

public class ModEntities {
    public static final DeferredRegister<EntityType<?>> ENTITY_TYPES =
            DeferredRegister.create(Registries.ENTITY_TYPE, DuneWorms.MODID);

    public static final DeferredHolder<EntityType<?>, EntityType<WormSegment>> WORM_SEGMENT = ENTITY_TYPES.register("worm_segment", () ->
            EntityType.Builder.<WormSegment>of(WormSegment::new, MobCategory.MISC)
                    .sized(7.5f, 7.5f)
                    .eyeHeight(3.75f)
                    .clientTrackingRange(400)
                    .build("worm_segment"));
    public static final DeferredHolder<EntityType<?>, EntityType<WormHeadSegment>> WORM_HEAD_SEGMENT = ENTITY_TYPES.register("worm_head_segment", () ->
            EntityType.Builder.<WormHeadSegment>of(WormHeadSegment::new, MobCategory.MISC)
                    .sized(7.5f, 7.5f)
                    .eyeHeight(3.75f)
                    .clientTrackingRange(400)
                    .build("worm_head_segment"));
    public static final DeferredHolder<EntityType<?>, EntityType<WormChainEntity>> WORM_CHAIN = ENTITY_TYPES.register("worm_chain", () ->
            EntityType.Builder.<WormChainEntity>of(WormChainEntity::new, MobCategory.MISC)
                    .sized(0.5f, 0.5f)
                    .build("worm_chain"));
}
