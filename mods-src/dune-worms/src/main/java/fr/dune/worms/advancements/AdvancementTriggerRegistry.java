package fr.dune.worms.advancements;

import fr.dune.worms.DuneWorms;
import net.minecraft.advancements.CriterionTrigger;
import net.minecraft.core.registries.Registries;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

public class AdvancementTriggerRegistry {
    public static final DeferredRegister<CriterionTrigger<?>> TRIGGERS =
            DeferredRegister.create(Registries.TRIGGER_TYPE, DuneWorms.MODID);

    public static final DeferredHolder<CriterionTrigger<?>, AdvancementTrigger> THUMPER = TRIGGERS.register("thumper", AdvancementTrigger::new);
    public static final DeferredHolder<CriterionTrigger<?>, AdvancementTrigger> SHAI_HULUD = TRIGGERS.register("shai_hulud", AdvancementTrigger::new);
    public static final DeferredHolder<CriterionTrigger<?>, AdvancementTrigger> FIRST_BLAST = TRIGGERS.register("first_blast", AdvancementTrigger::new);
    public static final DeferredHolder<CriterionTrigger<?>, AdvancementTrigger> SANDWORM_FLEE = TRIGGERS.register("sandworm_flee", AdvancementTrigger::new);
    public static final DeferredHolder<CriterionTrigger<?>, AdvancementTrigger> DUNE_ELIXIR = TRIGGERS.register("dune_elixir", AdvancementTrigger::new);
}
