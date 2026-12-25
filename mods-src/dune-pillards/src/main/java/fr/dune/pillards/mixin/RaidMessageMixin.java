package fr.dune.pillards.mixin;

import fr.dune.pillards.RappelRaids;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Drops the colony message while a recalled ship raid closes (see RaidShipMixin). */
@Pseudo
@Mixin(targets = "com.minecolonies.api.util.MessageUtils$MessageBuilderColonyPlayerSelector", remap = false)
public abstract class RaidMessageMixin {
    @Inject(method = "forManagers()V", at = @At("HEAD"), cancellable = true, remap = false)
    private void dune$hush(CallbackInfo ci) {
        if (RappelRaids.muet) {
            ci.cancel();
        }
    }
}
