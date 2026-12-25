package fr.dune.pillards.mixin;

import fr.dune.pillards.RappelRaids;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** A recalled raid on land is not won: no victory message, even if a raider still dies. */
@Pseudo
@Mixin(targets = "com.minecolonies.core.colony.events.raid.HordeRaidEvent", remap = false)
public abstract class RaidVictoryMixin {
    @Inject(method = "announceWin()V", at = @At("HEAD"), cancellable = true, remap = false)
    private void dune$noVictory(CallbackInfo ci) {
        if (RappelRaids.rappele(this)) {
            ci.cancel();
        }
    }
}
