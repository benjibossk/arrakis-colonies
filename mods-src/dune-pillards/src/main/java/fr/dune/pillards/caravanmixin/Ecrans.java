package fr.dune.pillards.caravanmixin;

import fr.dune.pillards.caravanes.Greffes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;

/** Empty on purpose: it names the classes {@link Greffes} rewrites (rules in Reecriture). */
@Pseudo
@Mixin(targets = {
    "com.chroniclecaravans.client.screen.CaravanScreen",
    "com.chroniclecaravans.client.screen.DockScreen",
    "com.chroniclecaravans.client.screen.ParcelScreen",
    "com.chroniclecaravans.client.screen.TownScreen",
    "com.chroniclecaravans.client.guide.GuideScenes"
}, remap = false)
abstract class Ecrans {
}
