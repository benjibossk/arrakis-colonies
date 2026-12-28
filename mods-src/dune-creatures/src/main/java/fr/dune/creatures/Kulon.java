package fr.dune.creatures;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.AgeableMob;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.animal.horse.Donkey;
import net.minecraft.world.level.Level;

/**
 * The wild ass of the Asian steppes, adapted to Arrakis. A donkey underneath (tamed, ridden, chest, lead, saved as one),
 * with its own model and size. Never a parent: the donkey it comes from would give donkeys and mules.
 */
public final class Kulon extends Donkey {
    public Kulon(EntityType<? extends Donkey> type, Level level) {
        super(type, level);
    }

    @Override
    protected boolean canParent() {
        return false;
    }

    /** A spawn egg used on a kulon asks here: a young kulon, not a donkey. */
    @Override
    public AgeableMob getBreedOffspring(ServerLevel level, AgeableMob other) {
        return DuneCreatures.kulon().create(level);
    }
}
