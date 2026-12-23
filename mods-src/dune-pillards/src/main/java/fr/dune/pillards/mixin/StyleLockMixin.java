package fr.dune.pillards.mixin;

import com.llamalad7.mixinextras.sugar.Local;
import fr.dune.pillards.StyleLock;
import net.minecraft.server.level.ServerPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Every message by which a player picks a building style; the server refuses the styles that player has not earned. */
@Pseudo
@Mixin(targets = {
    "com.ldtteam.structurize.network.messages.BuildToolPlacementMessage",
    "com.minecolonies.core.network.messages.server.CreateColonyMessage",
    "com.minecolonies.core.network.messages.server.DecorationBuildRequestMessage",
    "com.minecolonies.core.network.messages.server.colony.ColonyStructureStyleMessage",
    "com.minecolonies.core.network.messages.server.colony.building.BuildingSetStyleMessage"
}, remap = false)
public abstract class StyleLockMixin {
    @Inject(method = "onExecute", at = @At("HEAD"), cancellable = true, remap = false)
    private void dune$styleLock(CallbackInfo ci, @Local(argsOnly = true) ServerPlayer player) {
        if (StyleLock.refuses(this, player)) ci.cancel();
    }
}
