package fr.dune.defenses;

import com.simibubi.create.api.stress.BlockStressValues;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.fml.event.lifecycle.FMLCommonSetupEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.registries.DeferredBlock;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

@Mod(DuneDefenses.MODID)
public final class DuneDefenses {
    public static final String MODID = "dune_defenses";

    private static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(MODID);
    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MODID);
    private static final DeferredRegister<BlockEntityType<?>> BLOCK_ENTITIES =
            DeferredRegister.create(Registries.BLOCK_ENTITY_TYPE, MODID);
    private static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(Registries.ENTITY_TYPE, MODID);
    private static final DeferredRegister<CreativeModeTab> TABS = DeferredRegister.create(Registries.CREATIVE_MODE_TAB, MODID);

    public static final DeferredBlock<TurretControlBlock> CONTROL = BLOCKS.register("turret_control",
            () -> new TurretControlBlock(BlockBehaviour.Properties.of().mapColor(MapColor.METAL).strength(3, 6)
                    .sound(SoundType.NETHERITE_BLOCK).requiresCorrectToolForDrops().pushReaction(PushReaction.BLOCK)));
    public static final DeferredBlock<TurretPartBlock> PART = BLOCKS.register("turret_part",
            () -> new TurretPartBlock(BlockBehaviour.Properties.of().mapColor(MapColor.METAL).strength(3, 6)
                    .sound(SoundType.NETHERITE_BLOCK).noOcclusion().noLootTable().randomTicks()
                    .pushReaction(PushReaction.BLOCK).isValidSpawn((state, level, pos, type) -> false)
                    .isRedstoneConductor((state, level, pos) -> false).isSuffocating((state, level, pos) -> false)
                    .isViewBlocking((state, level, pos) -> false)));

    public static final DeferredItem<BlockItem> CONTROL_ITEM = ITEMS.registerSimpleBlockItem(CONTROL);
    public static final DeferredItem<Item> MISSILE_ITEM = ITEMS.registerSimpleItem("turret_missile");

    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<TurretControlBlockEntity>> CONTROL_ENTITY =
            BLOCK_ENTITIES.register("turret_control", () -> BlockEntityType.Builder.of(
                    DuneDefenses::controlEntity, CONTROL.get()).build(null));
    public static final DeferredHolder<EntityType<?>, EntityType<TurretMissile>> MISSILE = ENTITIES.register("turret_missile",
            () -> EntityType.Builder.<TurretMissile>of(TurretMissile::new, MobCategory.MISC).sized(0.4f, 0.4f)
                    .noSave().noSummon().fireImmune().clientTrackingRange(8).updateInterval(2).build("turret_missile"));

    static {
        TABS.register("defenses", () -> CreativeModeTab.builder()
                .title(Component.translatable("itemGroup.dune_defenses"))
                .icon(() -> new ItemStack(CONTROL_ITEM.get()))
                .displayItems((params, out) -> {
                    out.accept(CONTROL_ITEM.get());
                    out.accept(MISSILE_ITEM.get());
                })
                .build());
    }

    public DuneDefenses(IEventBus modBus, ModContainer container) {
        BLOCKS.register(modBus);
        ITEMS.register(modBus);
        BLOCK_ENTITIES.register(modBus);
        ENTITIES.register(modBus);
        TABS.register(modBus);
        container.registerConfig(ModConfig.Type.COMMON, DefenseConfig.SPEC);
        modBus.addListener((FMLCommonSetupEvent event) -> event.enqueueWork(() ->
                BlockStressValues.IMPACTS.register((Block) CONTROL.get(), DefenseConfig.STRESS::get)));
        NeoForge.EVENT_BUS.addListener(AirFoes::join);
        NeoForge.EVENT_BUS.addListener(AirFoes::leave);
        NeoForge.EVENT_BUS.addListener((RegisterCommandsEvent event) -> TurretCommand.register(event.getDispatcher()));
    }

    private static TurretControlBlockEntity controlEntity(net.minecraft.core.BlockPos pos,
            net.minecraft.world.level.block.state.BlockState state) {
        return new TurretControlBlockEntity(CONTROL_ENTITY.get(), pos, state);
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(MODID, path);
    }
}
