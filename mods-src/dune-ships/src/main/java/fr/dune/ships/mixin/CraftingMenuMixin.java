package fr.dune.ships.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import fr.dune.ships.HouseLock;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.CraftingContainer;
import net.minecraft.world.inventory.CraftingMenu;
import net.minecraft.world.inventory.ResultContainer;
import net.minecraft.world.item.crafting.CraftingRecipe;
import net.minecraft.world.item.crafting.RecipeHolder;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;

/** Lets {@link fr.dune.ships.KitRecipe} know who stands at the crafting table: recipes are not told. */
@Mixin(CraftingMenu.class)
public abstract class CraftingMenuMixin {
    @WrapMethod(method = "slotChangedCraftingGrid")
    private static void duneShips$knowCrafter(AbstractContainerMenu menu, Level level, Player player,
                                              CraftingContainer grid, ResultContainer result,
                                              RecipeHolder<CraftingRecipe> hint, Operation<Void> original) {
        HouseLock.crafting(player, () -> original.call(menu, level, player, grid, result, hint));
    }
}
