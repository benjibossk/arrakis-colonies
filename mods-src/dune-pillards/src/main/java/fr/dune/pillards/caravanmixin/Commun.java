package fr.dune.pillards.caravanmixin;

import fr.dune.pillards.caravanes.Greffes;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Pseudo;

/** Empty on purpose: it names the classes {@link Greffes} rewrites (rules in Reecriture). */
@Pseudo
@Mixin(targets = {
    "com.chroniclecaravans.block.HitchingPostBlock",
    "com.chroniclecaravans.block.InnSignBlock",
    "com.chroniclecaravans.block.MilestoneBlock",
    "com.chroniclecaravans.block.DockBlockEntity",
    "com.chroniclecaravans.world.CaravanSpawner",
    "com.chroniclecaravans.world.Towns",
    "com.chroniclecaravans.entity.CaravanMaster",
    "com.chroniclecaravans.menu.TownMenu",
    "com.chroniclecaravans.Trading",
    "com.chroniclecaravans.Region",
    "com.deathfrog.mctradepost.core.colony.buildings.workerbuildings.BuildingMarketplace"
}, remap = false)
abstract class Commun {
}
