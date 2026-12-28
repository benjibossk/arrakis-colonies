package fr.dune.worms.water;

import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import it.unimi.dsi.fastutil.objects.ObjectArrayList;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.loot.LootContext;
import net.minecraft.world.level.storage.loot.parameters.LootContextParams;
import net.minecraft.world.level.storage.loot.predicates.LootItemCondition;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.common.loot.IGlobalLootModifier;
import net.neoforged.neoforge.common.loot.LootModifier;

/**
 * Spice sand broken inside an enclosure that holds gives plain sand, whatever broke it: a drill fires no break event,
 * but it rolls the loot of the block. Only asked when loot is rolled, never per tick.
 */
public final class HeldSpiceModifier extends LootModifier {
    public static final MapCodec<HeldSpiceModifier> CODEC =
            RecordCodecBuilder.mapCodec(instance -> LootModifier.codecStart(instance).apply(instance, HeldSpiceModifier::new));
    private static final ResourceLocation SPICE_SAND = ResourceLocation.fromNamespaceAndPath("dunemm", "spice_sand");

    public HeldSpiceModifier(LootItemCondition[] conditions) {
        super(conditions);
    }

    @Override
    protected ObjectArrayList<ItemStack> doApply(ObjectArrayList<ItemStack> loot, LootContext context) {
        BlockState state = context.getParamOrNull(LootContextParams.BLOCK_STATE);
        if (state == null || !SPICE_SAND.equals(BuiltInRegistries.BLOCK.getKey(state.getBlock()))) return loot;
        Vec3 at = context.getParamOrNull(LootContextParams.ORIGIN);
        if (at == null || !WaterGrid.closed(context.getLevel().dimension().location().toString(), at.x, at.z)) return loot;
        ObjectArrayList<ItemStack> sand = new ObjectArrayList<>();
        sand.add(new ItemStack(Items.SAND));
        return sand;
    }

    @Override
    public MapCodec<? extends IGlobalLootModifier> codec() {
        return CODEC;
    }
}
