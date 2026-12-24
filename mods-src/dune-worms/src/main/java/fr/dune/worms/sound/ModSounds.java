package fr.dune.worms.sound;

import fr.dune.worms.DuneWorms;
import net.minecraft.core.registries.Registries;
import net.minecraft.sounds.SoundEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

public class ModSounds {
    public static final DeferredRegister<SoundEvent> SOUND_EVENTS =
            DeferredRegister.create(Registries.SOUND_EVENT, DuneWorms.MODID);

    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_WARNING_1 = sound("worm_warning_1");
    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_WARNING_2 = sound("worm_warning_2");
    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_SPAWN = sound("worm_spawn");
    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_BREACH = sound("worm_breach");
    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_LAND = sound("worm_land");
    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_BURROW = sound("worm_burrow");
    public static final DeferredHolder<SoundEvent, SoundEvent> WORM_ROAR = sound("worm_roar");
    public static final DeferredHolder<SoundEvent, SoundEvent> THUMPER = sound("thumper");

    private static DeferredHolder<SoundEvent, SoundEvent> sound(String name) {
        return SOUND_EVENTS.register(name, () -> SoundEvent.createVariableRangeEvent(DuneWorms.id(name)));
    }
}
