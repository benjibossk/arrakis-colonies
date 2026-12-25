package fr.dune.pillards.mixin;

import fr.dune.pillards.RappelRaids;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** A recalled ship raid still closes normally, without "the defeated ship disappeared". */
@Pseudo
@Mixin(targets = "com.minecolonies.core.colony.events.raid.AbstractShipRaidEvent", remap = false)
public abstract class RaidShipMixin {
    @Inject(method = "onFinish()V", at = @At("HEAD"), remap = false)
    private void dune$hush(CallbackInfo ci) {
        RappelRaids.muet = RappelRaids.rappele(this);
    }

    @Inject(method = "onFinish()V", at = @At("RETURN"), remap = false)
    private void dune$speak(CallbackInfo ci) {
        RappelRaids.muet = false;
    }
}
