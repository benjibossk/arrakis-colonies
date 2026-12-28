package fr.dune.worms;

import fr.dune.worms.advancements.AdvancementTriggerRegistry;
import fr.dune.worms.block.ModBlockEntities;
import fr.dune.worms.block.ModBlocks;
import fr.dune.worms.capabilities.wormsign.ModAttachments;
import fr.dune.worms.config.ClientConfig;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.item.ModItems;
import fr.dune.worms.network.ShakePayload;
import fr.dune.worms.network.WakePayload;
import fr.dune.worms.sound.ModSounds;
import com.mojang.serialization.MapCodec;
import fr.dune.worms.water.HeldSpiceModifier;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.neoforge.common.loot.IGlobalLootModifier;
import net.neoforged.neoforge.registries.NeoForgeRegistries;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.neoforge.registries.DeferredRegister;

@Mod(DuneWorms.MODID)
public class DuneWorms {
    public static final String MODID = "dune_worms";
    /** Id of the mod this one replaces: blocks, items and entities saved under it are read as ours. */
    private static final String OLD_MODID = "sandworm_mod";

    private static final DeferredRegister<MapCodec<? extends IGlobalLootModifier>> LOOT_MODIFIERS =
            DeferredRegister.create(NeoForgeRegistries.Keys.GLOBAL_LOOT_MODIFIER_SERIALIZERS, MODID);

    static {
        LOOT_MODIFIERS.register("held_spice", () -> HeldSpiceModifier.CODEC);
    }

    public DuneWorms(IEventBus bus, ModContainer container) {
        ModBlocks.BLOCKS.register(bus);
        ModBlockEntities.BLOCK_ENTITIES.register(bus);
        ModItems.ITEMS.register(bus);
        ModEntities.ENTITY_TYPES.register(bus);
        ModSounds.SOUND_EVENTS.register(bus);
        ModAttachments.ATTACHMENTS.register(bus);
        AdvancementTriggerRegistry.TRIGGERS.register(bus);
        LOOT_MODIFIERS.register(bus);
        bus.addListener(ShakePayload::register);
        bus.addListener(WakePayload::register);

        alias(ModBlocks.BLOCKS, "thumper");
        alias(ModBlockEntities.BLOCK_ENTITIES, "animated_block_entity");
        alias(ModItems.ITEMS, "thumper", "sandworm_tooth");
        alias(ModEntities.ENTITY_TYPES, "worm_chain", "worm_head_segment", "worm_segment");

        container.registerConfig(ModConfig.Type.COMMON, ServerConfigs.SPEC);
        container.registerConfig(ModConfig.Type.CLIENT, ClientConfig.SPEC);
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(MODID, path);
    }

    private static void alias(DeferredRegister<?> register, String... paths) {
        for (String path : paths) {
            register.addAlias(ResourceLocation.fromNamespaceAndPath(OLD_MODID, path), id(path));
        }
    }
}
