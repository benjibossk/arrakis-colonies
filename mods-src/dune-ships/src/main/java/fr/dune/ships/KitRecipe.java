package fr.dune.ships;

import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import net.minecraft.ChatFormatting;
import net.minecraft.core.NonNullList;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.CraftingInput;
import net.minecraft.world.item.crafting.Ingredient;
import net.minecraft.world.item.crafting.RecipeSerializer;
import net.minecraft.world.item.crafting.ShapedRecipe;
import net.minecraft.world.level.Level;
import net.neoforged.neoforge.common.CommonHooks;

/**
 * Shaped recipe of the kit of a House ship: only someone sworn to the House of the ship gets a result, at a crafting
 * table. Machines, crafters and colonists have no oath, so they never match. The plan ({@code keep}) stays in the grid.
 */
public final class KitRecipe extends ShapedRecipe {
    private final Ingredient keep;

    private KitRecipe(ShapedRecipe shape, Ingredient keep) {
        super(shape.getGroup(), shape.category(), shape.pattern, shape.getResultItem(null), shape.showNotification());
        this.keep = keep;
    }

    @Override
    public boolean matches(CraftingInput input, Level level) {
        if (!super.matches(input, level)) {
            return false;
        }
        // The client only asks to know what stays in the grid. So does the result slot, which names the player: the
        // craft was already allowed, and a "no" there would give every ingredient back.
        if (level.isClientSide() || CommonHooks.getCraftingPlayer() != null) {
            return true;
        }
        Player crafter = HouseLock.crafter();
        ResourceLocation ship = getResultItem(level.registryAccess()).get(DuneShips.SHIP.get());
        if (crafter == null || ship == null) {
            return false;
        }
        ShipDefinition def = level.registryAccess().registryOrThrow(ShipDefinition.REGISTRY).get(ship);
        if (def == null) {
            return false;
        }
        if (def.house().isEmpty() || HouseLock.sworn(crafter, def.house().get())) {
            return true;
        }
        crafter.displayClientMessage(Component.translatable("message.dune_ships.oath",
                ShipDefinition.houseName(def.house().get())).withStyle(ChatFormatting.RED), true);
        return false;
    }

    @Override
    public NonNullList<ItemStack> getRemainingItems(CraftingInput input) {
        NonNullList<ItemStack> left = super.getRemainingItems(input);
        for (int i = 0; i < left.size(); i++) {
            if (keep.test(input.getItem(i))) {
                left.set(i, input.getItem(i).copyWithCount(1));
            }
        }
        return left;
    }

    @Override
    public RecipeSerializer<?> getSerializer() {
        return DuneShips.KIT_RECIPE.get();
    }

    static final class Serializer implements RecipeSerializer<KitRecipe> {
        private static final MapCodec<KitRecipe> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
                ShapedRecipe.Serializer.CODEC.forGetter(r -> r),
                Ingredient.CODEC_NONEMPTY.fieldOf("keep").forGetter(r -> r.keep)
        ).apply(i, KitRecipe::new));
        private static final StreamCodec<RegistryFriendlyByteBuf, KitRecipe> STREAM_CODEC = StreamCodec.composite(
                ShapedRecipe.Serializer.STREAM_CODEC, r -> r,
                Ingredient.CONTENTS_STREAM_CODEC, r -> r.keep,
                KitRecipe::new);

        @Override
        public MapCodec<KitRecipe> codec() {
            return CODEC;
        }

        @Override
        public StreamCodec<RegistryFriendlyByteBuf, KitRecipe> streamCodec() {
            return STREAM_CODEC;
        }
    }
}
