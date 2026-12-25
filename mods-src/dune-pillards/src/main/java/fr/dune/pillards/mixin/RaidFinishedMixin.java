package fr.dune.pillards.mixin;

import fr.dune.pillards.RappelRaids;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.Coerce;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The colony's raid manager announces its own victory when a raid ends: not for a recalled one. */
@Pseudo
@Mixin(targets = "com.minecolonies.core.colony.events.raid.RaidManager", remap = false)
public abstract class RaidFinishedMixin {
    @Inject(method = "onRaidEventFinished", at = @At("HEAD"), cancellable = true, remap = false)
    private void dune$noVictory(@Coerce Object raid, CallbackInfo ci) {
        if (RappelRaids.rappele(raid)) {
            ci.cancel();
        }
    }
}
