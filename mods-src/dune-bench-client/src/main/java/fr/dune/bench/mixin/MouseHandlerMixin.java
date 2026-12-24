package fr.dune.bench.mixin;

import net.minecraft.client.MouseHandler;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** In play, the real cursor passing over the window does not turn the camera. Menus still see it. */
@Mixin(MouseHandler.class)
abstract class MouseHandlerMixin {
    @Shadow private boolean mouseGrabbed;

    @Inject(method = "onMove", at = @At("HEAD"), cancellable = true)
    private void bench$ignoreRealMouse(long window, double x, double y, CallbackInfo ci) {
        if (mouseGrabbed) ci.cancel();
    }
}
