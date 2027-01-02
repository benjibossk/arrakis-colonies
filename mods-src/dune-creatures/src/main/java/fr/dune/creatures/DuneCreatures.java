package fr.dune.creatures;

import com.mojang.serialization.MapCodec;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.Difficulty;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.entity.SpawnPlacementTypes;
import net.minecraft.world.entity.animal.WaterAnimal;
import net.minecraft.world.entity.animal.horse.AbstractChestedHorse;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.ServerLevelAccessor;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.SurfaceRules;
import net.minecraft.world.level.levelgen.feature.Feature;
import net.minecraft.world.level.levelgen.structure.StructureType;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceType;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacementType;
import net.minecraft.world.level.levelgen.structure.pools.StructurePoolElementType;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.DeferredSpawnEggItem;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.EntityAttributeCreationEvent;
import net.neoforged.neoforge.event.entity.RegisterSpawnPlacementsEvent;
import net.neoforged.neoforge.event.level.LevelEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

/** Patrols and animals of the four planets. Where they appear: biome modifiers of the pack (server/kubejs/data). */
@Mod(DuneCreatures.MODID)
public final class DuneCreatures {
    public static final String MODID = "dune_creatures";

    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MODID);
    private static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(Registries.ENTITY_TYPE, MODID);
    private static final DeferredRegister<CreativeModeTab> TABS = DeferredRegister.create(Registries.CREATIVE_MODE_TAB, MODID);
    private static final DeferredRegister<StructurePlacementType<?>> PLACEMENTS = DeferredRegister.create(Registries.STRUCTURE_PLACEMENT, MODID);
    /** dune_creatures:clear_of, used by the structure sets of the pack. */
    private static final DeferredRegister<MapCodec<? extends SurfaceRules.ConditionSource>> CONDITIONS = DeferredRegister.create(Registries.MATERIAL_CONDITION, MODID);
    private static final DeferredRegister<Feature<?>> FEATURES = DeferredRegister.create(Registries.FEATURE, MODID);
    static final DeferredHolder<StructurePlacementType<?>, StructurePlacementType<ClearOfPlacement>> CLEAR_OF =
            PLACEMENTS.register("clear_of", () -> () -> ClearOfPlacement.CODEC);
    /** dune_creatures:one_site, Arrakeen and Carthag. */
    static final DeferredHolder<StructurePlacementType<?>, StructurePlacementType<OneSitePlacement>> ONE_SITE =
            PLACEMENTS.register("one_site", () -> () -> OneSitePlacement.CODEC);
    private static final DeferredRegister<StructurePoolElementType<?>> POOL_ELEMENTS = DeferredRegister.create(Registries.STRUCTURE_POOL_ELEMENT, MODID);
    /** A template with layers under the ground (see SunkPoolElement). */
    public static final DeferredHolder<StructurePoolElementType<?>, StructurePoolElementType<SunkPoolElement>> SUNK_POOL_ELEMENT =
            POOL_ELEMENTS.register("sunk_pool_element", () -> () -> SunkPoolElement.CODEC);
    private static final DeferredRegister<StructureType<?>> STRUCTURES = DeferredRegister.create(Registries.STRUCTURE_TYPE, MODID);
    private static final DeferredRegister<StructurePieceType> PIECES = DeferredRegister.create(Registries.STRUCTURE_PIECE, MODID);
    /** dune_creatures:town, a whole town on ground made level (see TownStructure). */
    static final DeferredHolder<StructureType<?>, StructureType<TownStructure>> TOWN = STRUCTURES.register("town", () -> () -> TownStructure.CODEC);
    static final DeferredHolder<StructurePieceType, StructurePieceType> TOWN_GROUND =
            PIECES.register("town_ground", () -> (StructurePieceType.ContextlessType) TownGround::new);

    private static final Map<Troop, DeferredHolder<EntityType<?>, EntityType<Soldier>>> TROOPS = new EnumMap<>(Troop.class);
    private static final Map<Species, DeferredHolder<EntityType<?>, EntityType<Animal>>> ANIMALS = new EnumMap<>(Species.class);
    private static final DeferredHolder<EntityType<?>, EntityType<PantherFish>> PANTHER_FISH;
    private static final DeferredHolder<EntityType<?>, EntityType<Kulon>> KULON;
    private static final List<DeferredItem<? extends Item>> EGGS = new ArrayList<>();

    static {
        for (Troop troop : Troop.values()) {
            var type = ENTITIES.register(troop.id, () -> EntityType.Builder
                    .<Soldier>of((t, level) -> new Soldier(t, level, troop), MobCategory.MONSTER)
                    .sized(0.6F, 1.95F).eyeHeight(1.7F).clientTrackingRange(8).build(troop.id));
            TROOPS.put(troop, type);
            egg(troop.id, type, troop.color1, troop.color2);
        }
        for (Species species : Species.values()) {
            if (species.nature == Species.Nature.FISH) {
                continue;
            }
            var type = ENTITIES.register(species.id, () -> {
                var builder = EntityType.Builder
                        .<Animal>of((t, level) -> new Animal(t, level, species), species.category)
                        .sized(species.width, species.height).clientTrackingRange(8);
                // never kept with its chunk: the script summons it again
                return (species == Species.MESSENGER ? builder.noSave() : builder).build(species.id);
            });
            ANIMALS.put(species, type);
            egg(species.id, type, species.color1, species.color2);
        }
        Species fish = Species.PANTHER_FISH;
        PANTHER_FISH = ENTITIES.register(fish.id, () -> EntityType.Builder.of(PantherFish::new, fish.category)
                .sized(fish.width, fish.height).clientTrackingRange(6).build(fish.id));
        egg(fish.id, PANTHER_FISH, fish.color1, fish.color2);
        // the size of the donkey of the game, the rider on the back of the model (19 px)
        KULON = ENTITIES.register("kulon", () -> EntityType.Builder.of(Kulon::new, MobCategory.CREATURE)
                .sized(1.3964844F, 1.5F).eyeHeight(1.425F).passengerAttachments(1.2F).clientTrackingRange(10).build("kulon"));
        egg("kulon", KULON, 0xbd9160, 0x57504a);
        TABS.register("creatures", () -> CreativeModeTab.builder()
                .title(Component.translatable("itemGroup.dune_creatures"))
                .icon(() -> new ItemStack(EGGS.get(0).get()))
                .displayItems((params, out) -> EGGS.forEach(egg -> out.accept(egg.get())))
                .build());
    }

    private static void egg(String id, java.util.function.Supplier<? extends EntityType<? extends Mob>> type, int a, int b) {
        EGGS.add(ITEMS.register(id + "_spawn_egg", () -> new DeferredSpawnEggItem(type, a, b, new Item.Properties())));
    }

    public DuneCreatures(IEventBus modBus) {
        ITEMS.register(modBus);
        ENTITIES.register(modBus);
        TABS.register(modBus);
        PLACEMENTS.register(modBus);
        POOL_ELEMENTS.register(modBus);
        STRUCTURES.register(modBus);
        PIECES.register(modBus);
        FEATURES.register("scenery", SceneryFeature::new);
        FEATURES.register(modBus);
        CONDITIONS.register("slope", () -> SlopeCondition.CODEC);
        CONDITIONS.register(modBus);
        modBus.addListener(DuneCreatures::attributes);
        modBus.addListener(DuneCreatures::placements);
        NeoForge.EVENT_BUS.addListener(DuneCreatures::settlePlaces);
    }

    private static void settlePlaces(LevelEvent.Load event) {
        if (event.getLevel() instanceof ServerLevel level) {
            for (var set : level.getChunkSource().getGeneratorState().possibleStructureSets()) {
                if (set.value().placement() instanceof OneSitePlacement place) {
                    place.settle(level, set.value());
                }
            }
        }
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(MODID, path);
    }

    public static EntityType<Soldier> type(Troop troop) {
        return TROOPS.get(troop).get();
    }

    public static EntityType<Animal> type(Species species) {
        return ANIMALS.get(species).get();
    }

    public static EntityType<PantherFish> pantherFish() {
        return PANTHER_FISH.get();
    }

    public static EntityType<Kulon> kulon() {
        return KULON.get();
    }

    private static void attributes(EntityAttributeCreationEvent event) {
        TROOPS.forEach((troop, type) -> event.put(type.get(), Soldier.attributes(troop).build()));
        ANIMALS.forEach((species, type) -> event.put(type.get(), Animal.attributes(species).build()));
        event.put(PANTHER_FISH.get(), Animal.attributes(Species.PANTHER_FISH).build());
        event.put(KULON.get(), AbstractChestedHorse.createBaseChestedHorseAttributes().build());
    }

    private static void placements(RegisterSpawnPlacementsEvent event) {
        TROOPS.values().forEach(type -> event.register(type.get(), SpawnPlacementTypes.ON_GROUND,
                Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, DuneCreatures::patrol,
                RegisterSpawnPlacementsEvent.Operation.REPLACE));
        ANIMALS.forEach((species, type) -> event.register(type.get(),
                species.nature == Species.Nature.FLYING ? SpawnPlacementTypes.NO_RESTRICTIONS : SpawnPlacementTypes.ON_GROUND,
                Heightmap.Types.MOTION_BLOCKING_NO_LEAVES,
                (t, level, reason, pos, random) -> animal(species, level, reason, pos),
                RegisterSpawnPlacementsEvent.Operation.REPLACE));
        event.register(PANTHER_FISH.get(), SpawnPlacementTypes.IN_WATER, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES,
                WaterAnimal::checkSurfaceWaterAnimalSpawnRules, RegisterSpawnPlacementsEvent.Operation.REPLACE);
    }

    /** In the open, day and night, away from lamps. */
    private static boolean patrol(EntityType<Soldier> type, ServerLevelAccessor level, MobSpawnType reason, BlockPos pos,
                                  RandomSource random) {
        return level.getDifficulty() != Difficulty.PEACEFUL
                && (reason != MobSpawnType.NATURAL || level.canSeeSky(pos) && level.getBrightness(LightLayer.BLOCK, pos) <= 7);
    }

    private static boolean animal(Species species, ServerLevelAccessor level, MobSpawnType reason, BlockPos pos) {
        if (reason != MobSpawnType.NATURAL && reason != MobSpawnType.CHUNK_GENERATION) {
            return true;
        }
        if (species.nature == Species.Nature.HOSTILE && level.getDifficulty() == Difficulty.PEACEFUL
                || !level.canSeeSky(pos)) {
            return false;
        }
        return switch (species) {
            case SCORPION, CIELAGO -> !level.getLevel().isDay() && level.getBrightness(LightLayer.BLOCK, pos) <= 7;
            default -> true;
        };
    }
}
