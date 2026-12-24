package fr.dune.worms.brewing;

import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.item.ModItems;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Rarity;
import net.minecraft.world.item.alchemy.PotionContents;
import net.minecraft.world.item.component.CustomData;
import net.neoforged.neoforge.common.brewing.IBrewingRecipe;

/** A sandworm tooth raises every effect of a potion by one level, up to a set number of times. */
public class WormToothBrewing implements IBrewingRecipe {
    private static final String TIER = "duneElixirTier";

    public static int getTier(ItemStack stack) {
        return stack.getOrDefault(DataComponents.CUSTOM_DATA, CustomData.EMPTY).copyTag().getInt(TIER);
    }

    @Override
    public boolean isInput(ItemStack input) {
        PotionContents contents = input.get(DataComponents.POTION_CONTENTS);
        return contents != null && contents.hasEffects() && getTier(input) < ServerConfigs.WORM_TOOTH_MAX_TIER.get();
    }

    @Override
    public boolean isIngredient(ItemStack ingredient) {
        return ingredient.is(ModItems.WORM_TOOTH.get());
    }

    @Override
    public ItemStack getOutput(ItemStack input, ItemStack ingredient) {
        if (!isInput(input) || !isIngredient(ingredient)) return ItemStack.EMPTY;
        PotionContents contents = input.get(DataComponents.POTION_CONTENTS);
        List<MobEffectInstance> effects = new ArrayList<>();
        for (MobEffectInstance effect : contents.getAllEffects()) {
            effects.add(new MobEffectInstance(effect.getEffect(), effect.getDuration(), effect.getAmplifier() + 1,
                    effect.isAmbient(), effect.isVisible(), effect.showIcon()));
        }

        int tier = getTier(input) + 1;
        Rarity rarity = tier >= ServerConfigs.WORM_TOOTH_MAX_TIER.get() ? Rarity.RARE : Rarity.UNCOMMON;
        // the name comes from the base potion, which the new contents no longer hold
        Component name = input.getHoverName().copy().withStyle(style -> style.withItalic(false).withColor(rarity.color()));
        ItemStack result = input.copy();
        result.set(DataComponents.POTION_CONTENTS, new PotionContents(Optional.empty(), Optional.of(contents.getColor()), effects));
        result.set(DataComponents.CUSTOM_NAME, name);
        CustomData.update(DataComponents.CUSTOM_DATA, result, tag -> tag.putInt(TIER, tier));
        return result;
    }
}
